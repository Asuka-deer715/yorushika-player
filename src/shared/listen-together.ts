/** All audio stays local; NetEase credentials never cross this API. */
export interface TogetherTrack {
  songId?: string; title: string; artist: string; album: string; durationMs: number;
  ids?: { netease?: string; qq?: string; kugou?: string };
}
export interface TogetherPlayback {
  /** 明确操作或曲目/启停状态边界；普通心跳不产生新操作。 */
  operation?:{id:string;type:'PLAY'|'PAUSE'|'GOTO'|'SEEK';origin:'local'|'remote'};
  track: TogetherTrack; playing: boolean; positionMs: number; atMs: number;
  playbackRate: number; revision: number; queue: TogetherTrack[];
}
export interface TogetherMember { id: string; name: string; ready: boolean; avatarUrl?: string }
export interface TogetherState {
  provider?: 'netease'; roomId?: string; songIds?: string[]; canControl?: boolean;
  status: 'idle' | 'hosting' | 'connecting' | 'connected' | 'reconnecting';
  /** Informational identity only; BOTH roles may report playback commands. */
  role: 'host' | 'guest' | null;
  members: TogetherMember[]; invite?: string; playback?: TogetherPlayback;
  rttMs: number; clockOffsetMs: number; error?: string;
}
export interface TogetherAccountStatus { inRoom: boolean; roomId?: string; members: TogetherMember[] }
export interface TogetherCreateOptions { songId?: string; songIds?: string[] }
export interface TogetherCommand { commandType: 'PLAY' | 'PAUSE' | 'GOTO' | 'SEEK'; songId: string; positionMs: number; playing: boolean }
export interface TogetherSyncAdvice { positionMs: number; action: 'wait' | 'none' | 'rate' | 'seek'; playbackRate: number; driftMs: number }
export type TogetherEvent = { type: 'state'; state: TogetherState }
  /** Legacy event shape for UI compilation only; official rooms do not emit this. */
  | { type: 'reaction'; kind: 'firework' | 'stop'; seed: number; atMs: number };
export interface ListenTogetherApi {
  /** Legacy nickname argument ignored; account nickname is authoritative. */
  createRoom(options?: TogetherCreateOptions | string): Promise<TogetherState>;
  joinRoom(input: string, legacyNickname?: string): Promise<TogetherState>;
  checkStatus(): Promise<TogetherAccountStatus>;
  attachCurrentRoom(): Promise<TogetherState>;
  leaveRoom(): Promise<void>;
  getState(): Promise<TogetherState>;
  reportCommand(command: TogetherCommand): Promise<void>;
  syncPlaylist(songIds: string[]): Promise<void>;
  syncPlayback(playback: Omit<TogetherPlayback, 'atMs' | 'revision' | 'operation'>): Promise<void>;
  /** 仅供主进程心跳采样，绝不转换为 SEEK 或发布远端操作。 */
  samplePlayback(value:{songId:string;positionMs:number;playing:boolean}):Promise<void>;
  /** Local buffering hint only; never advertised as peer readiness. */
  setReady(revision: number, ready: boolean): Promise<void>;
  /** Unsupported in official rooms; rejects with a readable error. */
  sendReaction(kind: 'firework' | 'stop', seed: number): Promise<void>;
  getSyncAdvice(positionMs: number, ready: boolean): Promise<TogetherSyncAdvice>;
  onRoomEvent(callback: (event: TogetherEvent) => void): () => void;
}
declare global { interface Window { listenTogether: ListenTogetherApi } }
