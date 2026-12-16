import { existsSync } from 'node:fs';
import path from 'node:path';

export interface FfmpegResolveOptions {
  isPackaged: boolean;
  resourcesPath?: string;
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  fileExists?: (target: string) => boolean;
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

/**
 * Resolves the FFmpeg binary path.
 * Packaged builds prefer the bundled binary; on non-Windows platforms, if no bundled binary
 * is shipped, fall back to YORUSHIKA_FFMPEG or system `ffmpeg` on PATH.
 */
export function resolveFfmpegBinary(options: FfmpegResolveOptions): string {
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const fallback = env.YORUSHIKA_FFMPEG || 'ffmpeg';
  if (!options.isPackaged) return fallback;

  const resourcesPath = options.resourcesPath ?? process.resourcesPath;
  const bundled = path.join(resourcesPath, 'ffmpeg', ffmpegExecutableName(platform));
  if (platform === 'win32') return bundled;

  const checkExists = options.fileExists ?? existsSync;
  if (checkExists(bundled)) return bundled;
  // Finder does not inherit the user's shell PATH.
  if (platform === 'darwin' && !env.YORUSHIKA_FFMPEG) {
    return ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find(checkExists) ?? fallback;
  }
  return fallback;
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
