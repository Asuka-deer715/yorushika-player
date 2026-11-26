const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const metadata = require('../package.json');
const local = path.join(root, '.local-electron.json');
const executable = process.env.ELECTRON_BINARY || (fs.existsSync(path.join(root, 'node_modules/electron')) ? require(path.join(root, 'node_modules/electron')) : JSON.parse(fs.readFileSync(local, 'utf8')).electronBinary);
const build = spawnSync(process.execPath, [path.join(__dirname, 'build.cjs')], { stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status || 1);
const ffmpeg = process.env.YORUSHIKA_FFMPEG;
if (!ffmpeg || !path.isAbsolute(ffmpeg) || !fs.existsSync(ffmpeg)) throw new Error('请通过 YORUSHIKA_FFMPEG 指定现有 ffmpeg.exe 的绝对路径');
const suffix = process.env.YORUSHIKA_RELEASE_SUFFIX || '';
if (suffix && !/^[a-zA-Z0-9.-]+$/.test(suffix)) throw new Error('Invalid release suffix');
const destination = path.join(root, 'release', `Yorushika-${metadata.version}${suffix ? '-' + suffix : ''}-win-x64`);
if (fs.existsSync(destination)) throw new Error(`Output already exists: ${destination}`);
fs.cpSync(path.dirname(executable), destination, { recursive: true });
fs.renameSync(path.join(destination, 'electron.exe'), path.join(destination, 'Yorushika.exe'));
const iconResult = spawnSync(process.execPath,[path.join(__dirname,'apply-windows-icon.cjs'),path.join(destination,'Yorushika.exe'),executable],{stdio:'inherit'});
if(iconResult.status!==0)throw new Error('Windows icon generation failed');
const app = path.join(destination, 'resources', 'app');
fs.mkdirSync(app, { recursive: true });
for (const folder of ['dist/main', 'dist/shared', 'dist/desktop/catalog', 'dist/browser', 'src/main', 'src/desktop']) fs.cpSync(path.join(root, folder), path.join(app, folder), { recursive: true, filter: source => source !== path.join(root, 'src/desktop/assets/tram-prototype') });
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
const ffmpegDir = path.join(destination, 'resources', 'ffmpeg');
fs.mkdirSync(ffmpegDir, { recursive: true });
fs.copyFileSync(ffmpeg, path.join(ffmpegDir, 'ffmpeg.exe'));
fs.copyFileSync(path.join(root, 'dist/package.json'), path.join(app, 'dist/package.json'));
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({ name: metadata.name, productName: 'Yorushika', version: metadata.version, main: metadata.main, type: 'module' }));
// Keep the approved visual assets in the application bundle.
const assets = path.join(app, 'src/renderer');
fs.mkdirSync(assets, { recursive: true });
for (const name of ['yorushika-official-mark.svg', 'yorushika-official-album.jpeg']) {
 fs.copyFileSync(path.join(root, 'src/renderer', name), path.join(assets, name));
}
for (const file of ['src/desktop/index.html', 'dist/browser/desktop/app.js', 'dist/browser/desktop/settings/settings-view.js']) {
 const filename = path.join(app, file);
 let text = fs.readFileSync(filename, 'utf8');

 text = text.replace(/<option value="(?:serif|genryu|pearl|akazuki)">[^<]*<\/option>/g, '').replace('思源黑体', '系统字体');
 fs.writeFileSync(filename, text);
}
const css = path.join(app, 'src/desktop/desktop.css');
fs.writeFileSync(css, fs.readFileSync(css, 'utf8').replace(/@font-face\{[^}]*\}/g, ''));
fs.copyFileSync(path.join(root, 'README.md'), path.join(destination, 'README.md'));
console.log(destination);
