export interface SceneRecorderSaveResult {
  saved: boolean;
  format?: 'mp4' | 'webm';
  filePath?: string;
}

export interface SceneRecorderApi {
  windowSourceId(): Promise<string>;
  getSaveDir(): Promise<string>;
  chooseSaveDir(): Promise<string | null>;
  openSaveDir(): Promise<void>;
  saveVideo(bytes: Uint8Array, suggestedName: string): Promise<SceneRecorderSaveResult>;
}

declare global {
  interface Window {
    sceneRecorder?: SceneRecorderApi;
  }
}
