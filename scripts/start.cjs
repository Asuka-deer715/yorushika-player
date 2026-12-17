const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const project = require(path.join(root, 'package.json'));
const localPackage = path.join(root, 'node_modules', 'electron');
const configPath = path.join(root, '.local-electron.json');

function resolveElectron() {
  if (process.env.ELECTRON_BINARY) return process.env.ELECTRON_BINARY;
  if (fs.existsSync(localPackage)) {
    try {
      const executable = require(localPackage);
      if (fs.existsSync(executable)) return executable;
    } catch (error) {
      console.warn(`项目内 Electron 不可用：${error.message}`);
    }
  }
  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    return config.electronBinary;
  }
  throw new Error('没有找到 Electron。请安装项目依赖，或在 .local-electron.json 中指定已有运行程序。');
}

function needsLinuxNoSandbox(executable, options = {}) {
  const platform = options.platform ?? process.platform;
  if (platform !== 'linux') return false;
  const statSync = options.statSync ?? fs.statSync;
  const readFileSync = options.readFileSync ?? fs.readFileSync;
  const sandboxPath = path.join(path.dirname(executable), 'chrome-sandbox');
  try {
    const stat = statSync(sandboxPath);
    if (stat.uid === 0 && (stat.mode & 0o4000) !== 0) return false;
  } catch {
    return false;
  }
  const readSysctl = file => {
    try { return readFileSync(file, 'utf8').trim(); } catch { return ''; }
  };
  return readSysctl('/proc/sys/kernel/apparmor_restrict_unprivileged_userns') === '1'
    || readSysctl('/proc/sys/kernel/unprivileged_userns_clone') === '0';
}

function electronVersion(executable, readPlist = file =>
  execFileSync('/usr/bin/plutil', ['-extract', 'CFBundleShortVersionString', 'raw', file], {encoding:'utf8'}).trim()) {
  const folder = path.dirname(executable);
  if (path.basename(folder) === 'MacOS' && path.basename(path.dirname(folder)) === 'Contents') {
    return readPlist(path.resolve(folder, '../Info.plist'));
  }
  const file = path.resolve(folder, '../package.json');
  if (!fs.existsSync(file)) return;
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (manifest.name === 'electron') return manifest.version;
}

function main() {
  try {
    const executable = resolveElectron();
    if (!executable || !path.isAbsolute(executable) || !fs.existsSync(executable)) {
      throw new Error('Electron 路径无效，请检查 ELECTRON_BINARY 或 .local-electron.json。');
    }
    const foundVersion = electronVersion(fs.realpathSync(executable));
    if (foundVersion && foundVersion !== project.devDependencies.electron) {
      throw new Error(`Electron 版本不匹配：项目需要 ${project.devDependencies.electron}，找到 ${foundVersion}。`);
    }
    if (process.argv.includes('--check')) {
      console.log(`Electron ${foundVersion ?? '版本未核验'}: ${executable}`);
    } else {
      const env = { ...process.env };
      delete env.ELECTRON_RUN_AS_NODE;
      const temp = path.join(root, '.runtime', 'temp');
      fs.mkdirSync(temp, { recursive: true });
      env.TEMP = env.TMP = env.TMPDIR = temp;
      const extraArgs = process.argv.slice(2).filter(arg => arg !== '--check');
      const launchArgs = [...extraArgs];
      if (!launchArgs.includes('--no-sandbox') && needsLinuxNoSandbox(executable)) {
        console.warn('检测到当前 Linux 环境限制非特权 user namespace 且 chrome-sandbox 未设置 root 4755 权限，不会自动关闭沙箱。');
        // 不自动关闭沙箱；提示用户修复系统配置。
        console.warn('请配置 Chromium 沙箱后重试。');
      }
      launchArgs.push(root);
      const child = spawn(executable, launchArgs, { cwd: root, env, stdio: 'inherit' });
      child.on('error', error => { console.error(`启动 Electron 失败：${error.message}`); process.exitCode = 1; });
      child.on('exit', (code, signal) => { process.exitCode = code ?? (signal ? 1 : 0); });
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main();
}

module.exports = { resolveElectron, electronVersion, needsLinuxNoSandbox };
