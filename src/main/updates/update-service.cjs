const fs = require('node:fs/promises');
const {createReadStream} = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const API = 'https://api.yorushikaa.dpdns.org/v1';
const DOWNLOAD = 'https://download.yorushikaa.dpdns.org/releases/';
const LIMIT = 400 * 1024 * 1024;
// 大文件 Range 并发分块下载参数：超过 8 MiB 启用 4 路并发，每块 8 MiB，单块最多重试 3 次
const DEFAULT_PARALLEL_THRESHOLD = 8 * 1024 * 1024;
const DEFAULT_CHUNK_SIZE = 8 * 1024 * 1024;
const DEFAULT_CONCURRENCY = 4;
const MAX_CHUNK_RETRIES = 3;

function version(value) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(value ?? '');
  return m ? {n: m.slice(1, 4).map(Number), pre: m[4]} : null;
}
function newer(a, b) {
  const x = version(a), y = version(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x.n[i] !== y.n[i]) return x.n[i] > y.n[i];
  if (!x.pre || !y.pre) return !x.pre && !!y.pre;
  const p = x.pre.split('.'), q = y.pre.split('.');
  for (let i = 0; i < Math.max(p.length, q.length); i++) {
    if (p[i] === q[i]) continue;
    if (p[i] === undefined) return false;
    if (q[i] === undefined) return true;
    const pn = /^\d+$/.test(p[i]), qn = /^\d+$/.test(q[i]);
    return pn && qn ? BigInt(p[i]) > BigInt(q[i]) : pn !== qn ? !pn : p[i] > q[i];
  }
  return false;
}

function desktopTarget(platform, arch, debian) {
  if (platform === 'win32' && arch === 'x64') return 'windows-x64';
  if (!['x64', 'arm64'].includes(arch)) return null;
  if (platform === 'darwin') return 'mac-' + arch;
  if (platform === 'linux') return 'linux-' + arch + (debian ? '-deb' : '');
  return null;
}

function packageKind(target, v, name) {
  const base = 'Yorushika-' + v;
  if (target === 'windows-x64' && name === base + '-setup.exe') return 'exe';
  if (target.startsWith('mac-') && name === base + '-' + target + '.dmg') return 'dmg';
  if (target.startsWith('linux-')) {
    const arch = target.split('-')[1];
    if (name === base + '-linux-' + arch + '.tar.gz') return 'archive';
    const debArch = arch === 'x64' ? 'amd64' : arch;
    if (target.endsWith('-deb') && name === 'yorushika-player_' + v + '_' + debArch + '.deb') return 'deb';
  }
  return null;
}

function validate(info, target, channel) {
  const v = info?.version;
  const parsed = version(v);
  const kind = parsed && packageKind(target, v, info.name);
  if (!kind || typeof v !== 'string' || v.startsWith('v') || v.length > 80 ||
      info.target !== target || info.channel !== channel || (channel === 'stable' && parsed.pre) ||
      !Number.isSafeInteger(info.size) || info.size < 1 || info.size > LIMIT ||
      typeof info.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(info.sha256) ||
      typeof info.publishedAt !== 'string' || !Number.isFinite(Date.parse(info.publishedAt)) ||
      typeof info.notes !== 'string') throw Error('更新信息格式不正确');
  return kind;
}

async function verifyFile(file, selected) {
  const stat = await fs.lstat(file);
  if (!stat.isFile() || stat.size !== selected.size) throw Error('安装包大小与发布信息不一致');
  const hash = crypto.createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  if (hash.digest('hex') !== selected.sha256) throw Error('安装包校验失败，请重新下载');
  await verifyFormat(file, selected.kind, stat.size);
}

async function verifyFormat(file, kind, size) {
  const magic = {exe: 'MZ', deb: '!<arch>\n', archive: '\x1f\x8b', dmg: 'koly'}[kind];
  const offset = kind === 'dmg' ? size - 512 : 0;
  const handle = await fs.open(file, 'r');
  try {
    const header = Buffer.alloc(magic.length);
    if (offset >= 0) await handle.read(header, 0, header.length, offset);
    if (header.toString('latin1') !== magic) throw Error('安装包格式不正确');
  } finally { await handle.close(); }
}

// 渲染进程不得传入任何 URL、文件名、架构或可执行参数
function createUpdateService({
  currentVersion,
  target,
  directory,
  fetch = globalThis.fetch,
  install,
  onState = () => {},
  parallelThreshold = DEFAULT_PARALLEL_THRESHOLD,
  chunkSize = DEFAULT_CHUNK_SIZE,
  concurrency = DEFAULT_CONCURRENCY,
}) {
  let state = {status: 'idle', currentVersion, supported: !!target};
  let release = null, active = null, controller = null, readyFile = null;
  function emit(patch) {
    state = {...state, ...patch};
    try { onState({...state}); } catch {}
    return {...state};
  }
  function error(e) {
    return emit({status: 'error', error: String(e.message || '更新失败').slice(0, 250)});
  }
  async function request(url, signal, binary = false, extraHeaders = null, acceptedStatuses = [200]) {
    const headers = {'Accept': binary ? 'application/octet-stream' : 'application/json'};
    if (extraHeaders) Object.assign(headers, extraHeaders);
    const response = await boundedFetch(fetch, url, {
      signal, credentials: 'omit', redirect: 'manual', cache: 'no-store', headers,
    });
    if (!acceptedStatuses.includes(response.status) || !response.body || response.redirected) {
      void response.body?.cancel().catch(() => {});
      if (!binary && response.status === 404) throw Error('暂无适用的安装包');
      if (response.status === 409) throw Error('发布版本已变化，请重新检查');
      throw Error('更新请求失败（HTTP ' + response.status + '）');
    }
    return response;
  }
  async function metadata(operation, channel, signal, selected) {
    const query = new URLSearchParams({target, channel});
    if (selected) {
      query.set('version', selected.version);
      query.set('sha256', selected.sha256);
    }
    const r = await request(API + '/' + operation + '?' + query, signal);
    return JSON.parse((await readLimited(r, 128 * 1024, signal)).toString('utf8'));
  }
  async function check(channel = 'stable') {
    if (!target || !['stable', 'preview'].includes(channel)) throw Error('无效的平台或更新通道');
    if (active) return active;
    release = readyFile = null;
    state = {currentVersion, supported: true, channel};
    active = (async () => {
      emit({status: 'checking'});
      try {
        const info = await metadata('check', channel, AbortSignal.timeout(15000));
        const kind = validate(info, target, channel);
        if (!newer(info.version, currentVersion)) return emit({status: 'idle', checked: true});
        release = {...info, kind};
        return emit({
          status: 'available', version: info.version, name: info.name, notes: info.notes.slice(0, 12000),
          publishedAt: info.publishedAt, sha256: info.sha256, kind, size: info.size, received: 0,
        });
      } catch (e) { return error(e); }
      finally { active = null; }
    })();
    return active;
  }
  /** 顺序流式写入单连接响应，并边下边计算 SHA-256 */
  async function writeSingleStream(response, handle, selected, signal, onReader) {
    const reader = response.body.getReader();
    onReader(reader);
    const length = response.headers.get('content-length');
    if (length && Number(length) !== selected.size) throw Error('安装包大小与发布信息不一致');
    const hash = crypto.createHash('sha256');
    let size = 0, last = 0;
    while (true) {
      const chunk = await readChunk(reader, signal, 30000);
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > selected.size) throw Error('安装包超过预期大小');
      hash.update(chunk.value);
      await handle.writeFile(chunk.value);
      if (Date.now() - last > 200) { emit({received: size}); last = Date.now(); }
    }
    if (size !== selected.size || hash.digest('hex') !== selected.sha256) throw Error('安装包校验失败，请重新下载');
  }
  /** 写入单个 Range 分块到临时文件的指定偏移 */
  async function writeRangeStream(response, handle, start, expectedLength, signal, onBytes, onReader) {
    const reader = response.body.getReader();
    onReader(reader);
    let offset = start;
    let written = 0;
    try {
      while (true) {
        const chunk = await readChunk(reader, signal, 30000);
        if (chunk.done) break;
        const buf = Buffer.from(chunk.value);
        written += buf.byteLength;
        if (written > expectedLength) throw Error('分块数据超过预期大小');
        await handle.write(buf, 0, buf.byteLength, offset);
        offset += buf.byteLength;
        onBytes(buf.byteLength);
      }
      if (written !== expectedLength) throw Error('分块数据未下载完整');
    } finally {
      void reader.cancel().catch(() => {});
    }
  }
  async function download() {
    if (active) return active;
    if (!release || state.status !== 'available') throw Error('请先检查更新');
    const selected = release;
    controller = new AbortController();
    const signal = controller.signal;
    active = (async () => {
      let handle, part;
      const readers = new Set();
      const file = path.join(directory, selected.name);
      try {
        emit({status: 'downloading', received: 0, error: undefined});
        const metaSignal = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
        const {url} = await metadata('download', selected.channel, metaSignal, selected);
        if (url !== DOWNLOAD + selected.sha256 + '/' + selected.name) throw Error('更新地址未通过校验');
        await fs.mkdir(directory, {recursive: true});
        const cached = await verifyFile(file, selected).then(() => true, () => false);
        signal.throwIfAborted();
        if (!cached) {
          part = file + '.' + crypto.randomUUID() + '.part';
          handle = await fs.open(part, 'wx+', 0o600);
          const useParallel = selected.size >= parallelThreshold && concurrency > 1 && chunkSize > 0;
          if (useParallel) {
            const firstEnd = Math.min(chunkSize - 1, selected.size - 1);
            const firstRes = await request(url, signal, true, {Range: `bytes=0-${firstEnd}`}, [206, 200]);
            const expectedFirstRange = `bytes 0-${firstEnd}/${selected.size}`;
            if (firstRes.status === 206 && firstRes.headers.get('content-range')?.trim() === expectedFirstRange) {
              // 服务端支持 Range：预分配文件空间，先写首块再并发下载剩余分块
              await handle.truncate(selected.size);
              let totalReceived = 0;
              let lastEmit = 0;
              const reportDelta = delta => {
                totalReceived = Math.max(0, Math.min(selected.size, totalReceived + delta));
                const now = Date.now();
                if (now - lastEmit > 200 || totalReceived >= selected.size) {
                  emit({received: totalReceived});
                  lastEmit = now;
                }
              };
              await writeRangeStream(firstRes, handle, 0, firstEnd + 1, signal, reportDelta, r => readers.add(r));
              const ranges = [];
              for (let start = firstEnd + 1; start < selected.size; start += chunkSize) {
                ranges.push({start, end: Math.min(start + chunkSize - 1, selected.size - 1)});
              }
              let cursor = 0;
              const downloadOneChunk = async ({start, end}) => {
                const expectedLength = end - start + 1;
                const expectedRange = `bytes ${start}-${end}/${selected.size}`;
                let lastErr;
                for (let attempt = 1; attempt <= MAX_CHUNK_RETRIES; attempt++) {
                  signal.throwIfAborted();
                  let attemptBytes = 0;
                  try {
                    const res = await request(url, signal, true, {Range: `bytes=${start}-${end}`}, [206]);
                    if (res.headers.get('content-range')?.trim() !== expectedRange) {
                      void res.body?.cancel().catch(() => {});
                      throw Error('分块 Range 响应区间不匹配');
                    }
                    await writeRangeStream(res, handle, start, expectedLength, signal, n => {
                      attemptBytes += n;
                      reportDelta(n);
                    }, r => readers.add(r));
                    return;
                  } catch (e) {
                    // 回滚本次失败尝试累加的进度，避免进度条虚高
                    if (attemptBytes > 0) reportDelta(-attemptBytes);
                    lastErr = e;
                    if (signal.aborted || attempt >= MAX_CHUNK_RETRIES) throw lastErr;
                    await sleepAbortable(350 * attempt, signal);
                  }
                }
                throw lastErr;
              };
              const workerCount = Math.min(concurrency, ranges.length);
              await Promise.all(Array.from({length: workerCount}, async () => {
                while (cursor < ranges.length) {
                  const next = ranges[cursor++];
                  await downloadOneChunk(next);
                }
              }));
              await handle.close();
              handle = null;
              // 所有分块落盘后做完整的大小 + SHA-256 + 文件头格式校验
              await verifyFile(part, selected);
            } else if (firstRes.status === 200) {
              // 服务端不支持 Range 时平滑回退单流下载，复用首请求连接
              await writeSingleStream(firstRes, handle, selected, signal, r => readers.add(r));
              await handle.close();
              handle = null;
              await verifyFormat(part, selected.kind, selected.size);
            } else {
              void firstRes.body?.cancel().catch(() => {});
              throw Error('分块 Range 响应区间不匹配');
            }
          } else {
            const r = await request(url, signal, true);
            await writeSingleStream(r, handle, selected, signal, r => readers.add(r));
            await handle.close();
            handle = null;
            await verifyFormat(part, selected.kind, selected.size);
          }
          signal.throwIfAborted();
          await fs.rename(part, file);
        }
        readyFile = file;
        return emit({status: 'ready', received: selected.size});
      } catch (e) {
        for (const r of readers) void r.cancel().catch(() => {});
        await handle?.close().catch(() => {});
        if (part) await fs.rm(part, {force: true}).catch(() => {});
        return signal.aborted ? emit({status: 'available', received: 0}) : error(e);
      } finally { controller = active = null; }
    })();
    return active;
  }
  async function openInstaller() {
    if (state.status !== 'ready' || !readyFile || !release) throw Error('请先下载并校验更新');
    const file = readyFile, selected = release;
    try { await verifyFile(file, selected); }
    catch {
      readyFile = null;
      const problem = Error('安装包校验失败，请重新下载');
      error(problem);
      throw problem;
    }
    if (selected !== release || file !== readyFile) throw Error('请重新检查更新');
    await install(file, selected.kind, selected.sha256, selected.size);
  }
  return {
    state: () => ({...state}), check, download, install: openInstaller,
    cancel: async () => { controller?.abort(); if (active) await active; return {...state}; },
  };
}

function readChunk(reader, signal, ms) {
  return new Promise((resolve, reject) => {
    function finish(error, value) {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve(value);
    }
    function abort() {
      void reader.cancel().catch(() => {});
      finish(Error('下载已取消或超时'));
    }
    const timer = setTimeout(abort, ms);
    if (signal.aborted) return abort();
    signal.addEventListener('abort', abort, {once: true});
    reader.read().then(value => finish(null, value), error => finish(error));
  });
}

function boundedFetch(fetch, url, options) {
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const signal = AbortSignal.any([options.signal, controller.signal]);
    const timer = setTimeout(() => controller.abort(), 15000);
    function finish(error, response) {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      if (signal.aborted) {
        void response?.body?.cancel().catch(() => {});
        reject(Error('更新请求已取消或超时'));
      } else if (error) reject(error);
      else resolve(response);
    }
    function abort() { finish(); }
    if (signal.aborted) return abort();
    signal.addEventListener('abort', abort, {once: true});
    Promise.resolve().then(() => fetch(url, {...options, signal}))
      .then(response => finish(null, response), error => finish(error));
  });
}

async function readLimited(response, max, signal) {
  const reader = response.body.getReader(), chunks = [];
  let size = 0;
  try {
    while (true) {
      const {value, done} = await readChunk(reader, signal, 15000);
      if (done) break;
      size += value.length;
      if (size > max) throw Error('更新信息过大');
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks);
  } finally { void reader.cancel().catch(() => {}); }
}

/** 支持 AbortSignal 中断的异步延时，用于分块重试退避 */
function sleepAbortable(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(Error('下载已取消或超时'));
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(Error('下载已取消或超时'));
    }
    signal.addEventListener('abort', onAbort, {once: true});
  });
}

module.exports = {createUpdateService, desktopTarget, newer, verifyFile};
