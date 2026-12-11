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
  return checkExists(bundled) ? bundled : fallback;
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
