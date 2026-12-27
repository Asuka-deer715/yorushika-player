const fs = require('node:fs/promises');
const {createReadStream} = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const API = 'https://api.yorushikaa.dpdns.org/v1';
const DOWNLOAD = 'https://download.yorushikaa.dpdns.org/releases/';
const LIMIT = 400 * 1024 * 1024;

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

// The renderer never supplies a URL, filename, architecture or executable argument.
function createUpdateService({currentVersion, target, directory, fetch = globalThis.fetch, install, onState = () => {}}) {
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
  async function request(url, signal, binary = false) {
    const response = await boundedFetch(fetch, url, {
      signal, credentials: 'omit', redirect: 'manual', cache: 'no-store',
      headers: {'Accept': binary ? 'application/octet-stream' : 'application/json'},
    });
    if (response.status !== 200 || !response.body || response.redirected) {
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
  async function download() {
    if (active) return active;
    if (!release || state.status !== 'available') throw Error('请先检查更新');
    const selected = release;
    controller = new AbortController();
    const signal = controller.signal;
    active = (async () => {
      let handle, reader, part;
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
          const r = await request(url, signal, true);
          reader = r.body.getReader();
          const length = r.headers.get('content-length');
          if (length && Number(length) !== selected.size) throw Error('安装包大小与发布信息不一致');
          part = file + '.' + crypto.randomUUID() + '.part';
          handle = await fs.open(part, 'wx', 0o600);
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
          await handle.close();
          handle = null;
          await verifyFormat(part, selected.kind, size);
          signal.throwIfAborted();
          await fs.rename(part, file);
        }
        readyFile = file;
        return emit({status: 'ready', received: selected.size});
      } catch (e) {
        void reader?.cancel().catch(() => {});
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

module.exports = {createUpdateService, desktopTarget, newer, verifyFile};
