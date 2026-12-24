'use strict';

const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { copyFile, lstat, mkdir, mkdtemp, realpath, rm, stat } = require('node:fs/promises');
const { constants } = require('node:fs');
const path = require('node:path');
const { findInstalledYtDlp, installYtDlp, verifyPinnedYtDlp } = require('./yt-dlp-installer.cjs');

const EVENT = 'sources:bilibili-download-progress';
const MAX_BYTES = 1024 ** 3;
const STOP = '下载已取消。';

function downloadSource(key, store) {
 const match = typeof key === 'string' && /^bilibili:(BV[0-9A-Za-z]{10}):([1-9]\d{0,3}|10000)$/.exec(key);
 if (!match) throw Error('请选择已添加的 B 站单个视频或分 P。');
 const source = store.get(key), [, bv, partText] = match, part = Number(partText);
 if (!source || source.platform !== 'bilibili' || source.remoteId !== bv || source.part !== part) {
  throw Error('未找到对应的 B 站视频。');
 }
 return { bv, part, id: bv + '_p' + part, url: 'https://www.bilibili.com/video/' + bv + '/?p=' + part };
}
function trustedFileName(name) {
 return /^yt-dlp(?:_(?:macos|linux(?:_aarch64|_armv7l)?|x86|arm64))?(?:\.exe)?$/i.test(name);
}
function downloadArguments(target, stage) {
 const base = ['--ignore-config', '--no-plugin-dirs', '--no-cache-dir', '--no-cookies',
  '--no-cookies-from-browser', '--no-update', '--no-playlist', '--use-extractors', 'bilibili',
  '--socket-timeout', '12', '--retries', '1', '--fragment-retries', '1', '--abort-on-error',
  '--color', 'never', '--no-overwrites', '--max-filesize', String(MAX_BYTES)];
 if (stage === undefined) return [...base, '--skip-download', '--dump-single-json', '--', target.url];
 return [...base,'--newline','--progress','--progress-template','download:yoru:%(progress._percent_str)s',
  '--format','bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]','--merge-output-format','mp4',
  '--break-match-filters','id=' + target.id + ' & !has_drm',
  '--playlist-items','1','--output','video.%(ext)s','--',target.url];
}
function exactMetadata(raw, target) {
 if (raw?._type && raw._type !== 'video') return false;
 if (raw?.extractor_key !== 'BiliBili' || raw.id !== target.id || raw.entries || raw.has_drm ||
     (raw.availability && !['public','unlisted'].includes(raw.availability))) return false;
 if (typeof raw.webpage_url !== 'string') return false;
 try {
  const u = new URL(raw.webpage_url);
  return u.origin === 'https://www.bilibili.com' && !u.username && !u.password &&
   u.pathname.replace(/\/$/,'') === '/video/' + target.bv &&
   u.searchParams.getAll('p').length === 1 && Number(u.searchParams.get('p')) === target.part;
 } catch { return false; }
}
const ALLOWED_ENV = new Set(['PATH','SYSTEMROOT','WINDIR','TEMP','TMP','TMPDIR','HOME','USERPROFILE','LOCALAPPDATA','APPDATA','HOMEDRIVE','HOMEPATH','SYSTEMDRIVE','PROGRAMFILES','PROGRAMFILES(X86)','PROGRAMW6432','HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','NO_PROXY']);
function childEnvironment(source = process.env) {
 const env = Object.fromEntries(Object.entries(source).filter(([name,value]) => typeof value === 'string' && ALLOWED_ENV.has(name.toUpperCase())));
 return {...env,YTDLP_NO_PLUGINS:'1'};
}
async function installedBinary(candidate, verify = verifyPinnedYtDlp) {
 if (typeof candidate !== 'string' || !path.isAbsolute(candidate) || !trustedFileName(path.basename(candidate))) return null;
 try {
  const resolved = await realpath(candidate);
  return trustedFileName(path.basename(resolved)) && (await stat(resolved)).isFile() ? await verify(resolved) : null;
 } catch { return null; }
}
function runChild(executable, args, { spawnImpl = spawn, signal, onLine, timeout = 15 * 60_000, capture = false, cwd } = {}) {
 return new Promise((resolve, reject) => {
  if (signal?.aborted) return reject(Error(STOP));
  const env = childEnvironment();
  const child = spawnImpl(executable, args, { shell: false, windowsHide: true, env, cwd, stdio: ['ignore','pipe','pipe'] });
  let data = '', tail = '', failure = '', timer, errorTail = '', rejected = false;
  let finished = false;
  function finish(error) {
   if (finished) return;
   finished = true; clearTimeout(timer); signal?.removeEventListener('abort', abort);
   if (error) reject(Error(error)); else resolve(data);
  }
  function kill(reason) { if (failure || finished) return; failure = reason; try { child.kill(); } catch { finish(failure); } }
  function abort() { kill(STOP); }
  signal?.addEventListener('abort', abort, {once:true});
  if (signal?.aborted) abort();
  timer = setTimeout(() => kill('下载超时，请检查网络后重试。'),timeout);
  timer.unref?.();
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', chunk => {
   if (failure) return;
   if (capture) {
    if (data.length + chunk.length > 8 * 1024 * 1024) return kill('视频资料过大，已停止。');
    data += chunk;
   } else {
    const lines = (tail + chunk).split(/\r?\n/);
    tail = lines.pop().slice(-512);
    for (const line of lines) onLine?.(line);
   }
  });
  // Preserve only a bounded error tail and map known platform rejection to safe text.
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', chunk => {
   errorTail = (errorTail + chunk).slice(-2048);
   if (/HTTP(?: Error| error)? 412\b/i.test(errorTail)) rejected = true;
  });
  child.once('error', () => finish(failure || '无法运行所选的 yt-dlp。'));
  child.once('close', code => finish(failure || (code === 0 ? '' : (rejected ? 'B 站拒绝了本次下载请求（HTTP 412），未下载任何视频。' : capture ? 'B 站视频资料读取失败，请检查网络或视频是否公开。' : 'B 站未提供可下载的公开完整视频，或缺少所需的 FFmpeg。'))));
 });
}
async function runDownload(job, publish, deps = {}) {
 const { target, directory, controller: {signal} } = job;
 let executable = job.executable;
 let stage;
 const run = deps.run || runChild;
 const installTool = deps.installYtDlp || installYtDlp;
 const verifyTool = deps.verifyYtDlp || verifyPinnedYtDlp;
 try {
  if (!executable && job.dataRoot) {
   // 缺少 yt-dlp 时直接通过国内镜像自动安装到应用托管目录，免去用户手动寻找或安装。
   publish('installing', { percent: 0, message: '正在准备下载组件 yt-dlp…' });
   executable = await installTool({
    dataRoot: job.dataRoot,
    signal,
    onProgress({ percent, label }) {
     publish('installing', { percent, message: `正在通过${label}自动安装 yt-dlp（${percent}%）…` });
    },
   });
   job.executable = executable;
   job.onToolReady?.(executable);
  }
  if (!executable) throw Error('未能自动准备 yt-dlp 组件。');
  if (signal.aborted) throw Error(STOP);
  executable = await verifyTool(executable,{signal});
  publish('checking');
  const meta = JSON.parse(await run(executable, downloadArguments(target), { signal, capture:true, timeout:45_000, cwd:directory }));
  if (!exactMetadata(meta,target)) throw Error('无法确认这是原视频的指定分 P；未开始下载。');
  if (signal.aborted) throw Error(STOP);
  stage = await mkdtemp(path.join(directory,'.yorushika-bili-'));
  let percent = 0;
  publish('downloading',{percent});
  executable = await verifyTool(executable,{signal});
  await run(executable,downloadArguments(target,stage),{signal,cwd:stage,onLine(line){
   const match = /^yoru:\s*(\d+(?:\.\d+)?)%/.exec(line);
   const next = match ? Math.min(99,Math.floor(Number(match[1]))) : 0;
   if (next > percent) { percent = next; publish('downloading',{percent}); }
  }});
  if (signal.aborted) throw Error(STOP);
  const media = path.join(stage,'video.mp4'), fileName = target.bv + '-P' + target.part + '.mp4';
  const info = await lstat(media);
  if (!info.isFile() || info.size < 1 || info.size > MAX_BYTES) throw Error('下载产物不符合安全要求。');
  if (signal.aborted) throw Error(STOP);
  // Once publishing begins, do not claim cancellation of the finished file.
  job.publishing = true;
  const outputPath = path.join(directory,fileName);
  await copyFile(media,outputPath,constants.COPYFILE_EXCL);
  let imported = false;
  if (typeof job.onDownloaded === 'function') {
   try {
    await job.onDownloaded(outputPath, target);
    imported = true;
   } catch {
    /* 自动入库失败不影响视频本身已保存成功 */
   }
  }
  publish('complete',{percent:100,fileName,imported});
 } catch (error) {
  const known = /^(下载超时|视频资料过大|无法运行|B 站未提供|B 站拒绝|B 站视频资料|无法确认|下载产物|自动安装 yt-dlp|未能自动准备|下载的 yt-dlp|当前平台没有可校验)/.test(error?.message ?? '');
  if (signal.aborted) publish('cancelled',{message:STOP});
  else publish('error',{message:error?.code === 'EEXIST' ? '该视频文件已存在，未覆盖。' : known ? error.message : '无法保存视频，请检查网络与保存目录。'});
 } finally {
  if (stage && path.dirname(stage) === directory && /^\.yorushika-bili-[a-zA-Z0-9]+$/.test(path.basename(stage))) {
   await rm(stage,{recursive:true,force:true,maxRetries:3,retryDelay:200}).catch(()=>{});
  }
 }
}
function registerBilibiliDownload(entryUrl, store, deps = {}) {
 const { ipcMain, dialog } = deps.electron || require('electron');
 const dataRoot = deps.dataRoot;
 const findTool = deps.findInstalledYtDlp || findInstalledYtDlp;
 const verifyTool = deps.verifyYtDlp || verifyPinnedYtDlp;
 const resolveDefaultDir = typeof deps.defaultDownloadDir === 'function'
  ? deps.defaultDownloadDir
  : (typeof deps.defaultDownloadDir === 'string' && deps.defaultDownloadDir ? () => deps.defaultDownloadDir : null);
 let job = null, picking = false, sessionBinary = null;
 const auth = e => {
  if (!e.senderFrame || e.senderFrame !== e.sender.mainFrame || e.senderFrame.url !== entryUrl) throw Error('不允许的调用来源。');
 };
 ipcMain.handle('sources:bilibili-download-start',async(e,key,authorized)=>{
  auth(e);
  if (authorized !== true) throw Error('请确认你有权下载这个视频。');
  if (job || picking) throw Error('有视频正在处理，请先取消或等待完成。');
  const target = downloadSource(key,store);
  picking = true;
  try {
   let executable = await installedBinary(sessionBinary,verifyTool);
   if (!executable) {
    sessionBinary = null;
    // 先自动检测应用托管目录与系统 PATH 中的 yt-dlp，避免频繁弹窗。
    const detected = await findTool({ dataRoot });
    if (detected) {
     executable = await installedBinary(detected,verifyTool);
     if (executable) sessionBinary = detected;
    }
   }
   // 未配置 dataRoot 时保留旧版手动选择兜底（兼容无托管目录场景与旧测试）。
   if (!executable && !dataRoot) {
    const binary = await dialog.showOpenDialog({title:'选择已安装的 yt-dlp',properties:['openFile']});
    if (binary.canceled || binary.filePaths.length !== 1) return null;
    executable = await installedBinary(binary.filePaths[0],verifyTool);
    if (!executable) throw Error('请选择官方 2026.12.12 版且通过 SHA256 校验的 yt-dlp 可执行文件。');
    sessionBinary = binary.filePaths[0];
   }
   let directory;
   if (resolveDefaultDir) {
    // 直接保存到默认视频目录，免去每次弹窗选路径，下载完成后再自动加入 MV 库。
    const configuredDir = await resolveDefaultDir();
    if (typeof configuredDir !== 'string' || !path.isAbsolute(configuredDir)) throw Error('默认视频保存目录无效。');
    await mkdir(configuredDir, { recursive: true });
    directory = await realpath(configuredDir);
   } else {
    const selected = await dialog.showOpenDialog({title:'选择视频保存目录',properties:['openDirectory','createDirectory']});
    if (selected.canceled || selected.filePaths.length !== 1 || e.sender.isDestroyed()) return null;
    directory = await realpath(selected.filePaths[0]);
   }
   if (!(await stat(directory)).isDirectory()) throw Error('保存目录无效。');
   if (e.sender.isDestroyed()) return null;
   const current = {
    jobId: randomUUID(),
    key,
    sender: e.sender,
    controller: new AbortController(),
    target,
    directory,
    executable,
    dataRoot,
    onDownloaded: deps.onDownloaded,
    onToolReady(installedPath) { sessionBinary = installedPath; },
   };
   job = current;
   const destroy = () => { if (!current.publishing) current.controller.abort(); };
   current.sender.once('destroyed',destroy);
   const publish = (status,details = {}) => {
    try { if (!current.sender.isDestroyed()) current.sender.send(EVENT,{jobId:current.jobId,key,status,...details}); } catch { /* owner closed during notification */ }
   };
   // IPC response is serialized before the first state event.
   setImmediate(()=>{
    void runDownload(current,publish,deps).finally(()=>{
     current.sender.removeListener('destroyed',destroy);
     if (job === current) job = null;
    });
   });
   return {jobId:current.jobId};
  } finally { picking = false; }
 });
 ipcMain.handle('sources:bilibili-download-cancel',(e,jobId)=>{
  auth(e);
  if (!job || job.sender !== e.sender || job.jobId !== jobId || job.publishing) return false;
  job.controller.abort();return true;
 });
}
module.exports = {registerBilibiliDownload,downloadSource,downloadArguments,exactMetadata,runChild,runDownload,trustedFileName,childEnvironment};
