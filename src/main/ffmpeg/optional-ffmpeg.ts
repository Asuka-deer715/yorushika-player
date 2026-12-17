import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { access, readFile, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { promisify } from 'node:util';
import { ffmpegCandidates, validFfmpegPath, type FfmpegResolveOptions } from '../platform';
import type { FfmpegSource, FfmpegStatus } from '../../shared/ffmpeg';

const exec = promisify(execFile);
type Candidate = { path: string; source: FfmpegSource };
type Available = Candidate & { version: string };
type Options = FfmpegResolveOptions & { dataRoot: string; probe?: (executable: string) => Promise<string | null> };

export const ffmpegNotAvailable = '未找到可用的视频处理组件。可在「设置 → 常规 → FFmpeg」按需下载；普通播放不受影响。';

async function detect(executable: string): Promise<string | null> {
  const { stdout } = await exec(executable, ['-version'], {
    windowsHide: true, shell: false, timeout: 3000, maxBuffer: 64 * 1024,
    cwd: path.dirname(executable),
  });
  return /^ffmpeg version ([\w.+-]{1,120})(?:\s|$)/.exec(stdout)?.[1] ?? null;
}

export function createFfmpegRuntime(options: Options) {
  const config = path.join(options.dataRoot, 'optional-ffmpeg.json');
  const platform = options.platform ?? process.platform;
  const probe = options.probe ?? detect;
  let last: { executable: string; key: string; expires: number; version: string } | undefined;
  let pending: { executable: string; key: string; task: Promise<string | null> } | undefined;

  async function readConfigured(): Promise<string | null> {
    try {
      if ((await stat(config)).size > 4096) return null;
      const file = JSON.parse(await readFile(config, 'utf8'))?.path;
      return validFfmpegPath(file, platform) ? file : null;
    } catch { return null; }
  }

  async function inspect(candidate: Candidate): Promise<Available | null> {
    try {
      const executable = await realpath(candidate.path);
      if (!validFfmpegPath(executable, platform)) return null;
      const file = await stat(executable);
      if (!file.isFile()) return null;
      await access(executable, constants.X_OK);
      const key = [file.size, file.ino, file.mtimeMs].join(':');
      if (last?.executable === executable && last.key === key && last.expires > Date.now()) {
        return { ...candidate, path: executable, version: last.version };
      }
      const task = pending?.executable === executable && pending.key === key
        ? pending.task : probe(executable).catch(() => null);
      pending = { executable, key, task };
      let version: string | null;
      try { version = await task; }
      finally { if (pending?.task === task) pending = undefined; }
      if (!version) return null;
      last = { executable, key, expires: Date.now() + 10000, version };
      return { ...candidate, path: executable, version };
    } catch { return null; }
  }

  async function lookup(configured?: string | null): Promise<Available | null> {
    const selected = configured === undefined ? await readConfigured() : configured;
    const seen = new Set<string>();
    for (const candidate of ffmpegCandidates(options, selected)) {
      const key = platform === 'win32' ? candidate.path.toLowerCase() : candidate.path;
      if (seen.has(key)) continue;
      seen.add(key);
      const found = await inspect(candidate);
      if (found) return found;
    }
    return null;
  }

  async function status(): Promise<FfmpegStatus> {
    const selected = await readConfigured();
    const found = await lookup(selected);
    return { source: found?.source ?? null, version: found?.version ?? null, selected: Boolean(selected) };
  }

  // Only use from a native, user-confirmed picker or another trusted main-process installer.
  async function useLocalBinary(executable: string): Promise<FfmpegStatus> {
    if (!validFfmpegPath(executable, platform)) throw new Error('请选择本机可信的 FFmpeg 可执行文件。');
    const available = await inspect({ path: executable, source: 'selected' });
    if (!available) throw new Error('无法运行此 FFmpeg：请选择解压后可独立运行的 FFmpeg。');
    const temporary = config + '.' + randomUUID() + '.tmp';
    try {
      await writeFile(temporary, JSON.stringify({ path: available.path }), { flag: 'wx', mode: 0o600 });
      await rename(temporary, config);
    } finally { await unlink(temporary).catch(() => {}); }
    return { source: 'selected', version: available.version, selected: true };
  }

  async function reset(): Promise<FfmpegStatus> {
    try { await unlink(config); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
    return status();
  }

  return { lookup, status, useLocalBinary, reset };
}

export type FfmpegRuntime = ReturnType<typeof createFfmpegRuntime>;
