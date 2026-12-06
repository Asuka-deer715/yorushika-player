const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const APPROVED_FONTS = [
  { family: 'SourceHanSans', fonts: ['SourceHanSansCN-Regular.otf', 'SourceHanSansJP-Regular.otf'], license: 'LICENSE.txt', source: 'https://github.com/adobe-fonts/source-han-sans' },
  { family: 'SoukouMincho', fonts: ['SoukouMincho.ttf'], license: 'OFL-1.1.txt', source: 'https://flopdesign.booth.pm/items/1028555' },
  { family: 'TaiwanPearl', fonts: ['TaiwanPearl-Regular.ttf'], license: 'LICENSE.txt', source: 'https://github.com/max32002/TaiwanPearl' },
  { family: 'GenRyu', fonts: ['GenRyuMin2TW-B.otf'], license: 'LICENSE.txt', source: 'https://github.com/ButTaiwan/genryu-font/tree/v2.100' },
  { family: 'GenWan', fonts: ['GenWanMin2TW-R.otf'], license: 'LICENSE.txt', source: 'https://github.com/ButTaiwan/genwan-font/tree/v2.100' },
  { family: 'Zhuque', fonts: ['ZhuqueFangsong-Regular.ttf'], license: 'LICENSE.txt', source: 'https://github.com/TrionesType/zhuque/releases/tag/v0.212' },
];
function fontFiles(root) {
  const result = [];
  for (const item of APPROVED_FONTS) {
    const directory = path.join(root, 'font-candidates', item.family);
    const license = path.join(directory, item.license);
    if (!fs.existsSync(license)) throw Error('缺少字体许可：' + item.family);
    for (const name of item.fonts) {
      const file = path.join(directory, name);
      if (!fs.existsSync(file)) throw Error('缺少已批准字体：' + name);
      const bytes = fs.readFileSync(file);
      const signature = bytes.toString('ascii', 0, 4);
      if (bytes.length < 1024 || bytes.length > 40 * 1024 * 1024 || (signature !== 'OTTO' && bytes.readUInt32BE(0) !== 0x00010000)) throw Error('无效字体：' + name);
      const tables = bytes.readUInt16BE(4);
      if (12 + tables * 16 > bytes.length) throw Error('字体索引不完整：' + name);
      for (let i = 0; i < tables; i++) {
        const at = 12 + i * 16, offset = bytes.readUInt32BE(at + 8), length = bytes.readUInt32BE(at + 12);
        if (offset + length > bytes.length) throw Error('字体文件被截断：' + name);
      }
      result.push({ ...item, file, name, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') });
    }
  }
  return result;
}
function copyFonts(root, app) {
  const entries = fontFiles(root), destination = path.join(app, 'fonts');
  for (const item of entries) {
    const dir = path.join(destination, item.family);
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(item.file, path.join(dir, item.name));
    fs.copyFileSync(path.join(root, 'font-candidates', item.family, item.license), path.join(dir, item.license));
  }
  fs.writeFileSync(path.join(destination, 'manifest.json'), JSON.stringify(entries.map(({ family, name, bytes, sha256, source, license }) => ({ family, name, bytes, sha256, source, license })), null, 2));
  fs.writeFileSync(path.join(destination, 'NOTICES.txt'), APPROVED_FONTS.map(item => `${item.family}\nSource: ${item.source}\nLicense: ${item.family}/${item.license}\n`).join('\n'));
  // Source paths remain local-only in development; release references its own fonts folder.
  for (const name of ['desktop.css', 'font-fallback.css']) {
    const css = path.join(app, 'src/desktop', name);
    fs.writeFileSync(css, fs.readFileSync(css, 'utf8').replaceAll('../../font-candidates/', '../../fonts/'));
  }
  return entries.reduce((sum, item) => sum + item.bytes, 0);
}
module.exports = { APPROVED_FONTS, fontFiles, copyFonts };
