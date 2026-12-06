const fs = require('node:fs/promises');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const COVER_LIMIT = 8 * 1024 * 1024;
const PNG_LIMIT = 25 * 1024 * 1024;
const COVER_HOSTS = new Set(['p1.music.126.net', 'p2.music.126.net', 'p3.music.126.net', 'p4.music.126.net', 'y.gtimg.cn']);
const PNG_MAGIC = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function pngSize(bytes) {
  if (bytes.length < 33 || !bytes.subarray(0, 8).equals(PNG_MAGIC) || bytes.readUInt32BE(8) !== 13 || bytes.toString('ascii', 12, 16) !== 'IHDR') throw Error('图片不是有效 PNG');
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  if (!width || !height || width > 16384 || height > 16384 || width * height > 40000000) throw Error('图片尺寸过大，最多支持 4000 万像素');
  return { width, height };
}
function validateImage(bytes, mime) {
  if (!bytes.length || bytes.length > COVER_LIMIT) throw Error('封面超过 8MB 或内容为空');
  if (mime === 'image/png') { pngSize(bytes); return; }
  if (mime === 'image/jpeg' && bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 && bytes.at(-2) === 255 && bytes.at(-1) === 217) return;
  if (mime === 'image/webp' && bytes.length >= 16 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' && bytes.readUInt32LE(4) + 8 === bytes.length) return;
  throw Error('封面内容与图片格式不符，仅支持 PNG、JPEG、WebP');
}
function dataUrl(bytes, mime) { validateImage(bytes, mime); return `data:${mime};base64,${bytes.toString('base64')}`; }
function fromDataUrl(source) {
  if (source.length > Math.ceil(COVER_LIMIT / 3) * 4 + 64) throw Error('封面超过 8MB');
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(source);
  if (!match || match[2].length % 4) throw Error('封面 DataURL 格式无效');
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.toString('base64') !== match[2]) throw Error('封面 Base64 格式无效');
  return dataUrl(bytes, match[1]);
}
async function readLimited(body, limit) {
  if (!body) throw Error('封面响应内容为空');
  const reader = body.getReader(), chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw Error('封面超过 8MB');
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, size);
  } finally { try { await reader.cancel(); } catch {} reader.releaseLock(); }
}
async function remoteCover(source, fetcher) {
  const url = new URL(source);
  if (url.protocol !== 'https:' || !COVER_HOSTS.has(url.hostname) || url.username || url.password || url.port || url.href.length > 4096) throw Error('不支持的在线封面地址');
  const headerAbort = new AbortController();
  const timer = setTimeout(() => headerAbort.abort(), 8000);
  let response;
  try {
    response = await fetcher(url.href, { redirect: 'error', credentials: 'omit',
      headers: { Accept: 'image/png,image/jpeg,image/webp' },
      signal: AbortSignal.any([headerAbort.signal, AbortSignal.timeout(15000)]) });
  } catch { throw Error('封面读取失败或超时，请稍后重试'); }
  finally { clearTimeout(timer); }
  try {
    if (!response.ok || response.redirected) throw Error('封面服务器未返回可用图片');
    const mime = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase().replace('image/jpg', 'image/jpeg');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime)) throw Error('封面格式不支持，仅支持 PNG、JPEG、WebP');
    const reportedSize = response.headers.get('content-length');
    if (reportedSize && (!/^\d+$/.test(reportedSize) || Number(reportedSize) > COVER_LIMIT)) throw Error('封面超过 8MB');
    return dataUrl(await readLimited(response.body, COVER_LIMIT), mime);
  } finally { try { await response.body?.cancel(); } catch {} }
}
function createCoverReader({ entryUrl, fetcher = globalThis.fetch }) {
  const entryFile = fileURLToPath(entryUrl), desktop = path.dirname(entryFile);
  const assetRoot = path.join(desktop, 'assets');
  const officialAlbum = path.resolve(desktop, '../renderer/yorushika-official-album.jpeg');
  return async source => {
    if (typeof source !== 'string' || !source) throw Error('请先选择封面');
    if (source.startsWith('data:')) return fromDataUrl(source);
    if (source.length > 4096) throw Error('封面地址过长');
    if (/^https?:/i.test(source)) return remoteCover(source, fetcher);
    let file;
    try {
      const url = new URL(source, entryUrl);
      if (url.protocol !== 'file:' || url.host || url.search || url.hash) throw Error('invalid file');
      file = fileURLToPath(url);
    } catch { throw Error('仅支持在线白名单或随包封面，不支持任意本地文件/媒体流'); }
    const lexical = path.relative(assetRoot, file);
    const underAssets = !!lexical && lexical !== '..' && !lexical.startsWith('..' + path.sep) && !path.isAbsolute(lexical);
    if (!underAssets && path.resolve(file) !== officialAlbum) throw Error('不允许读取此本地文件');
    const resolved = await fs.realpath(file).catch(() => { throw Error('随包封面不存在'); });
    const realAssets = await fs.realpath(assetRoot);
    const relative = path.relative(realAssets, resolved);
    const isAsset = !!relative && !relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative);
    let isAlbum = false;
    if (path.resolve(file) === officialAlbum) isAlbum = resolved === await fs.realpath(officialAlbum);
    if (!isAsset && !isAlbum) throw Error('不允许读取此本地文件');
    const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[path.extname(resolved).toLowerCase()];
    if (!mime) throw Error('随包封面仅支持 PNG、JPEG、WebP');
    // Use the opened handle for both stat and read; never read a user-selected arbitrary path.
    const handle = await fs.open(resolved, 'r');
    try {
      const stat = await handle.stat();
      if (!stat.isFile() || stat.size > COVER_LIMIT) throw Error('封面超过 8MB 或不是普通文件');
      const buffer = Buffer.alloc(Math.min(stat.size + 1, COVER_LIMIT + 1));
      let total = 0;
      while (total < buffer.length) {
        const { bytesRead } = await handle.read(buffer, total, buffer.length - total, total);
        if (!bytesRead) break;
        total += bytesRead;
      }
      if (total !== stat.size) throw Error('封面读取期间发生变化，请重试');
      return dataUrl(buffer.subarray(0, total), mime);
    } finally { await handle.close(); }
  };
}
function pngBytes(value) {
  if (!(value instanceof Uint8Array) || !value.byteLength || value.byteLength > PNG_LIMIT) throw Error('导出内容需为不超过 25MB 的 PNG 字节');
  const bytes = Buffer.from(value);
  pngSize(bytes);
  let offset = 8, hasImage = false, hasEnd = false;
  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) throw Error('PNG 文件不完整');
    const size = bytes.readUInt32BE(offset), type = bytes.toString('ascii', offset + 4, offset + 8);
    if (offset + size + 12 > bytes.length) throw Error('PNG 文件不完整');
    if (type === 'IDAT') hasImage = true;
    offset += size + 12;
    if (type === 'IEND') { if (size || offset !== bytes.length) throw Error('PNG 结束数据无效'); hasEnd = true; break; }
  }
  if (!hasImage || !hasEnd) throw Error('PNG 缺少图片或结束数据');
  return bytes;
}
function suggestedName(value) {
  let name = typeof value === 'string' ? value.slice(0, 200) : '歌词分享卡片';
  name = name.replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').trim().replace(/\.png$/i, '').slice(0, 100).replace(/[. ]+$/, '');
  if (!name || /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(name)) name = '歌词分享卡片';
  return name + '.png';
}
module.exports = { COVER_LIMIT, PNG_LIMIT, createCoverReader, pngBytes, suggestedName };
