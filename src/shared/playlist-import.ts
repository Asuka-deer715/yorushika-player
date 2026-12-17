// 多平台歌单一键导入的共享类型定义（主进程与渲染进程共用，并预留插件广场扩展位）

export type ExternalPlaylistPlatform =
  | 'netease'
  | 'qq'
  | 'kugou'
  | 'youtube'
  | 'spotify'
  | 'apple'
  | (string & {});

export interface ImportedPlaylistTrack {
  title: string;
  artist: string;
  album?: string;
  /** 若属于本机已接入音源平台（netease / qq / kugou），直接附带可播放曲目 ID。 */
  mediaId?: string;
  /** 原平台单曲链接，便于用户跳转或后续音源匹配。 */
  externalUrl?: string;
}

export interface ImportedPlaylistPreview {
  platform: ExternalPlaylistPlatform;
  platformName: string;
  playlistId: string;
  title: string;
  sourceUrl: string;
  tracks: ImportedPlaylistTrack[];
  skipped?: number;
}

export interface PlaylistImporterMeta {
  id: ExternalPlaylistPlatform;
  name: string;
}

export interface PlaylistImportApi {
  supportedPlatforms(): Promise<PlaylistImporterMeta[]>;
  parse(input: string): Promise<ImportedPlaylistPreview>;
  openExternal(url: string): Promise<void>;
}

declare global {
  interface Window {
    playlistImport: PlaylistImportApi;
  }
}
