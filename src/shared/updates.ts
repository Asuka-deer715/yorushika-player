export type UpdateChannel = 'stable' | 'preview';
export interface UpdateState {
  status: 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'error';
  currentVersion: string;
  supported: boolean;
  channel?: UpdateChannel;
  checked?: boolean;
  version?: string;
  name?: string;
  notes?: string;
  publishedAt?: string;
  sha256?: string;
  kind?: 'exe' | 'dmg' | 'deb' | 'archive';
  size?: number;
  received?: number;
  error?: string;
}
export interface UpdatesApi {
  state(): Promise<UpdateState>;
  check(channel: UpdateChannel): Promise<UpdateState>;
  download(): Promise<UpdateState>;
  cancel(): Promise<UpdateState>;
  install(): Promise<void>;
  onState(listener: (state: UpdateState) => void): () => void;
}
declare global { interface Window { updates: UpdatesApi } }
