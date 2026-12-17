export type FfmpegSource = 'selected' | 'environment' | 'bundled' | 'path';
export interface FfmpegStatus { source: FfmpegSource | null; version: string | null; selected: boolean }
export interface FfmpegApi {
  status(): Promise<FfmpegStatus>;
  choose(): Promise<FfmpegStatus | null>;
  reset(): Promise<FfmpegStatus>;
  openDownload(): Promise<void>;
}
declare global { interface Window { ffmpeg?: FfmpegApi } }
