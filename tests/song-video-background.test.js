import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, readdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import bridge from '../src/main/video-tool/song-video-background.cjs';
const token=url=>new URL(url).pathname.slice(1);
test('bind a video only to the selected song, persist references and read the original without writes',async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'yoru-background-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const source=path.join(dir,'video.mp4'),root=path.join(dir,'profile');
 await mkdir(root);
 await writeFile(source,'0123456789');
 await writeFile(path.join(root,'mv-studio-assets.json'),'prior draft metadata stays');
 const store=bridge.createSongVideoBackgrounds(root);
 const bg=await store.assign('track-a',source);
 assert.match(bg.url,/^local-media:\/\/song-video-background\/[a-f0-9-]+$/);
 assert.equal(bg.name,'video.mp4');
 assert.equal(JSON.stringify(bg).includes(dir),false);
 assert.equal(await store.get('track-b'),null);
 const fresh=bridge.createSongVideoBackgrounds(root);
 assert.deepEqual(await fresh.get('track-a'),bg);
 const data=await fresh.response(token(bg.url),new Request('https://local.invalid/',{headers:{range:'bytes=3-5'}}));
 assert.equal(data.status,206);assert.equal(await data.text(),'345');
 assert.equal(await readFile(source,'utf8'),'0123456789');
 assert.equal(await readFile(path.join(root,'mv-studio-assets.json'),'utf8'),'prior draft metadata stays');
 assert.deepEqual((await readdir(root)).sort(),['mv-studio-assets.json','song-video-backgrounds.json']);
 await rename(source,path.join(dir,'moved.mp4'));await writeFile(source,'other');
 assert.equal((await fresh.get('track-a')).missing,true);
 assert.equal((await fresh.response(token(bg.url),new Request('https://local.invalid/'))).status,404);
 await fresh.clear('track-a');
 assert.equal(await fresh.get('track-a'),null);
 assert.equal(await readFile(path.join(dir,'moved.mp4'),'utf8'),'0123456789');
});
test('only the explicitly chosen PNG/JPEG is bound to a single song as a passive image',async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'yoru-photo-background-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const source=path.join(dir,'photo.png'),root=path.join(dir,'profile');
 const contents=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
 await writeFile(source,contents);
 const store=bridge.createSongVideoBackgrounds(root);
 const added=await store.assign('photo-track',source);
 assert.equal(added.kind,'image');
 assert.equal(added.name,'photo.png');
 assert.equal(await store.get('different-track'),null);
 const response=await store.response(token(added.url),new Request('https://local.invalid/'));
 assert.equal(response.headers.get('content-type'),'image/png');
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),contents);
 assert.deepEqual(await bridge.createSongVideoBackgrounds(root).get('photo-track'),added);
 const fake=path.join(dir,'fake.jpg');
 await writeFile(fake,'not an image');
 await assert.rejects(store.assign('photo-track',fake),/图片格式/);
 assert.deepEqual(await store.get('photo-track'),added);
 await store.clear('photo-track');
 assert.deepEqual(await readFile(source),contents);
});
test('IPC authorizes the native chooser only in the app frame; cancel does not replace a binding',async()=>{
 const methods=new Map(), mainFrame={url:'file:///desk/index.html'}, sender={mainFrame};
 let dialogs=0, writes=0;
 bridge.registerSongVideoBackgroundIpc({ipcMain:{handle:(id,fn)=>methods.set(id,fn)},entryUrl:mainFrame.url,
 BrowserWindow:{fromWebContents:()=>({isDestroyed:()=>false})},
 dialog:{showOpenDialog:async()=>{dialogs++;return {canceled:true,filePaths:['never open']};}},
 backgrounds:{assign:async()=>{writes++;}}});
 const pick=methods.get('song-video-background:pick');
 await assert.rejects(pick({sender,senderFrame:{...mainFrame}},'track-a'));
 assert.equal(await pick({sender,senderFrame:mainFrame},'track-a'),null);
 assert.deepEqual([dialogs,writes],[1,0]);
});
