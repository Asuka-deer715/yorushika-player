import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import downloader from '../src/main/video-tool/ffmpeg-download-ipc.cjs';

function setup({decline=false,wait=false}={}) {
 const methods=new Map(), webContents={mainFrame:{url:'app://desktop/index.html'}};
 const mainWindow={webContents,isDestroyed:()=>false};
 const event={sender:webContents,senderFrame:webContents.mainFrame};
 let confirmations=0,downloads=0;
 downloader.registerFfmpegDownloadIpc({
  ipcMain:{handle:(id,handler)=>methods.set(id,handler)},app:{on:()=>{}},mainWindow,entryUrl:event.senderFrame.url,
  dataRoot:path.resolve('synthetic'),supported:true,activate:async()=>true,
  dialog:{showMessageBox:async()=>{confirmations++;return {response:decline?1:0};}},
  makeInstall:()=>async ({signal,onProgress,activate})=>{
   downloads++;onProgress({phase:'download',bytes:123,total:1234});
   if(wait) await new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
   await activate('synthetic');
  },
 });
 return {state:()=>methods.get('ffmpeg-download:state')(event),
  start:(ev=event)=>methods.get('ffmpeg-download:start')(ev),cancel:()=>methods.get('ffmpeg-download:cancel')(event),
  counts:()=>[confirmations,downloads],event};
}
test('a non-main window and declined confirmation cannot start downloading',async()=>{
 const no=setup({decline:true});
 const wrong={sender:{mainFrame:no.event.senderFrame},senderFrame:no.event.senderFrame};
 await assert.rejects(no.start(wrong));
 assert.equal((await no.start()).phase,'idle');
 assert.deepEqual(no.counts(),[1,0]);
});
test('one download at a time publishes progress, can cancel and can retry',async()=>{
 const d=setup({wait:true});
 const run=d.start();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(d.state().bytes,123);
 await d.start();
 assert.deepEqual(d.counts(),[1,1]);
 d.cancel();
 assert.equal((await run).phase,'cancelled');
 const next=d.start();
 await new Promise(resolve=>setImmediate(resolve));
 d.cancel();
 await next;
 assert.deepEqual(d.counts(),[2,2]);
});
