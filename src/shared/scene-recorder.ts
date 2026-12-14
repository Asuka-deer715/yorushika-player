export interface SceneRecorderSaveResult {
  saved: boolean;
  format?: 'mp4' | 'webm';
}

export interface SceneRecorderApi {
  windowSourceId(): Promise<string>;
  saveVideo(bytes: Uint8Array, suggestedName: string): Promise<SceneRecorderSaveResult>;
}

declare global {
  interface Window {
    sceneRecorder?: SceneRecorderApi;
  }
}
