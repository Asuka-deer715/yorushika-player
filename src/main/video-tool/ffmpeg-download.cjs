'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

// FFmpeg.org lists Gyan as a Windows build distributor. Pin the archive and
// publisher's digest together; never follow a moving "latest" link in the app.
const build = Object.freeze({
  version: '9.1',
  url: 'https://www.gyan.dev/ffmpeg/builds/packages/ffmpeg-9.1-essentials_build.zip',
  sha256: 'b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd',
  bytes: 119467219,
  executable: 'ffmpeg-9.1-essentials_build/bin/ffmpeg.exe',
  executableBytes: 110590976,
  license: 'ffmpeg-9.1-essentials_build/LICENSE',
  licenseBytes: 35147,
  source: 'https://github.com/FFmpeg/FFmpeg/commit/74e4393595',
});
const supportsDownload = (platform = process.platform, arch = process.arch) =>
  platform === 'win32' && arch === 'x64';

function boundedOutput(expected, onBytes = () => {}) {
  let bytes = 0;
  return new Transform({
    transform(chunk, _encoding, done) {
      bytes += chunk.length;
      if (bytes > expected) return done(Error('FFmpeg component exceeds the expected size'));
      onBytes(bytes, chunk);
      done(null, chunk);
    },
    flush(done) { done(bytes === expected ? undefined : Error('FFmpeg component download or archive entry is incomplete')); },
  });
}

function systemTar() {
  const windows = process.env.SystemRoot || process.env.WINDIR;
  if (!windows || !path.win32.isAbsolute(windows)) throw Error('Windows tar is unavailable');
  return path.win32.join(windows, 'System32', 'tar.exe');
}

async function removeOwned(target,parent,kind) {
  if (!target) return;
  const absolute = path.resolve(target), root = path.resolve(parent);
  const valid = kind === 'stage' ? /^\.ffmpeg-[a-zA-Z0-9]{6}$/ : /^ffmpeg-[0-9.]+-[0-9a-f-]{36}$/;
  if (path.dirname(absolute) === root && valid.test(path.basename(absolute))) {
    await fsp.rm(absolute, { recursive:true, force:true }).catch(() => {});
  }
}

async function extractToFile(archive, member, destination, expected, signal) {
  // Stock Windows tar supports ZIP. Extract one exact member to stdout rather
  // than unpacking attacker-controlled paths, links or permissions onto disk.
  const child = spawn(systemTar(), ['-xOf', archive, '--', member], {
    windowsHide: true, shell: false, cwd: path.dirname(archive), signal,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const exited = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(Error('FFmpeg archive could not be read')));
  });
  try {
    await Promise.all([
      exited,
      pipeline(child.stdout, boundedOutput(expected), fs.createWriteStream(destination, { flags: 'wx' }), { signal }),
    ]);
  } catch (error) {
    child.kill();
    await exited.catch(() => {});
    throw error;
  }
}

async function verifyX64(executable) {
  const file = await fsp.open(executable, 'r');
  try {
    const dos = Buffer.alloc(64);
    if ((await file.read(dos, 0, dos.length, 0)).bytesRead !== dos.length || dos.toString('ascii', 0, 2) !== 'MZ') {
      throw Error('FFmpeg component is not a Windows executable');
    }
    const offset = dos.readUInt32LE(0x3c);
    const pe = Buffer.alloc(6);
    if (offset < 64 || offset > 1024 ** 2 ||
        (await file.read(pe, 0, pe.length, offset)).bytesRead !== pe.length ||
        pe.readUInt32LE(0) !== 0x4550 || pe.readUInt16LE(4) !== 0x8664) {
      throw Error('FFmpeg component has the wrong architecture');
    }
  } finally { await file.close(); }
}

// Injectable I/O is for local tests only; nothing from renderer can modify the pin.
function createFfmpegInstaller({ dataRoot, manifest = build, fetchImpl = globalThis.fetch, extractImpl = extractToFile,
  supported = supportsDownload(), verifyImpl = verifyX64 } = {}) {
  if (typeof dataRoot !== 'string' || !path.isAbsolute(dataRoot)) throw Error('Invalid component directory');
  let busy = false;
  return async ({ signal, onProgress = () => {}, activate }) => {
    if (!supported) throw Error('FFmpeg component download is not available on this platform');
    if (busy) throw Error('FFmpeg component is already downloading');
    if (typeof activate !== 'function') throw Error('FFmpeg component cannot be activated');
    const limit = AbortSignal.timeout(15 * 60 * 1000);
    const token = signal ? AbortSignal.any([signal, limit]) : limit;
    token.throwIfAborted();
    busy = true;
    const components = path.join(dataRoot, 'video-components');
    let stage, installed, committed = false;
    try {
      if (extractImpl === extractToFile) await fsp.access(systemTar());
      await fsp.mkdir(components, { recursive: true });
      stage = await fsp.mkdtemp(path.join(components, '.ffmpeg-'));
      const archive = path.join(stage, 'component.zip');
      const response = await fetchImpl(manifest.url, { redirect: 'error', signal: token, credentials: 'omit' });
      const length = response.headers.get('content-length');
      if (response.status !== 200 || !response.body || (length !== null && Number(length) !== manifest.bytes)) {
        await response.body?.cancel().catch(() => {});
        throw Error('FFmpeg component server returned an unexpected response');
      }
      const digest = createHash('sha256');
      let updated = 0;
      onProgress({ phase:'download', bytes:0, total:manifest.bytes });
      await pipeline(Readable.fromWeb(response.body), boundedOutput(manifest.bytes, (bytes, chunk) => {
        digest.update(chunk);
        if (bytes === manifest.bytes || Date.now() - updated >= 200) {
          updated = Date.now();
          onProgress({ phase:'download', bytes, total:manifest.bytes });
        }
      }), fs.createWriteStream(archive, { flags:'wx' }), { signal:token });
      if (digest.digest('hex') !== manifest.sha256) throw Error('FFmpeg component hash does not match');
      token.throwIfAborted();
      onProgress({ phase:'verify', bytes:manifest.bytes, total:manifest.bytes });
      const files = path.join(stage, 'files');
      await fsp.mkdir(files);
      const exe = path.join(files, 'ffmpeg.exe');
      await extractImpl(archive, manifest.executable, exe, manifest.executableBytes, token);
      await verifyImpl(exe);
      await extractImpl(archive, manifest.license, path.join(files, 'LICENSE.txt'), manifest.licenseBytes, token);
      await fsp.writeFile(path.join(files, 'SOURCE.txt'), manifest.source + '\n' + manifest.url + '\n', { flags:'wx' });
      token.throwIfAborted();
      const output = path.join(components, 'ffmpeg-' + manifest.version + '-' + randomUUID());
      await fsp.rename(files, output);
      installed = output;
      token.throwIfAborted();
      onProgress({ phase:'activate', bytes:manifest.bytes, total:manifest.bytes });
      token.throwIfAborted();
      const result = await activate(path.join(installed, 'ffmpeg.exe'));
      committed = true;
      return result;
    } finally {
      await removeOwned(stage,components,'stage');
      if (!committed) await removeOwned(installed,components,'installed');
      busy = false;
    }
  };
}

module.exports = { createFfmpegInstaller, supportsDownload, build };
