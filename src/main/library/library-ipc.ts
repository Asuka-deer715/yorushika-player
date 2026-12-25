import { nativeInterfaceText } from '../window/interface-language';
import { importBiliCache,findBiliCacheRoots } from './bili-cache';
import { app, BrowserWindow } from 'electron';
import { dialog, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { LibraryService, extensions } from './library-service';
import type { MediaKind } from '../../shared/library';
import {probeSubtitles,extractSubtitle} from '../subtitles/video-subtitles';
import {readAudioInfo} from './audio-info';
import { biliCacheCandidateRoots } from '../platform';
import { ffmpegNotAvailable, type FfmpegRuntime } from '../ffmpeg/optional-ffmpeg';

export function registerLibraryIpc(service: LibraryService, entryUrl: string, ffmpeg: FfmpegRuntime): void {
  function authorize(event: IpcMainInvokeEvent): void {
    if (event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) {
      throw new Error('不允许的调用来源');
    }
  }
  ipcMain.handle('library:video-category',(event,id:unknown,category:unknown)=>{authorize(event);if(typeof id!=='string'||!['official','live','unclassified'].includes(category as string))throw new Error('无效的视频分类');return service.setVideoCategory(id,category as import('../../shared/library').VideoCategory);});
  ipcMain.handle('library:video-self-made',(event,id:unknown,selfMade:unknown)=>{authorize(event);if(typeof id!=='string'||typeof selfMade!=='boolean')throw new Error('无效的视频来源标识');return service.setVideoSelfMade(id,selfMade);});
  ipcMain.handle('library:rename',(event,id:unknown,name:unknown)=>{authorize(event);if(typeof id!=='string'||typeof name!=='string'||!name.trim()||name.trim().length>200)throw new Error('名称需要为 1–200 个字符');return service.rename(id,name.trim());});
  ipcMain.handle('library:remove-video',(event,id:unknown)=>{authorize(event);if(typeof id!=='string')throw new Error('无效的视频编号');return service.removeVideo(id);});
  ipcMain.handle('library:remove-media',(event,id:unknown)=>{authorize(event);if(typeof id!=='string')throw new Error('无效的媒体编号');return service.removeMedia(id);});
  ipcMain.handle('library:audio-info',async (event,id:unknown)=>{authorize(event);if(typeof id!=='string')throw new Error('无效的媒体编号');const file=service.mediaPath(id);return readAudioInfo((await ffmpeg.lookup())?.path ?? null,file);});
  ipcMain.handle('library:subtitle-tracks',async (event,id:unknown)=>{authorize(event);if(typeof id!=='string')throw new Error('无效的视频编号');const file=service.videoPath(id);const binary=(await ffmpeg.lookup())?.path;return binary?probeSubtitles(binary,file):[];});
  ipcMain.handle('library:subtitle-text',async (event,id:unknown,index:unknown)=>{authorize(event);if(typeof id!=='string'||!Number.isSafeInteger(index)||(index as number)<0)throw new Error('无效的字幕轨道');const file=service.videoPath(id);const binary=(await ffmpeg.lookup())?.path;if(!binary)throw new Error(ffmpegNotAvailable);return extractSubtitle(binary,file,index as number);});
  let pendingCatalogScan:ReturnType<LibraryService['rescanCatalogTags']>|undefined;
  ipcMain.handle('library:rescan-catalog-tags',event=>{
    authorize(event);
    return pendingCatalogScan??=(service.rescanCatalogTags().finally(()=>{pendingCatalogScan=undefined;}));
  });
  ipcMain.handle('library:list', event => { authorize(event); return service.list(); });
  const validPrefix=(prefix:unknown)=>{if(typeof prefix!=='string'||prefix.length>80||/[\r\n]/.test(prefix))throw new Error('无效的歌曲前缀');return prefix.trim();};
  const folders = service.createFolderSync(update => {
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed() && win.webContents.getURL() === entryUrl)
        win.webContents.send('library:folder-update', update);
    }
  });
  app.once('will-quit', () => folders.close());
  ipcMain.handle('library:watched-folders', event => { authorize(event); return folders.list(); });
  ipcMain.handle('library:watch-audio-folder', async (event, prefix: unknown) => {
    authorize(event);
    const namePrefix = validPrefix(prefix);
    // Only the native picker can grant a new root. Other IPC calls accept saved IDs, not paths.
    const picked = await dialog.showOpenDialog({
      title: nativeInterfaceText('选择要自动更新的音乐文件夹', '選擇要自動更新的音樂資料夾'),
      properties: ['openDirectory'],
    });
    if (picked.canceled || !picked.filePaths.length) return false;
    await folders.add(picked.filePaths[0], namePrefix);
    return true;
  });
  ipcMain.handle('library:check-audio-folder', (event, id: unknown) => {
    authorize(event); return folders.refresh(id);
  });
  ipcMain.handle('library:unwatch-audio-folder', (event, id: unknown) => {
    authorize(event); folders.stop(id);
  });
  ipcMain.handle('library:import-audio-folder',async (event,prefix:unknown)=>{
    authorize(event);
    const namePrefix=validPrefix(prefix);
    const selection=await dialog.showOpenDialog({title:nativeInterfaceText('选择音乐文件夹', '選擇音樂資料夾'),properties:['openDirectory']});
    return selection.canceled?null:service.importAudioFolder(selection.filePaths[0],namePrefix);
  });
  ipcMain.handle('library:import', async (event, kind: MediaKind,prefix:unknown) => {
    authorize(event);
    if (kind !== 'audio' && kind !== 'mv') throw new Error('无效的媒体类型');
    if(kind==='mv'){
      const choice=await dialog.showMessageBox({type:'question',title:nativeInterfaceText('导入视频', '匯入影片'),message:nativeInterfaceText('选择要导入的视频', '選擇要匯入的影片'),detail:nativeInterfaceText('普通视频可直接导入。B 站下载缓存中的音视频需要先合并，并保存为新文件。', '普通影片可直接匯入。B 站下載快取中的音影片需要先合併，並儲存為新檔案。'),buttons:[nativeInterfaceText('选择视频文件', '選擇影片檔案'),nativeInterfaceText('选择 B 站缓存目录', '選擇 B 站快取目錄'),'取消'],defaultId:0,cancelId:2,noLink:true});
      if(choice.response===2)return {items:await service.list(),failures:[]};
      if(choice.response===1){
        const binary=(await ffmpeg.lookup())?.path;
        if(!binary)throw new Error(ffmpegNotAvailable);
        const roots=await findBiliCacheRoots(biliCacheCandidateRoots(app));
        let sourcePath='';
        if(roots.length){const pick=await dialog.showMessageBox({type:'question',title:nativeInterfaceText('找到可能的 B 站缓存目录', '找到可能的 B 站快取目錄'),message:nativeInterfaceText('请选择要导入的缓存目录', '請選擇要匯入的快取目錄'),detail:roots.join('\n'),buttons:[...roots,nativeInterfaceText('手动选择', '手動選擇'),'取消'],cancelId:roots.length+1,noLink:true});if(pick.response===roots.length+1)return {items:await service.list(),failures:[]};if(pick.response<roots.length)sourcePath=roots[pick.response];}
        if(!sourcePath){const source=await dialog.showOpenDialog({title:nativeInterfaceText('选择 B 站下载目录', '選擇 B 站下載目錄'),properties:['openDirectory']});if(source.canceled)return {items:await service.list(),failures:[]};sourcePath=source.filePaths[0];}
        const target=await dialog.showOpenDialog({title:nativeInterfaceText('选择保存合并后视频的文件夹', '選擇儲存合併後影片的資料夾'),properties:['openDirectory','createDirectory']});
        if(target.canceled)return {items:await service.list(),failures:[]};
        const result=await importBiliCache(sourcePath,target.filePaths[0],binary);
        const imported=await service.importFiles(result.done,'mv');
        return {items:imported.items,cache:{found:result.found,converted:result.done.length-imported.failures.length},failures:[...result.failures,...imported.failures,...(!result.found?[{name:nativeInterfaceText('B 站缓存', 'B 站快取'),message:nativeInterfaceText('未找到成对的音视频缓存', '未找到成對的音影片快取')}]:[])]};
      }
    }
    const selection = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'],
      filters: [{ name: kind === 'audio' ? nativeInterfaceText('音频', '音訊') : nativeInterfaceText('视频', '影片'), extensions: extensions[kind] }] });
    return service.importFiles(selection.filePaths, kind,kind==='audio'?validPrefix(prefix):'');
  });
  ipcMain.handle('library:relink', async (event, id: string) => {
    authorize(event);
    if (typeof id !== 'string') throw new Error('无效的媒体编号');
    const selection = await dialog.showOpenDialog({ properties: ['openFile'] });
    return selection.canceled ? service.list() : service.relink(id, selection.filePaths[0]);
  });
}
