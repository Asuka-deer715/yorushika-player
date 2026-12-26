const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const metadata = require('../package.json');
const { fontFiles, copyFonts } = require('./package-fonts.cjs');
const { configuredWindowsFfmpeg, copyWindowsFfmpeg } = require('./package-ffmpeg-windows.cjs');
const ffmpeg = configuredWindowsFfmpeg();
const local = path.join(root, '.local-electron.json');
const executable = process.env.ELECTRON_BINARY || (fs.existsSync(path.join(root, 'node_modules/electron')) ? require(path.join(root, 'node_modules/electron')) : JSON.parse(fs.readFileSync(local, 'utf8')).electronBinary);
const build = spawnSync(process.execPath, [path.join(__dirname, 'build.cjs')], { stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status || 1);
const suffix = process.env.YORUSHIKA_RELEASE_SUFFIX || '';
if (suffix && !/^[a-zA-Z0-9.-]+$/.test(suffix)) throw new Error('Invalid release suffix');
const destination = path.join(root, 'release', `Yorushika-${metadata.version}${suffix ? '-' + suffix : ''}-win-x64`);
if (fs.existsSync(destination)) throw new Error(`Output already exists: ${destination}`);
fontFiles(root); // Fail before creating an incomplete release if approved fonts are missing.
fs.cpSync(path.dirname(executable), destination, { recursive: true });
fs.renameSync(path.join(destination, 'electron.exe'), path.join(destination, 'Yorushika.exe'));
const iconResult = spawnSync(process.execPath,[path.join(__dirname,'apply-windows-icon.cjs'),path.join(destination,'Yorushika.exe'),executable],{stdio:'inherit'});
if(iconResult.status!==0)throw new Error('Windows icon generation failed');
const app = path.join(destination, 'resources', 'app');
fs.mkdirSync(app, { recursive: true });
for (const folder of ['dist/main', 'dist/shared', 'dist/desktop/catalog', 'dist/browser', 'src/main', 'src/desktop']) fs.cpSync(path.join(root, folder), path.join(app, folder), { recursive: true, filter: source => source !== path.join(root, 'src/desktop/assets/tram-prototype') && !['photograph.jpg','august-31.jpg','august-31-letter.jpg'].some(name => source === path.join(root,'src/desktop/assets/story-local',name)) });
require('./verify-tousaku-assets.cjs').verifyTousakuAssets(app);
// The optional online account integration runs locally and needs its production dependencies.
const npmExecutable=process.platform==='win32'?'npm.cmd':'npm';
const dependencies=spawnSync(npmExecutable,['ls','--omit=dev','--all','--parseable'],{cwd:root,encoding:'utf8',shell:process.platform==='win32',maxBuffer:16*1024*1024});
if(dependencies.status!==0)throw new Error('无法读取网易云运行依赖，请检查本地依赖安装');
const modulesRoot=path.resolve(root,'node_modules');
for(const line of dependencies.stdout.split(/\r?\n/).slice(1).filter(Boolean)){
 const source=path.resolve(line.trim()),relative=path.relative(modulesRoot,source);
 if(!relative||relative.startsWith('..')||path.isAbsolute(relative))throw new Error('无效的依赖路径');
 const target=path.join(app,'node_modules',relative);fs.mkdirSync(path.dirname(target),{recursive:true});fs.cpSync(source,target,{recursive:true});
}
if (!copyWindowsFfmpeg(ffmpeg, destination)) console.log('Windows 发行包未内置 FFmpeg；普通播放不依赖此组件。');
fs.copyFileSync(path.join(root, 'dist/package.json'), path.join(app, 'dist/package.json'));
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: metadata.name, productName: 'Yorushika', version: metadata.version, main: metadata.main, type: 'module', license: metadata.license }));
// Keep the approved visual assets in the application bundle.
const assets = path.join(app, 'src/renderer');
fs.mkdirSync(assets, { recursive: true });
for (const name of ['yorushika-official-mark.svg', 'yorushika-official-album.jpeg']) {
 const source = path.join(root, 'src/renderer', name);
 if (fs.existsSync(source)) fs.copyFileSync(source, path.join(assets, name));
}
copyFonts(root, app);
fs.copyFileSync(path.join(root, 'README.md'), path.join(destination, 'README.md'));
for(const name of ['README.en.md','CHANGELOG.md'])fs.copyFileSync(path.join(root,name),path.join(destination,name));
// Project notices are separate from the Electron runtime's own LICENSE.
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(app, 'LICENSE'));
fs.mkdirSync(path.join(app, 'docs/licenses'), { recursive: true });
for (const file of ['historical-mit.txt', 'notice.md']) fs.copyFileSync(path.join(root, 'docs/licenses', file), path.join(app, 'docs/licenses', file));
console.log(destination);
