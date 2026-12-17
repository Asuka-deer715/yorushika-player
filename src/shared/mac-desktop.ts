export type MacCommand = 'play-pause' | 'previous' | 'next' | 'search' | 'settings'
  | 'open-folder' | 'lyrics' | 'mini' | 'volume-up' | 'volume-down';

export interface MacDesktopApi {
  onCommand(handler: (command: MacCommand) => void): () => void;
  onFullScreen(handler: (fullScreen: boolean) => void): () => void;
}
