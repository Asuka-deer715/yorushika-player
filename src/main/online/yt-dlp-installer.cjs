'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const MIN_BYTES = 1024 * 1024;
const MAX_BYTES = 100 * 1024 * 1024;
// Trust root: SHA2-256SUMS downloaded from the official GitHub release on
// 2026-12-22. Updating this version requires reviewing the same release's
// official checksum list and replacing every pinned digest below. Never
// obtain a checksum from a download accelerator or execute an unchecked file.
const RELEASE = '2026.12.12';
const OFFICIAL_BASE = 'https://github.com/yt-dlp/yt-dlp/releases/download/' + RELEASE + '/';
const OFFICIAL_CHECKSUM_URL = OFFICIAL_BASE + 'SHA2-256SUMS';
const PINNED_HASHES = Object.freeze({
  'yt-dlp.exe': '4ecf269cf8d492df9a1e5c8b52658a2b531bb18cb7739045229707fa3d8c76b6',
  'yt-dlp_x86.exe': '297e4b4e86a1b7fe35c154b1391e99bca7e3025b7dd96afa9fca794389acc863',
  'yt-dlp_arm64.exe': '3d672ebda85418e572033f6239c9f93f1c93b0db4f85460a84e62333e3e2a229',
  'yt-dlp_macos': '1f5896e8d8f6a29c97ce1b9831923284cbe852d086a52b9d7286065e5bbed619',
  'yt-dlp_linux': '57fb976d662123be366065e364f0f4a8924007c2988c7b1ca3b309201333cc7a',
  'yt-dlp_linux_aarch64': '13bfe554bc33a4c476a57f95484ddc3003a67d57381002ce2193005b84cbb81a',
});
// 优先使用国内可直连的加速镜像，失败时再回退到 GitHub 官方源。
const DOMESTIC_PROXY = 'https://gh-proxy.com/' + OFFICIAL_BASE;

/** 返回当前平台对应的 yt-dlp 可执行文件名。 */
function assetNameForPlatform(platform = process.platform, arch = process.arch) {
  if (platform === 'win32') {
    if (arch === 'x64') return 'yt-dlp.exe';
    if (arch === 'ia32') return 'yt-dlp_x86.exe';
    if (arch === 'arm64') return 'yt-dlp_arm64.exe';
  }
  if (platform === 'darwin' && ['x64','arm64'].includes(arch)) return 'yt-dlp_macos';
  if (platform === 'linux') {
    if (arch === 'arm64') return 'yt-dlp_linux_aarch64';
    if (arch === 'x64') return 'yt-dlp_linux';
  }
  throw Error('当前平台没有可校验的 yt-dlp 官方组件。');
}

/** 返回应用托管的 yt-dlp 安装目录。 */
function managedYtDlpDir(dataRoot) {
  return path.join(dataRoot, 'video-components', 'yt-dlp');
}

/** 返回应用托管的 yt-dlp 可执行文件完整路径。 */
function managedYtDlpPath(dataRoot, platform = process.platform, arch = process.arch) {
  return path.join(managedYtDlpDir(dataRoot), assetNameForPlatform(platform, arch));
}

/** 生成带优先级的下载地址列表（国内镜像优先，官方 GitHub 兜底）。 */
function ytDlpDownloadSources(platform = process.platform, arch = process.arch) {
  const asset = assetNameForPlatform(platform, arch);
  return Object.freeze([
    { label: '国内镜像', url: DOMESTIC_PROXY + asset },
    { label: 'GitHub', url: OFFICIAL_BASE + asset },
  ]);
}

/** 检查候选路径是否为有效的普通文件。 */
function parseOfficialChecksum(text, asset) {
  // Verify the exact basename, rejecting duplicates (including malformed
  // duplicate entries), path aliases and other 64-character encodings.
  const lines = String(text).split(/\r?\n/).filter(line => line.trim().split(/\s+/).at(-1)?.replace(/^\*/, '') === asset);
  if (lines.length !== 1) throw Error('官方 SHA256 清单缺少唯一的组件条目。');
  const match = /^([a-fA-F0-9]{64})[ \t]+\*?([^\s]+)$/.exec(lines[0]);
  if (!match || match[2] !== asset) throw Error('官方 SHA256 清单条目格式错误。');
  return match[1].toLowerCase();
}
async function verifyFileHash(file, expected, { signal } = {}) {
  if (typeof expected !== 'string' || !/^[0-9a-f]{64}$/.test(expected)) throw Error('下载的 yt-dlp 缺少可信 SHA256 校验值。');
  signal?.throwIfAborted();
  const handle = await fsp.open(file, 'r');
  try {
    const before = await handle.stat();
    if (!before.isFile() || before.size < 1 || before.size > MAX_BYTES) throw Error('下载的 yt-dlp 文件大小无效。');
    const hash = createHash('sha256');
    const stream = handle.createReadStream({ autoClose: false, signal });
    for await (const chunk of stream) hash.update(chunk);
    const after = await handle.stat();
    const named = await fsp.stat(file);
    const same = (a,b)=>a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs;
    if (!same(before,after)||!same(after,named)||hash.digest('hex')!==expected) throw Error('下载的 yt-dlp SHA256 校验失败，已拒绝执行。');
  } finally { await handle.close(); }
}
async function verifyPinnedYtDlp(candidate, { platform = process.platform, arch = process.arch, signal } = {}) {
  const file = await validFile(candidate);
  if (!file) throw Error('下载的 yt-dlp 组件不存在或不是普通文件。');
  await verifyFileHash(file, PINNED_HASHES[assetNameForPlatform(platform,arch)], { signal });
  return file;
}

async function validFile(candidate) {
  if (typeof candidate !== 'string' || !path.isAbsolute(candidate)) return null;
  try {
    const resolved = await fsp.realpath(candidate);
    const info = await fsp.stat(resolved);
    return info.isFile() && info.size > 0 ? resolved : null;
  } catch {
    return null;
  }
}

/** 在应用托管目录和系统 PATH 中自动查找已安装的 yt-dlp，无需用户手动挑选。 */
async function findInstalledYtDlp({ dataRoot, env = process.env, platform = process.platform, arch = process.arch } = {}) {
  const asset=assetNameForPlatform(platform,arch);
  const verify=async candidate=>{try{return await verifyPinnedYtDlp(candidate,{platform,arch});}catch{return null;}};
  if (dataRoot && path.isAbsolute(dataRoot)) {
    const managed = await verify(managedYtDlpPath(dataRoot, platform, arch));
    if (managed) return managed;
  }
  const pathValue = env.PATH || env.Path || '';
  if (!pathValue) return null;
  const separator = platform === 'win32' ? ';' : ':';
  const names = [asset, ...(platform === 'win32' ? ['yt-dlp.exe'] : ['yt-dlp'])];
  const dirs = pathValue.split(separator).map(item => item.trim().replace(/^"|"$/g, '')).filter(Boolean);
  for (const dir of dirs) {
    if (!path.isAbsolute(dir)) continue;
    for (const name of names) {
      const found = await verify(path.join(dir, name));
      if (found) return found;
    }
  }
  return null;
}

/** 对下载的二进制做最小格式校验，防止把 HTML 错误页当成可执行文件。 */
async function verifyBinaryHeader(filePath, platform = process.platform) {
  const handle = await fsp.open(filePath, 'r');
  try {
    const head = Buffer.alloc(4);
    const { bytesRead } = await handle.read(head, 0, 4, 0);
    if (bytesRead < 2) throw Error('下载的 yt-dlp 文件不完整。');
    if (platform === 'win32' && head.toString('ascii', 0, 2) !== 'MZ') {
      throw Error('下载的 yt-dlp 不是有效的 Windows 可执行文件。');
    }
    if (platform === 'linux' && !(head[0] === 0x7f && head[1] === 0x45 && head[2] === 0x4c && head[3] === 0x46)) {
      // Linux 上也可能是带 shebang 的 Python zipapp
      if (head.toString('ascii', 0, 2) !== '#!') throw Error('下载的 yt-dlp 不是有效的可执行文件。');
    }
  } finally {
    await handle.close().catch(() => {});
  }
}

/** 通过国内镜像优先下载并安装 yt-dlp 到应用托管目录。 */
async function installYtDlp({
  dataRoot,
  signal,
  onProgress = () => {},
  fetchImpl = globalThis.fetch,
  platform = process.platform,
  arch = process.arch,
  sources = ytDlpDownloadSources(platform, arch),
  minBytes = MIN_BYTES,
  verifyHeader = verifyBinaryHeader,
  expectedHash = PINNED_HASHES[assetNameForPlatform(platform, arch)],
} = {}) {
  if (typeof dataRoot !== 'string' || !path.isAbsolute(dataRoot)) {
    throw Error('无效的组件安装目录。');
  }
  if (typeof expectedHash !== 'string' || !/^[0-9a-f]{64}$/.test(expectedHash)) throw Error('下载的 yt-dlp 缺少可信 SHA256 校验值。');
  const targetDir = managedYtDlpDir(dataRoot);
  const targetPath = managedYtDlpPath(dataRoot, platform, arch);
  await fsp.mkdir(targetDir, { recursive: true });
  let lastError = null;
  for (const source of sources) {
    signal?.throwIfAborted();
    const tmpPath = path.join(targetDir, `.yt-dlp-${randomUUID()}.tmp`);
    try {
      onProgress({ percent: 0, label: source.label });
      const response = await fetchImpl(source.url, { redirect: 'follow', signal });
      const headerLen = response.headers?.get?.('content-length');
      const total = headerLen !== null && headerLen !== undefined ? Number(headerLen) : 0;
      if (!response.ok || !response.body) {
        await response.body?.cancel?.().catch(() => {});
        throw Error(`下载源返回异常状态（${response.status}）。`);
      }
      if (Number.isFinite(total) && total > MAX_BYTES) {
        await response.body?.cancel?.().catch(() => {});
        throw Error('下载文件超出安全大小限制。');
      }
      let received = 0;
      let lastReport = 0;
      const bodyStream = Readable.fromWeb(response.body);
      bodyStream.on('data', chunk => {
        received += chunk.byteLength;
        if (received > MAX_BYTES) {
          bodyStream.destroy(Error('下载文件超出安全大小限制。'));
          return;
        }
        const now = Date.now();
        if (total > 0 && (now - lastReport >= 150 || received === total)) {
          lastReport = now;
          onProgress({ percent: Math.min(99, Math.floor((received / total) * 100)), label: source.label });
        }
      });
      await pipeline(bodyStream, fs.createWriteStream(tmpPath, { flags: 'wx' }), { signal });
      if (received < minBytes) throw Error('下载的 yt-dlp 文件过小，已中止。');
      await verifyHeader(tmpPath, platform);
      await verifyFileHash(tmpPath, expectedHash, { signal });
      signal?.throwIfAborted();
      if (platform !== 'win32') await fsp.chmod(tmpPath, 0o755);
      await fsp.rename(tmpPath, targetPath);
      onProgress({ percent: 100, label: source.label });
      return targetPath;
    } catch (error) {
      await fsp.unlink(tmpPath).catch(() => {});
      if (signal?.aborted) throw error;
      lastError = error;
    }
  }
  throw Error(
    `自动安装 yt-dlp 失败（目标位置：${targetDir}）。` +
    (lastError?.message ? `原因：${lastError.message}` : '请检查网络后重试。'),
  );
}

module.exports = {
  RELEASE, OFFICIAL_CHECKSUM_URL, PINNED_HASHES, parseOfficialChecksum, verifyFileHash, verifyPinnedYtDlp,
  assetNameForPlatform,
  managedYtDlpDir,
  managedYtDlpPath,
  ytDlpDownloadSources,
  findInstalledYtDlp,
  installYtDlp,
};
