import type { FfmpegSource } from '../shared/ffmpeg';
import path from 'node:path';

export interface FfmpegResolveOptions {
  isPackaged: boolean;
  resourcesPath?: string;
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
}

export interface AppPathProvider {
  getPath(name: 'appData' | 'downloads' | 'home'): string;
}

const DEFAULT_ASSETS_DIR = path.resolve(__dirname, '../../src/desktop/assets');

/** Returns the platform-appropriate icon file path (.ico on Windows, .png on Linux/macOS). */
export function appIconPath(
  platform: NodeJS.Platform = process.platform,
  assetsDir: string = DEFAULT_ASSETS_DIR,
): string {
  return path.join(assetsDir, platform === 'win32' ? 'elma.ico' : 'elma.png');
}

/** Returns the platform-appropriate FFmpeg executable filename. */
export function ffmpegExecutableName(platform: NodeJS.Platform = process.platform): string {
  return platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
}

/** Accept only explicit filesystem paths, not commands, UNC paths or Windows device names. */
export function validFfmpegPath(file: unknown, platform: NodeJS.Platform): file is string {
  if (typeof file !== 'string' || file.length > 1024 || /[\0\r\n]/u.test(file)) return false;
  if (platform === 'win32') {
    return /^[a-z]:[\\/][^:*?"<>|]*$/iu.test(file) && /^ffmpeg\.exe$/iu.test(path.win32.basename(file));
  }
  return path.posix.isAbsolute(file) && path.posix.basename(file) === 'ffmpeg';
}

/** Explicit selection first. No bare command and no empty/relative PATH entries. */
export function ffmpegCandidates(options: FfmpegResolveOptions, selected: string | null = null) {
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const paths = platform === 'win32' ? path.win32 : path.posix;
  const candidates: { path: string; source: FfmpegSource }[] = [];
  const add = (file: unknown, source: FfmpegSource) => {
    if (validFfmpegPath(file, platform)) candidates.push({ path: paths.normalize(file), source });
  };
  add(selected, 'selected');
  add(env.YORUSHIKA_FFMPEG, 'environment');
  const resources = options.resourcesPath ?? process.resourcesPath;
  const name = ffmpegExecutableName(platform);
  if (resources && options.isPackaged && paths.isAbsolute(resources)) {
    add(paths.join(resources, 'ffmpeg', name), 'bundled');
  }
  const commandPath = env.PATH ?? env.Path ?? '';
  for (const entry of commandPath.split(paths.delimiter)) {
    const folder = entry.startsWith('"') && entry.endsWith('"') ? entry.slice(1, -1) : entry;
    if (paths.isAbsolute(folder)) add(paths.join(folder, name), 'path');
  }
  // Finder doesn't inherit an interactive shell's Homebrew PATH.
  if (platform === 'darwin' && options.isPackaged) {
    add('/opt/homebrew/bin/ffmpeg', 'path');
    add('/usr/local/bin/ffmpeg', 'path');
  }
  return candidates;
}

/** Returns platform-appropriate candidate directories for Bilibili desktop download caches. */
export function biliCacheCandidateRoots(
  app: AppPathProvider,
  platform: NodeJS.Platform = process.platform,
): string[] {
  if (platform === 'win32') {
    return [
      path.join(app.getPath('appData'), 'Bilibili', 'download'),
      path.join(app.getPath('downloads'), 'bilibili'),
      path.join('G:\\', 'bilimovie'),
      path.join('G:\\', 'Bilibili', 'download'),
    ];
  }
  if (platform === 'linux') {
    return [
      path.join(app.getPath('downloads'), 'bilibili'),
      path.join(app.getPath('appData'), 'bilibili', 'download'),
      path.join(app.getPath('appData'), 'Bilibili', 'download'),
      path.join(app.getPath('home'), '.config', 'bilibili', 'download'),
    ];
  }
  return [
    path.join(app.getPath('downloads'), 'bilibili'),
    path.join(app.getPath('appData'), 'bilibili', 'download'),
  ];
}

export function playerDataRoot(
  app: { isPackaged: boolean; getPath(name: 'appData' | 'userData'): string },
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (env.YORUSHIKA_DATA_DIR) return env.YORUSHIKA_DATA_DIR;
  if (!app.isPackaged) return path.resolve(__dirname, '../../.runtime');
  if (platform === 'darwin') return path.join(app.getPath('appData'), 'Yorushika Mac');
  return app.getPath('userData');
}

export interface MainWindowFrameOptions {
  useTitleBarOverlay: boolean;
  titleBarStyle: 'hidden' | 'default';
  titleBarOverlay?: { color: string; symbolColor: string; height: number };
  trafficLightPosition?: { x: number; y: number };
}

/**
 * 返回主窗口标题栏配置：
 * macOS 保留原生红黄绿按钮，Windows 使用标题栏叠层。Linux 默认使用系统原生标题栏，
 * 避免 GNOME/KDE/Wayland 下 titleBarOverlay 缺失窗口控制按钮导致无法关闭或拖拽。
 */
export function mainWindowFrameOptions(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
): MainWindowFrameOptions {
  if (platform === 'darwin') {
    return {
      titleBarStyle: 'hidden',
      trafficLightPosition: { x: 15, y: 22 },
      useTitleBarOverlay: false,
    };
  }
  const useCustomOnLinux = env.YORUSHIKA_LINUX_CUSTOM_TITLEBAR === '1';
  if (platform === 'linux' && !useCustomOnLinux) {
    return {
      useTitleBarOverlay: false,
      titleBarStyle: 'default',
    };
  }
  return {
    useTitleBarOverlay: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#f5f5f1', symbolColor: '#202c35', height: 58 },
  };
}

/**
 * 判断当前 Linux 桌面是否可能静默隐藏托盘图标：
 * 原生 GNOME（不含自带 AppIndicator 扩展的 Ubuntu GNOME）中 Electron 创建 Tray 不会抛错但图标不可见，
 * 若允许“隐藏到托盘”会导致窗口消失无法找回。用户安装扩展后可设 YORUSHIKA_LINUX_FORCE_TRAY=1 强制启用。
 */
export function linuxTrayLikelyHidden(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (platform !== 'linux') return false;
  if (env.YORUSHIKA_LINUX_FORCE_TRAY === '1') return false;
  const desktop = [env.XDG_CURRENT_DESKTOP, env.XDG_SESSION_DESKTOP, env.DESKTOP_SESSION]
    .filter(Boolean)
    .join(':')
    .toLowerCase();
  return desktop.includes('gnome') && !desktop.includes('ubuntu');
}

export interface AuxiliaryWindowPlatformOptions {
  transparent: boolean;
  backgroundColor?: string;
}

/**
 * 返回辅助浮窗（迷你模式 / 桌面歌词）的平台窗口选项：
 * 默认使用透明背景；Linux 无合成器 X11 环境出现黑底时可通过 YORUSHIKA_LINUX_OPAQUE_AUX=1 回退不透明深色底。
 */
export function auxiliaryWindowPlatformOptions(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
): AuxiliaryWindowPlatformOptions {
  if (platform === 'linux' && env.YORUSHIKA_LINUX_OPAQUE_AUX === '1') {
    return {
      transparent: false,
      backgroundColor: '#1f2830',
    };
  }
  return { transparent: true };
}
