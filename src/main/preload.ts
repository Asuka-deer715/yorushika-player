import { contextBridge, ipcRenderer } from 'electron';
import type { LibraryApi, FolderUpdate } from '../shared/library';
import type { FfmpegApi } from '../shared/ffmpeg';
import type { FfmpegDownloadApi } from '../shared/ffmpeg-download';
import type { RoomAfterglowFontApi } from '../shared/room-afterglow-font';
import type { SongVideoBackgroundApi } from '../shared/song-video-background';
import type { FilmPackApi } from '../shared/film-pack';
import type { MacCommand, MacDesktopApi } from '../shared/mac-desktop';

if (process.platform === 'darwin') {
  const commands = new Set<string>([
    'play-pause', 'previous', 'next', 'search', 'settings',
    'open-folder', 'lyrics', 'mini', 'volume-up', 'volume-down',
  ] satisfies MacCommand[]);
  const macDesktop: MacDesktopApi = {
    onCommand(handler) {
      const listener = (_event: unknown, command: unknown) => {
        if (typeof command === 'string' && commands.has(command)) handler(command as MacCommand);
      };
      ipcRenderer.on('window:mac-command', listener);
      return () => ipcRenderer.removeListener('window:mac-command', listener);
    },
    onFullScreen(handler) {
      const listener = (_event: unknown, fullScreen: unknown) => {
        if (typeof fullScreen === 'boolean') handler(fullScreen);
      };
      ipcRenderer.on('window:mac-fullscreen', listener);
      return () => ipcRenderer.removeListener('window:mac-fullscreen', listener);
    },
  };
  contextBridge.exposeInMainWorld('macDesktop', macDesktop);
}


const library: LibraryApi = {
  audioInfo:id=>ipcRenderer.invoke('library:audio-info',id),
  list: () => ipcRenderer.invoke('library:list'),
  rescanCatalogTags:()=>ipcRenderer.invoke('library:rescan-catalog-tags'),
  rename:(id,name)=>ipcRenderer.invoke('library:rename',id,name),
  removeVideo:id=>ipcRenderer.invoke('library:remove-video',id),
  removeMedia:id=>ipcRenderer.invoke('library:remove-media',id),
  subtitleTracks:id=>ipcRenderer.invoke('library:subtitle-tracks',id),
  subtitleText:(id,index)=>ipcRenderer.invoke('library:subtitle-text',id,index),
  subtitleOverlay:(id,index,jobId)=>ipcRenderer.invoke('subtitle-overlay:prepare',id,index,jobId),
  cancelSubtitleOverlay:()=>ipcRenderer.invoke('subtitle-overlay:cancel'),
  onSubtitleProgress:handler=>{const listener:Parameters<typeof ipcRenderer.on>[1]=(_event,progress)=>handler(progress);ipcRenderer.on('subtitle-overlay:progress',listener);return ()=>ipcRenderer.removeListener('subtitle-overlay:progress',listener);},
  setVideoCategory:(id,category)=>ipcRenderer.invoke('library:video-category',id,category),
  setVideoSelfMade:(id,selfMade)=>ipcRenderer.invoke('library:video-self-made',id,selfMade),
  importFiles: (kind,prefix) => ipcRenderer.invoke('library:import', kind,prefix),
  importAudioFolder:prefix=>ipcRenderer.invoke('library:import-audio-folder',prefix),
  watchedFolders: () => ipcRenderer.invoke('library:watched-folders'),
  watchAudioFolder: prefix => ipcRenderer.invoke('library:watch-audio-folder', prefix),
  checkAudioFolder: id => ipcRenderer.invoke('library:check-audio-folder', id),
  stopWatchingFolder: id => ipcRenderer.invoke('library:unwatch-audio-folder', id),
  onFolderUpdate(handler) {
    const listener = (_event: Electron.IpcRendererEvent, update: FolderUpdate) => handler(update);
    ipcRenderer.on('library:folder-update', listener);
    return () => { ipcRenderer.removeListener('library:folder-update', listener); };
  },
  relink: id => ipcRenderer.invoke('library:relink', id),
};
contextBridge.exposeInMainWorld('library', library);
const ffmpeg: FfmpegApi = {
  status: () => ipcRenderer.invoke('ffmpeg:status'),
  choose: () => ipcRenderer.invoke('ffmpeg:choose'),
  reset: () => ipcRenderer.invoke('ffmpeg:reset'),
  openDownload: () => ipcRenderer.invoke('ffmpeg:open-download'),
};
contextBridge.exposeInMainWorld('ffmpeg', ffmpeg);
const ffmpegDownload: FfmpegDownloadApi = {
  state: () => ipcRenderer.invoke('ffmpeg-download:state'),
  start: () => ipcRenderer.invoke('ffmpeg-download:start'),
  cancel: () => ipcRenderer.invoke('ffmpeg-download:cancel'),
};
contextBridge.exposeInMainWorld('ffmpegDownload', ffmpegDownload);
const songVideoBackground: SongVideoBackgroundApi = {
  get: id => ipcRenderer.invoke('song-video-background:get',id),
  pick: id => ipcRenderer.invoke('song-video-background:pick',id),
  clear: id => ipcRenderer.invoke('song-video-background:clear',id),
};
contextBridge.exposeInMainWorld('songVideoBackground',songVideoBackground);
const filmPack:FilmPackApi={
  list:()=>ipcRenderer.invoke('film-pack:list'),
  install:()=>ipcRenderer.invoke('film-pack:install'),
  apply:(songId,imageId)=>ipcRenderer.invoke('film-pack:apply',songId,imageId),
};
contextBridge.exposeInMainWorld('filmPack',filmPack);
const roomAfterglowFont:RoomAfterglowFontApi={
  get:id=>ipcRenderer.invoke('room-afterglow-font:get',id),
  install:id=>ipcRenderer.invoke('room-afterglow-font:install',id),
  cancel:id=>ipcRenderer.invoke('room-afterglow-font:cancel',id),
};
contextBridge.exposeInMainWorld('roomAfterglowFont',roomAfterglowFont);
contextBridge.exposeInMainWorld('interfacePreferences', {
  defaultLanguage: process.argv.includes('--yorushika-default-language=zh-TW') ? 'zh-TW' : 'zh-CN',
  setLanguage: (language: string) => ipcRenderer.send('window:interface-language', language),
});
contextBridge.exposeInMainWorld('youtubeMusic', {
  info: () => ipcRenderer.invoke('youtube-music:info'),
  validate: (input: string) => ipcRenderer.invoke('youtube-music:validate', input),
  preview: (input: string) => ipcRenderer.invoke('youtube-music:preview', input),
  openPlaylist: (id: string) => ipcRenderer.invoke('youtube-music:open-playlist', id),
  openSong: (id: string) => ipcRenderer.invoke('youtube-music:open-song', id),
  link: () => ipcRenderer.invoke('youtube-music:link'),
  unlink: () => ipcRenderer.invoke('youtube-music:unlink'),
  playlists: () => ipcRenderer.invoke('youtube-music:playlists'),
  tracks: (id: string) => ipcRenderer.invoke('youtube-music:tracks', id),
});

import type { CollectionApi } from '../shared/collection';
const collection: CollectionApi = {
 chorus:id=>ipcRenderer.invoke('collection:chorus',id).catch(()=>[]),
 autoMetadata:id=>ipcRenderer.invoke('collection:auto-metadata',id),
 catalogVideos:()=>ipcRenderer.invoke('catalog:videos'),addCatalogVideo:(release,track,video)=>ipcRenderer.invoke('catalog:video-add',release,track,video),removeCatalogVideo:(release,track,video)=>ipcRenderer.invoke('catalog:video-remove',release,track,video),
 catalogAssignments:()=>ipcRenderer.invoke('catalog:assignments'),assignCatalog:(media,release,track)=>ipcRenderer.invoke('catalog:assign',media,release,track),unassignCatalog:media=>ipcRenderer.invoke('catalog:unassign',media),
 audioForVideo:id=>ipcRenderer.invoke('video-links:audio-for-video',id),
 videos:id=>ipcRenderer.invoke('video-links:list',id),linkVideo:(a,v)=>ipcRenderer.invoke('video-links:add',a,v),replaceVideoLink:(a,oldV,newV)=>ipcRenderer.invoke('video-links:replace',a,oldV,newV),unlinkVideo:(a,v)=>ipcRenderer.invoke('video-links:remove',a,v),
 cover:id=>ipcRenderer.invoke('cover:get',id),setCover:(id,url)=>ipcRenderer.invoke('cover:set',id,url),
 searchPlatformLyrics:(provider,title,artist,page)=>ipcRenderer.invoke('lyrics:platform-search',provider,title,artist,page),
 applyPlatformLyrics:(provider,id,remote)=>ipcRenderer.invoke('lyrics:platform-apply',provider,id,remote),
 searchLyrics:(title,artist)=>ipcRenderer.invoke('lyrics:search',title,artist),
 applyOnlineLyrics:(id,candidate)=>ipcRenderer.invoke('lyrics:apply-online',id,candidate),
 renamePlaylist:(id,name)=>ipcRenderer.invoke('collection:rename',id,name),setPlaylistCover:(id,cover)=>ipcRenderer.invoke('collection:cover',id,cover),reorderPlaylist:(id,mediaIds)=>ipcRenderer.invoke('collection:reorder',id,mediaIds),
 setPlaylistDescription:(id,description)=>ipcRenderer.invoke('collection:description',id,description),
 likedTracks:()=>ipcRenderer.invoke('collection:liked'),setLikedTrack:(track,liked)=>ipcRenderer.invoke('collection:like',track,liked),
 playlists:()=>ipcRenderer.invoke('collection:list'),createPlaylist:name=>ipcRenderer.invoke('collection:create',name),importPlaylist:(name,description,entries)=>ipcRenderer.invoke('collection:import-playlist',name,description,entries),deletePlaylist:id=>ipcRenderer.invoke('collection:delete',id),
 addToPlaylist:(id,items)=>ipcRenderer.invoke('collection:add',id,items),addOnlineToPlaylist:(id,track)=>ipcRenderer.invoke('collection:add-online',id,track),addOnlineBatchToPlaylist:(id,tracks)=>ipcRenderer.invoke('collection:add-online-batch',id,tracks),removeFromPlaylist:(id,items)=>ipcRenderer.invoke('collection:remove',id,items),
 lyrics:id=>ipcRenderer.invoke('lyrics:get',id),importLyrics:(id,language)=>ipcRenderer.invoke('lyrics:import',id,language),exportLyrics:(content,suggestedName)=>ipcRenderer.invoke('lyrics:export',content,suggestedName),setOffset:(id,offset)=>ipcRenderer.invoke('lyrics:offset',id,offset),
};
contextBridge.exposeInMainWorld('collection',collection);

import type { CollectionBackupApi } from '../shared/collection-backup';
contextBridge.exposeInMainWorld('collectionBackup',{
  save:settings=>ipcRenderer.invoke('collection-backup:save',settings),
  open:()=>ipcRenderer.invoke('collection-backup:open'),
  map:(token,index)=>ipcRenderer.invoke('collection-backup:map',token,index),
  prepare:token=>ipcRenderer.invoke('collection-backup:prepare',token),
  commit:token=>ipcRenderer.invoke('collection-backup:commit',token),
  discard:token=>ipcRenderer.invoke('collection-backup:discard',token),
} satisfies CollectionBackupApi);

import type { OnlineSourcesApi } from '../shared/online-sources';
const sources:OnlineSourcesApi={
 bilibiliVideoOpen:(key,bounds)=>ipcRenderer.invoke('sources:bilibili-video-open',key,bounds),
 bilibiliVideoBounds:bounds=>ipcRenderer.invoke('sources:bilibili-video-bounds',bounds),
 bilibiliVideoControl:(action,value)=>ipcRenderer.invoke('sources:bilibili-video-control',action,value),
 bilibiliVideoStop:()=>ipcRenderer.invoke('sources:bilibili-video-stop'),
 onBilibiliVideoState:callback=>{const listener:Parameters<typeof ipcRenderer.on>[1]=(_event,state)=>callback(state);ipcRenderer.on('sources:bilibili-video-state',listener);return ()=>ipcRenderer.removeListener('sources:bilibili-video-state',listener);},bilibiliDownloadStart:(key,authorized)=>ipcRenderer.invoke('sources:bilibili-download-start',key,authorized),bilibiliDownloadCancel:jobId=>ipcRenderer.invoke('sources:bilibili-download-cancel',jobId),onBilibiliDownloadProgress:callback=>{const listener:Parameters<typeof ipcRenderer.on>[1]=(_event,value)=>callback(value);ipcRenderer.on('sources:bilibili-download-progress',listener);return ()=>ipcRenderer.removeListener('sources:bilibili-download-progress',listener);},bilibiliLibrary:()=>ipcRenderer.invoke('sources:bilibili-library'),bilibiliClassify:entries=>ipcRenderer.invoke('sources:bilibili-classify',entries),bilibiliSetCategory:(key,category)=>ipcRenderer.invoke('sources:bilibili-set-category',key,category),bilibiliCopyLyrics:(key,audioId)=>ipcRenderer.invoke('sources:bilibili-copy-lyrics',key,audioId),bilibiliStatus:()=>ipcRenderer.invoke('sources:bilibili-status'),bilibiliLogin:()=>ipcRenderer.invoke('sources:bilibili-login'),bilibiliLogout:()=>ipcRenderer.invoke('sources:bilibili-logout'),list:()=>ipcRenderer.invoke('sources:list'),add:(input,title)=>ipcRenderer.invoke('sources:add',input,title),rename:(key,title)=>ipcRenderer.invoke('sources:rename',key,title),remove:key=>ipcRenderer.invoke('sources:remove',key),open:key=>ipcRenderer.invoke('sources:open',key),lyrics:(key,mediaId)=>ipcRenderer.invoke('sources:lyrics',key,mediaId)};
contextBridge.exposeInMainWorld('sources',sources);

contextBridge.exposeInMainWorld('appearance',{recordingDemo:process.env.YORUSHIKA_RECORDING_DEMO==='1',firstGuide:()=>ipcRenderer.invoke('appearance:first-guide'),completeFirstGuide:()=>ipcRenderer.invoke('appearance:first-guide-complete'),setDialogBackdrops:(layers:{r:number;g:number;b:number;a:number}[])=>ipcRenderer.invoke('appearance:dialog-backdrops',layers),setIntro:(active:boolean)=>ipcRenderer.invoke('appearance:intro',active),whenVisible:()=>ipcRenderer.invoke('appearance:visible'),setColors:(background:string,foreground:string)=>ipcRenderer.invoke('appearance:colors',background,foreground)});

contextBridge.exposeInMainWorld('windowSettings',{getCloseBehavior:()=>ipcRenderer.invoke('window:close-behavior:get'),setCloseBehavior:(mode:string)=>ipcRenderer.invoke('window:close-behavior:set',mode)});

contextBridge.exposeInMainWorld('closeDialog',{onRequest:(callback:()=>void)=>ipcRenderer.on('window:close-request',()=>callback()),respond:(mode:string,remember:boolean)=>ipcRenderer.invoke('window:close-response',mode,remember)});

contextBridge.exposeInMainWorld('catalogSearch',{official:()=>ipcRenderer.invoke('catalog:official-videos'),open:(title:string,artist:string)=>ipcRenderer.invoke('catalog:open-search',title,artist)});

contextBridge.exposeInMainWorld('auxWindows',{unlockLyrics:()=>ipcRenderer.invoke('aux:unlock-lyrics'),open:(kind:string)=>ipcRenderer.invoke('aux:open',kind),close:(kind:string)=>ipcRenderer.invoke('aux:close',kind),publish:(state:unknown)=>ipcRenderer.send('aux:publish',state),onAction:(callback:(action:string)=>void)=>ipcRenderer.on('aux:action',(_event,action)=>callback(action)),onRequest:(callback:()=>void)=>ipcRenderer.on('aux:request-state',()=>callback()),onClosed:(callback:(kind:string)=>void)=>ipcRenderer.on('aux:closed',(_event,kind)=>callback(kind))});

contextBridge.exposeInMainWorld('catalogCoverCache',{get:(id:string)=>ipcRenderer.invoke('catalog-cover:get',id),save:(id:string,url:string)=>ipcRenderer.invoke('catalog-cover:save',id,url)});

contextBridge.exposeInMainWorld('homeGallery',{get:()=>ipcRenderer.invoke('home-gallery:get'),set:(state:unknown)=>ipcRenderer.invoke('home-gallery:set',state)});

contextBridge.exposeInMainWorld('storySources',{open:(url:string)=>ipcRenderer.invoke('story:source',url),details:()=>ipcRenderer.invoke('story:details')});
import type {NeteaseApi} from '../shared/netease';
const netease:NeteaseApi={hasSession:intent=>ipcRenderer.invoke('netease:has-session',intent),songMv:id=>ipcRenderer.invoke('netease:song-mv',id),lyrics:id=>ipcRenderer.invoke('netease:lyrics',id),status:retry=>ipcRenderer.invoke('netease:status',retry),loginWeb:()=>ipcRenderer.invoke('netease:login-web'),sendCaptcha:phone=>ipcRenderer.invoke('netease:send-captcha',phone),loginCaptcha:(phone,captcha)=>ipcRenderer.invoke('netease:login-captcha',phone,captcha),playbackError:id=>ipcRenderer.invoke('netease:playback-error',id),logout:()=>ipcRenderer.invoke('netease:logout'),playlists:force=>ipcRenderer.invoke('netease:playlists',force),tracks:id=>ipcRenderer.invoke('netease:tracks',id)};
contextBridge.exposeInMainWorld('netease',netease);

import type {UpdatesApi} from '../shared/updates';
const updates:UpdatesApi={state:()=>ipcRenderer.invoke('updates:state'),check:channel=>ipcRenderer.invoke('updates:check',channel),download:()=>ipcRenderer.invoke('updates:download'),cancel:()=>ipcRenderer.invoke('updates:cancel'),install:()=>ipcRenderer.invoke('updates:install'),onState:listener=>{const handler=(_event:unknown,state:Parameters<typeof listener>[0])=>listener(state);ipcRenderer.on('updates:state',handler);return ()=>ipcRenderer.removeListener('updates:state',handler);}};
contextBridge.exposeInMainWorld('updates',updates);

import type {PlatformAccountsApi} from '../shared/platform-accounts';
const platformAccounts:PlatformAccountsApi={artistReleases:(query,offset,provider='qq',selectedId)=>ipcRenderer.invoke(provider==='netease'?'netease:artist-releases':provider==='kugou'?'platform:kugou-artist-releases':'platform:qq-artist-releases',query,offset,selectedId),releaseTracks:(id,provider='qq')=>ipcRenderer.invoke(provider==='netease'?'netease:release-tracks':provider==='kugou'?'platform:kugou-release-tracks':'platform:qq-release-tracks',id),songMv:(p,id,query)=>ipcRenderer.invoke('platform:mv',p,id,query),mvError:(p,id)=>ipcRenderer.invoke('platform:mv-error',p,id),hasSession:(p,intent)=>ipcRenderer.invoke('platform:has-session',p,intent),search:(p,query,intent,page)=>ipcRenderer.invoke('platform:search',p,query,intent,page),lyrics:(p,id,title,artist)=>ipcRenderer.invoke('platform:lyrics',p,id,title,artist),playbackError:(p,id)=>ipcRenderer.invoke('platform:playback-error',p,id),qr:(p,mode)=>ipcRenderer.invoke('platform:qr',p,mode),cancelQr:p=>ipcRenderer.invoke('platform:cancel-qr',p),poll:p=>ipcRenderer.invoke('platform:poll',p),status:(p,force)=>ipcRenderer.invoke('platform:status',p,force),playlists:(p,force)=>ipcRenderer.invoke('platform:playlists',p,force),tracks:(p,id)=>ipcRenderer.invoke('platform:tracks',p,id),logout:p=>ipcRenderer.invoke('platform:logout',p)};
contextBridge.exposeInMainWorld('platformAccounts',platformAccounts);

import type {ListenTogetherApi} from '../shared/listen-together';
const listenTogether:ListenTogetherApi={
 createRoom:options=>ipcRenderer.invoke('listen-together:create',options),
 checkStatus:()=>ipcRenderer.invoke('listen-together:status'),
 attachCurrentRoom:()=>ipcRenderer.invoke('listen-together:attach'),
 reportCommand:command=>ipcRenderer.invoke('listen-together:command',command),
 syncPlaylist:ids=>ipcRenderer.invoke('listen-together:playlist',ids),
 joinRoom:(invite,name)=>ipcRenderer.invoke('listen-together:join',invite,name),
 leaveRoom:()=>ipcRenderer.invoke('listen-together:leave'),getState:()=>ipcRenderer.invoke('listen-together:state'),
 samplePlayback:value=>ipcRenderer.invoke('listen-together:sample',value),
 syncPlayback:state=>ipcRenderer.invoke('listen-together:sync',state),setReady:(revision,ready)=>ipcRenderer.invoke('listen-together:ready',revision,ready),
 sendReaction:(kind,seed)=>ipcRenderer.invoke('listen-together:reaction',kind,seed),
 getSyncAdvice:(position,ready)=>ipcRenderer.invoke('listen-together:advice',position,ready),
 onRoomEvent:callback=>{const listener=(_event:unknown,value:Parameters<typeof callback>[0])=>callback(value);ipcRenderer.on('listen-together:event',listener);return()=>ipcRenderer.removeListener('listen-together:event',listener);}
};
contextBridge.exposeInMainWorld('listenTogether',listenTogether);

import type { ProjectLinksApi, LyricCardAssetsApi } from '../shared/sharing';
import type { PlaylistImportApi } from '../shared/playlist-import';
import type { CatalogUpdatesApi } from '../shared/catalog-updates';
import type { CommunityFanartApi } from '../shared/community-fanart';
import type { SceneRecorderApi } from '../shared/scene-recorder';
const playlistImport: PlaylistImportApi = {
  supportedPlatforms: () => ipcRenderer.invoke('playlist-import:platforms'),
  parse: input => ipcRenderer.invoke('playlist-import:parse', input),
  openExternal: url => ipcRenderer.invoke('playlist-import:open-external', url),
};
contextBridge.exposeInMainWorld('playlistImport', playlistImport);
const catalogUpdates: CatalogUpdatesApi = {
  sync: () => ipcRenderer.invoke('catalog:remote-updates'),
};
contextBridge.exposeInMainWorld('catalogUpdates', catalogUpdates);
const themeHub:import('../shared/theme-pack').ThemeHubApi = {
  list: () => ipcRenderer.invoke('theme-hub:list'),
  exportPack: pack => ipcRenderer.invoke('theme-hub:export', pack),
  exportTimingPack: pack => ipcRenderer.invoke('theme-hub:export-timing',pack),
};
contextBridge.exposeInMainWorld('themeHub',themeHub);
const communityFanart: CommunityFanartApi = {
  list: () => ipcRenderer.invoke('fanart:community-list'),
  openSubmit: () => ipcRenderer.invoke('fanart:open-submit'),
  openSource: url => ipcRenderer.invoke('fanart:open-source', url),
};
contextBridge.exposeInMainWorld('communityFanart', communityFanart);
const sceneRecorder: SceneRecorderApi = {
  windowSourceId: () => ipcRenderer.invoke('recorder:window-source'),
  getSaveDir: () => ipcRenderer.invoke('recorder:get-dir'),
  chooseSaveDir: () => ipcRenderer.invoke('recorder:choose-dir'),
  openSaveDir: () => ipcRenderer.invoke('recorder:open-dir'),
  saveVideo: (bytes, suggestedName) => ipcRenderer.invoke('recorder:save-video', bytes, suggestedName),
};
contextBridge.exposeInMainWorld('sceneRecorder', sceneRecorder);
const projectLinks: ProjectLinksApi = {
  list: () => ipcRenderer.invoke('project-links:list'),
  open: key => ipcRenderer.invoke('project-links:open', key),
  openDiagnosticIssue: () => ipcRenderer.invoke('project-links:open-diagnostic-issue'),
};
const lyricCardAssets: LyricCardAssetsApi = {
  readCover: source => ipcRenderer.invoke('lyric-card:read-cover', source),
  savePng: (bytes, name) => ipcRenderer.invoke('lyric-card:save-png', bytes, name),
};
contextBridge.exposeInMainWorld('projectLinks', projectLinks);
contextBridge.exposeInMainWorld('lyricCardAssets', lyricCardAssets);
contextBridge.exposeInMainWorld('localKana', {
  ready: () => ipcRenderer.invoke('local-kana:ready'),
  install: () => ipcRenderer.invoke('local-kana:install'),
  annotate: (lines: string[]) => ipcRenderer.invoke('local-kana:annotate', lines),
});

contextBridge.exposeInMainWorld('onlineLyricDictionary', {
  lookUp: (term:string) => ipcRenderer.invoke('lyric-word:online',term),
  openSource: (revision:number) => ipcRenderer.invoke('lyric-word:source',revision),
});
