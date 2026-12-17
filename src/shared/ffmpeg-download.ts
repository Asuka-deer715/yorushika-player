export type FfmpegDownloadPhase = 'idle' | 'download' | 'verify' | 'activate' | 'done' | 'cancelled' | 'error' | 'unsupported';
export interface FfmpegDownloadState {
  phase: FfmpegDownloadPhase; bytes: number; total: number; version: string;
  failure?: 'verification' | 'network' | 'unavailable';
}
export interface FfmpegDownloadApi {
  state(): Promise<FfmpegDownloadState>;
  start(): Promise<FfmpegDownloadState>;
  cancel(): Promise<FfmpegDownloadState>;
}
declare global { interface Window { ffmpegDownload?: FfmpegDownloadApi } }
