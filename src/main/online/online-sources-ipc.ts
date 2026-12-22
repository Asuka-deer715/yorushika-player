import { ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import { OnlineSourceStore } from './online-source-store';
import { PlatformLyrics } from './platform-lyrics';
import type { VideoCategory } from '../../shared/library';
import type { BilibiliClassification } from '../../shared/online-sources';
import type { CollectionStore } from '../collection/collection-store';
export { OnlineSourceStore };
export function registerOnlineSourcesIpc(store:OnlineSourceStore,collection:CollectionStore,entryUrl:string){
 const provider=new PlatformLyrics();
 const auth=(event:IpcMainInvokeEvent)=>{if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl)throw new Error('不允许的调用来源');};
 const text=(value:unknown,max:number)=>{if(typeof value!=='string'||value.length>max)throw new Error('无效的输入');return value;};
 const category=(value:unknown):VideoCategory=>{if(value!=='official'&&value!=='live'&&value!=='unclassified')throw Error('无效的视频分类');return value;};
 ipcMain.handle('sources:bilibili-library',e=>{auth(e);return store.bilibiliLibrary();});
 ipcMain.handle('sources:bilibili-classify',(e,entries:unknown)=>{auth(e);if(!Array.isArray(entries)||entries.length>1000)throw Error('无效的视频列表');
   const updates:BilibiliClassification[]=entries.map(raw=>{if(!raw||typeof raw!=='object')throw Error('无效的视频信息');return {key:text(raw.key,100),category:category(raw.category),match:raw.match};});
   return store.classifyBilibili(updates);
 });
 ipcMain.handle('sources:bilibili-set-category',(e,key,value)=>{auth(e);return store.setBilibiliCategory(text(key,100),category(value));});
 ipcMain.handle('sources:bilibili-copy-lyrics',(e,key,audioId)=>{auth(e);const video=text(key,100),audio=text(audioId,100);if(!store.hasBilibiliVideo(video)||!store.hasLocalAudio(audio))throw Error('请选择已关联的本地音频');return collection.saveLyricsBundle(video,collection.lyrics(audio).tracks);});
 ipcMain.handle('sources:list',e=>{auth(e);return store.list();});
 ipcMain.handle('sources:add',(e,input,title)=>{auth(e);return store.add(text(input,2048),text(title,200));});
 ipcMain.handle('sources:rename',(e,key,title)=>{auth(e);return store.rename(text(key,100),text(title,200));});
 ipcMain.handle('sources:remove',(e,key)=>{auth(e);return store.remove(text(key,100));});
 ipcMain.handle('sources:open',async(e,key)=>{auth(e);await shell.openExternal(store.get(text(key,100)).url);});
 ipcMain.handle('sources:lyrics',async(e,key,mediaId)=>{auth(e);const id=text(mediaId,100);const tracks=await provider.fetch(store.get(text(key,100)));return collection.saveLyricsBundle(id,tracks);});
}
