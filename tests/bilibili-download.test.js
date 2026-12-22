import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const require=createRequire(import.meta.url);
const {registerBilibiliDownload,downloadSource,downloadArguments,exactMetadata,runChild,runDownload,trustedFileName,childEnvironment}=require('../src/main/online/bilibili-download.cjs');
const key='bilibili:BV1iy411i7ab:2';
const store={get:k=>k===key?{remoteId:'BV1iy411i7ab',part:2,platform:'bilibili',url:'https://not-allowed.invalid/'}:null};
const target=downloadSource(key,store);
const exact={id:target.id,extractor_key:'BiliBili',webpage_url:target.url};
const verifyFixture=async file=>file; // mock subprocess fixtures only
test('downloads only trusted stored Bilibili BV and explicit P; ignores stored destination URL',()=>{
 assert.equal(target.url,'https://www.bilibili.com/video/BV1iy411i7ab/?p=2');
 for (const k of ['bilibili:BV1iy411i7ab:01','bilibili:BV1iy411i7ab:0','bilibili:BV1iy411i7ab:10001','https://www.bilibili.com/list/foo','bilibili:BV1iy411i7ab:1']) assert.throws(()=>downloadSource(k,store));
 assert.throws(()=>downloadSource(key,{get:()=>({platform:'qq',remoteId:'BV1iy411i7ab',part:2})}));
 assert.equal(trustedFileName('yt-dlp.exe'),true);
 assert.equal(trustedFileName('yt-dlp.cmd'),false);
});
test('fixed args disable cookie, config, plugin and playlist, use separate metadata probe and local directory',()=>{
 const args=downloadArguments(target), dl=downloadArguments(target,path.join(tmpdir(),'safe folder'));
 for (const f of ['--ignore-config','--no-plugin-dirs','--no-cookies','--no-cookies-from-browser','--no-playlist','--use-extractors','--no-overwrites']) {
  assert.ok(args.includes(f));assert.ok(dl.includes(f));
 }
 assert.deepEqual(args.slice(-2),['--',target.url]);
 assert.deepEqual(dl.slice(-2),['--',target.url]);
 assert.ok(args.includes('--skip-download') && args.includes('--dump-single-json'));
 assert.equal(dl.includes('--skip-download'),false);
 assert.equal(dl[dl.indexOf('--output')+1],'video.%(ext)s');
 assert.equal(dl[dl.indexOf('--use-extractors')+1],'bilibili');
 assert.equal(dl[dl.indexOf('--playlist-items')+1],'1');
 assert.ok(!dl.includes('--max-downloads'));
 assert.equal(dl[dl.indexOf('--break-match-filters')+1],'id='+target.id+' & !has_drm');
});
test('child environment preserves system paths and proxy only, dropping credentials and injection variables',()=>{
 const env = childEnvironment({Path:'system-path',HOME:'user-home',HTTPS_PROXY:'network-proxy',PYTHONPATH:'unsafe',NODE_OPTIONS:'unsafe',OPENAI_API_KEY:'secret',GITHUB_TOKEN:'token',YTDLP_NO_PLUGINS:'0'});
 assert.deepEqual(env,{Path:'system-path',HOME:'user-home',HTTPS_PROXY:'network-proxy',YTDLP_NO_PLUGINS:'1'});
});
test('preflight exact part, rejects restricted, interactive or redirected result',()=>{
 assert.equal(exactMetadata(exact,target),true);
 for (const bad of [
  {...exact,id:target.bv+'_p1'}, {...exact,_type:'playlist',entries:[exact]},
  {...exact,availability:'subscriber_only'}, {...exact,has_drm:true},
  {...exact,extractor_key:'BilibiliBangumi'}, {...exact,webpage_url:'https://redirect.invalid/?p=2'},
  {...exact,webpage_url:target.url+'&p=1'},
 ]) assert.equal(exactMetadata(bad,target),false);
});
test('spawn uses no shell; abort kills only the active download child and never emits raw stderr',async()=>{
 const controller=new AbortController(), child=new EventEmitter();
 child.stdout=new PassThrough(); child.stderr=new PassThrough();
 let kills=0;
 child.kill=()=>{kills++;queueMicrotask(()=>child.emit('close',null));};
 const p=runChild('yt-dlp.exe',['--',target.url],{signal:controller.signal,spawnImpl:(binary,argv,opts)=>{
  assert.equal(binary,'yt-dlp.exe');assert.deepEqual(argv,['--',target.url]);assert.equal(opts.shell,false);
  assert.equal(opts.env.YTDLP_NO_PLUGINS,'1');return child;
 }});
 controller.abort();
 await assert.rejects(p,/取消/);
 assert.equal(kills,1);
});
test('mismatched metadata stops before media; approved copy publishes once and never overwrites',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'yoru-bili-test-'));
 try {
  const makeJob=()=>({target,directory,executable:'yt-dlp.exe',controller:new AbortController()});
  let calls=0;
  const denied=[];
  await runDownload(makeJob(),(s,d)=>denied.push([s,d]),{verifyYtDlp:verifyFixture,run:async()=>{calls++;return JSON.stringify({...exact,id:target.bv+'_p1'});}});
  assert.equal(calls,1);assert.equal(denied.at(-1)[0],'error');assert.deepEqual(await readdir(directory),[]);
  const run=async(exe,args,opts)=>{
   if(opts.capture) return JSON.stringify(exact);
   opts.onLine('yoru: 38.8%');await writeFile(path.join(opts.cwd,'video.mp4'),'synthetic-test-file');
  };
  const statuses=[];
  await runDownload(makeJob(),(s,d)=>statuses.push([s,d]),{verifyYtDlp:verifyFixture,run});
  assert.deepEqual(statuses.map(x=>x[0]),['checking','downloading','downloading','complete']);
  assert.equal(statuses.at(-1)[1].fileName,'BV1iy411i7ab-P2.mp4');
  const file=path.join(directory,statuses.at(-1)[1].fileName);
  await writeFile(file,'original');
  await runDownload(makeJob(),(s,d)=>statuses.push([s,d]),{verifyYtDlp:verifyFixture,run});
  assert.match(statuses.at(-1)[1].message,/未覆盖/);
  assert.equal(await readFile(file,'utf8'),'original');
  assert.deepEqual(await readdir(directory),['BV1iy411i7ab-P2.mp4']);
 } finally { await rm(directory,{recursive:true,force:true}); }
});
test('IPC refuses the wrong frame and missing authorization before opening any picker',async()=>{
 const handlers={};
 registerBilibiliDownload('file:///player/index.html',store,{electron:{
  ipcMain:{handle:(k,f)=>{handlers[k]=f;}},
  dialog:{showOpenDialog:()=>{throw Error('picker should not be called');}},
 }});
 const frame={url:'file:///player/index.html'},sender={mainFrame:frame};
 const start=handlers['sources:bilibili-download-start'];
 await assert.rejects(start({sender,senderFrame:{url:frame.url}},key,true),/不允许/);
 await assert.rejects(start({sender,senderFrame:frame},key,false),/确认/);
 assert.equal(handlers['sources:bilibili-download-cancel']({sender,senderFrame:frame},'unknown'),false);
});

test('IPC owner starts and cancels an authorized job, without giving another window control',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'yoru-bili-ipc-'));
 try {
  const executable=path.join(directory,'yt-dlp.exe');
  await writeFile(executable,'mock');
  const handlers={},first=new EventEmitter(),second=new EventEmitter();
  const makeSender=sender=>{
   sender.mainFrame={url:'file:///player/index.html'};
   sender.isDestroyed=()=>false;
   return {sender,senderFrame:sender.mainFrame};
  };
  const owner=makeSender(first),other=makeSender(second);
  let pick=0,resolveChecking,resolveCancelled;
  const checking=new Promise(resolve=>{resolveChecking=resolve;});
  const cancelled=new Promise(resolve=>{resolveCancelled=resolve;});
  first.send=(channel,event)=>{
   assert.equal(channel,'sources:bilibili-download-progress');
   if(event.status==='checking')resolveChecking(event);
   if(event.status==='cancelled')resolveCancelled(event);
  };
  registerBilibiliDownload(first.mainFrame.url,store,{
   electron:{ipcMain:{handle:(k,f)=>{handlers[k]=f;}},dialog:{showOpenDialog:async()=>({canceled:false,filePaths:[pick++===0?executable:directory]})}},
   verifyYtDlp:verifyFixture,
   run:(_exe,_args,{signal})=>new Promise((_,reject)=>{
    if(signal.aborted)reject(Error('cancelled'));
    else signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true});
   }),
  });
  const start=handlers['sources:bilibili-download-start'],cancel=handlers['sources:bilibili-download-cancel'];
  const started=await start(owner,key,true);
  const seen=await checking;
  assert.equal(seen.jobId,started.jobId);
  assert.equal(cancel(other,started.jobId),false);
  assert.equal(cancel(owner,started.jobId),true);
  assert.equal((await cancelled).key,key);
  assert.deepEqual(await readdir(directory),['yt-dlp.exe']);
 } finally { await rm(directory,{recursive:true,force:true}); }
});

test('tool selection is reused during this session and is requested again after it disappears',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'yoru-bili-tool-'));
 try {
  const executable=path.join(directory,'yt-dlp.exe');
  await writeFile(executable,'mock');
  const handlers={},sender=new EventEmitter(),titles=[];
  sender.mainFrame={url:'file:///player/index.html'};
  sender.isDestroyed=()=>false;
  sender.send=(_channel,event)=>sender.emit(event.status,event);
  let runCount=0, pickCount=0;
  registerBilibiliDownload(sender.mainFrame.url,store,{
   electron:{ipcMain:{handle:(k,f)=>{handlers[k]=f;}},dialog:{showOpenDialog:async(opts)=>{
    titles.push(opts.title);
    const file=opts.properties.includes('openFile')?executable:directory;
    if(opts.properties.includes('openFile') && ++pickCount===2)return {canceled:true,filePaths:[]};
    return {canceled:false,filePaths:[file]};
   }}},
   verifyYtDlp:verifyFixture,
   run:async()=>{runCount++;return JSON.stringify({...exact,id:'not-same-part'});},
  });
  const start=handlers['sources:bilibili-download-start'],event={sender,senderFrame:sender.mainFrame};
  async function tryJob(){
   const done=new Promise(resolve=>sender.once('error',resolve));
   assert.ok(await start(event,key,true));await done;
   await new Promise(resolve=>setImmediate(resolve));
  }
  await tryJob();await tryJob();
  assert.equal(runCount,2);assert.equal(pickCount,1);
  await rm(executable);
  assert.equal(await start(event,key,true),null);
  assert.equal(pickCount,2);
  assert.deepEqual(titles,['选择已安装的 yt-dlp','选择视频保存目录','选择视频保存目录','选择已安装的 yt-dlp']);
 } finally { await rm(directory,{recursive:true,force:true}); }
});

test('HTTP 412 is reported accurately without leaking raw tool stderr',async()=>{
 const child=new EventEmitter();child.stdout=new PassThrough();child.stderr=new PassThrough();
 const result=runChild('yt-dlp.exe',[],{capture:true,spawnImpl:()=>child});
 child.stderr.write('ERROR: HTTP Error 4');child.stderr.write('12: private diagnostic URL');
 child.emit('close',1);
 await assert.rejects(result,e=>/HTTP 412/.test(e.message)&&!e.message.includes('private'));
});

test('auto-installs yt-dlp into managed folder with domestic mirror priority when dataRoot is configured',async()=>{
 const {ytDlpDownloadSources,installYtDlp,findInstalledYtDlp,managedYtDlpPath}=require('../src/main/online/yt-dlp-installer.cjs');
 const sources=ytDlpDownloadSources('win32','x64');
 assert.ok(sources[0].url.startsWith('https://gh-proxy.com/'));
 assert.ok(sources.at(-1).url.startsWith('https://github.com/yt-dlp/yt-dlp/'));
 const dataRoot=await mkdtemp(path.join(tmpdir(),'yoru-ytdlp-root-'));
 const saveDir=await mkdtemp(path.join(tmpdir(),'yoru-ytdlp-save-'));
 try {
  const seenUrls=[],progress=[];
  const payload=Buffer.concat([Buffer.from('MZ'),Buffer.alloc(1024)]);
  const installed=await installYtDlp({
   dataRoot,
   platform:'win32',
   arch:'x64',
   minBytes:512,
   expectedHash:createHash('sha256').update(payload).digest('hex'),
   sources:[{label:'国内镜像',url:'https://mirror.example/yt-dlp.exe'},{label:'GitHub',url:'https://github.example/yt-dlp.exe'}],
   fetchImpl:async(u)=>{
    seenUrls.push(u);
    if(u.includes('mirror.example'))throw Error('connection reset');
    return new Response(payload,{headers:{'content-length':String(payload.length)}});
   },
   onProgress:p=>progress.push(p),
  });
  assert.equal(installed,managedYtDlpPath(dataRoot,'win32','x64'));
  assert.deepEqual(seenUrls,['https://mirror.example/yt-dlp.exe','https://github.example/yt-dlp.exe']);
  assert.equal(progress.at(-1).percent,100);
  assert.equal(await findInstalledYtDlp({dataRoot,env:{},platform:'win32',arch:'x64'}),null); // fixture is not an official binary
  // 验证主进程在配置 dataRoot 时不弹出“选择已安装的 yt-dlp”窗口
  const handlers={},sender=new EventEmitter(),titles=[];
  sender.mainFrame={url:'file:///player/index.html'};
  sender.isDestroyed=()=>false;
  const statuses=[];
  sender.send=(_channel,event)=>{statuses.push(event.status);sender.emit(event.status,event);};
  registerBilibiliDownload(sender.mainFrame.url,store,{
   dataRoot,
   findInstalledYtDlp:async()=>null,
   installYtDlp:async({onProgress})=>{onProgress({percent:50,label:'国内镜像'});return installed;},
   electron:{ipcMain:{handle:(k,f)=>{handlers[k]=f;}},dialog:{showOpenDialog:async(opts)=>{titles.push(opts.title);return {canceled:false,filePaths:[saveDir]};}}},
   verifyYtDlp:verifyFixture,
   run:async(_exe,_args,opts)=>opts.capture?JSON.stringify({...exact,id:'not-same-part'}):'',
  });
  const done=new Promise(resolve=>sender.once('error',resolve));
  assert.ok(await handlers['sources:bilibili-download-start']({sender,senderFrame:sender.mainFrame},key,true));
  await done;
  assert.deepEqual(titles,['选择视频保存目录']);
  assert.ok(statuses.includes('installing'));
 } finally {
  await rm(dataRoot,{recursive:true,force:true});
  await rm(saveDir,{recursive:true,force:true});
 }
});

test('uses defaultDownloadDir without any OS picker and invokes onDownloaded to auto-import into MV library',async()=>{
 const dataRoot=await mkdtemp(path.join(tmpdir(),'yoru-ytdlp-auto-root-'));
 const defaultDir=await mkdtemp(path.join(tmpdir(),'yoru-ytdlp-auto-dir-'));
 try {
  const executable=path.join(dataRoot,'yt-dlp.exe');
  await writeFile(executable,'mock');
  const handlers={},sender=new EventEmitter(),importedFiles=[];
  sender.mainFrame={url:'file:///player/index.html'};
  sender.isDestroyed=()=>false;
  const events=[];
  sender.send=(_channel,event)=>{events.push(event);sender.emit(event.status,event);};
  registerBilibiliDownload(sender.mainFrame.url,store,{
   dataRoot,
   defaultDownloadDir:defaultDir,
   findInstalledYtDlp:async()=>executable,
   onDownloaded:async(filePath)=>{importedFiles.push(filePath);},
   electron:{
    ipcMain:{handle:(k,f)=>{handlers[k]=f;}},
    dialog:{showOpenDialog:()=>{throw Error('should not open any dialog');}},
   },
   verifyYtDlp:verifyFixture,
   run:async(_exe,_args,opts)=>{
    if(opts.capture)return JSON.stringify(exact);
    await writeFile(path.join(opts.cwd,'video.mp4'),'synthetic-video');
   },
  });
  const done=new Promise(resolve=>sender.once('complete',resolve));
  assert.ok(await handlers['sources:bilibili-download-start']({sender,senderFrame:sender.mainFrame},key,true));
  const finalEvent=await done;
  assert.equal(finalEvent.imported,true);
  assert.equal(finalEvent.fileName,'BV1iy411i7ab-P2.mp4');
  // The downloader resolves the destination: Windows short names and macOS /var aliases are equivalent.
  assert.deepEqual(importedFiles,[path.join(await realpath(defaultDir),'BV1iy411i7ab-P2.mp4')]);
  assert.equal(await readFile(importedFiles[0],'utf8'),'synthetic-video');
 } finally {
  await rm(dataRoot,{recursive:true,force:true});
  await rm(defaultDir,{recursive:true,force:true});
 }
});


test('trusted release and asset-specific SHA256 are pinned, checksum rows must be unique and exact',()=>{
 const {RELEASE,OFFICIAL_CHECKSUM_URL,PINNED_HASHES,parseOfficialChecksum,assetNameForPlatform,ytDlpDownloadSources}=require('../src/main/online/yt-dlp-installer.cjs');
 assert.equal(RELEASE,'2026.12.12');
 assert.equal(OFFICIAL_CHECKSUM_URL,'https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/SHA2-256SUMS');
 for(const [platform,arch] of [['win32','x64'],['win32','ia32'],['win32','arm64'],['darwin','arm64'],['darwin','x64'],['linux','x64'],['linux','arm64']]){
  const file=assetNameForPlatform(platform,arch), hash=PINNED_HASHES[file];
  assert.match(hash,/^[0-9a-f]{64}$/);
  assert.equal(parseOfficialChecksum(hash+'  '+file+'\r\n',file),hash);
  assert.throws(()=>parseOfficialChecksum(hash+'  '+file+'\n'+hash+'  '+file,file),/唯一/);
  assert.throws(()=>parseOfficialChecksum('bad  '+file,file),/格式/);
  assert.throws(()=>parseOfficialChecksum(hash+'  other-'+file,file),/唯一/);
  assert.ok(ytDlpDownloadSources(platform,arch).every(s=>s.url.includes('/releases/download/'+RELEASE+'/'+file)&&!s.url.includes('/latest/')));
 }
 assert.throws(()=>assetNameForPlatform('linux','arm'),/没有可校验/);
});

test('matching executable header is insufficient: tampered mirror falls back, all tampered files fail closed', async()=>{
 const {installYtDlp,managedYtDlpPath}=require('../src/main/online/yt-dlp-installer.cjs');
 const dataRoot=await mkdtemp(path.join(tmpdir(),'yoru-ytdlp-integrity-'));
 try{
  const good=Buffer.concat([Buffer.from('MZ'),Buffer.alloc(512,1)]);
  const bad=Buffer.concat([Buffer.from('MZ'),Buffer.alloc(512,2)]);
  const expectedHash=createHash('sha256').update(good).digest('hex'), seen=[];
  const options={dataRoot,platform:'win32',arch:'x64',minBytes:256,expectedHash,sources:[{label:'mirror',url:'https://mirror.example/binary'},{label:'GitHub',url:'https://github.example/binary'}]};
  const installed=await installYtDlp({...options,fetchImpl:async url=>{seen.push(url);return new Response(url.includes('mirror')?bad:good);}});
  assert.deepEqual(seen,options.sources.map(s=>s.url));
  assert.deepEqual(await readFile(installed),good);
  await assert.rejects(installYtDlp({...options,fetchImpl:async()=>new Response(bad)}),/SHA256 校验失败/);
  assert.deepEqual(await readFile(managedYtDlpPath(dataRoot,'win32','x64')),good);
  assert.deepEqual(await readdir(path.dirname(installed)),['yt-dlp.exe']);
  await assert.rejects(installYtDlp({...options,expectedHash:'',fetchImpl:()=>{throw Error('unexpected fetch')}}),/缺少可信 SHA256/);
 }finally{await rm(dataRoot,{recursive:true,force:true});}
});

test('cached managed or PATH executable with unverified content is never automatically trusted', async()=>{
 const {findInstalledYtDlp,managedYtDlpPath,verifyPinnedYtDlp}=require('../src/main/online/yt-dlp-installer.cjs');
 const dataRoot=await mkdtemp(path.join(tmpdir(),'yoru-ytdlp-bad-'));
 try{
  const candidate=managedYtDlpPath(dataRoot,'win32','x64');await (await import('node:fs/promises')).mkdir(path.dirname(candidate),{recursive:true});
  await writeFile(candidate,Buffer.concat([Buffer.from('MZ'),Buffer.alloc(1024)]));
  assert.equal(await findInstalledYtDlp({dataRoot,env:{PATH:path.dirname(candidate)},platform:'win32',arch:'x64'}),null);
  await assert.rejects(verifyPinnedYtDlp(candidate,{platform:'win32',arch:'x64'}),/SHA256 校验失败/);
 }finally{await rm(dataRoot,{recursive:true,force:true});}
});

test('verification failure blocks subprocess even with cached or newly installed path',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'yoru-ytdlp-rejected-'));
 try{
  const events=[];let ran=0;
  await runDownload({directory,target,executable:path.join(directory,'yt-dlp.exe'),controller:new AbortController()},(status,detail)=>events.push({status,...detail}),{verifyYtDlp:async()=>{throw Error('下载的 yt-dlp SHA256 校验失败，已拒绝执行。')},run:async()=>{ran++;}});
  assert.equal(ran,0);assert.equal(events.at(-1).status,'error');assert.match(events.at(-1).message,/SHA256 校验失败/);
  const midway=[];let verified=0;
  await runDownload({directory,target,executable:path.join(directory,'yt-dlp.exe'),controller:new AbortController()},(status,detail)=>midway.push({status,...detail}),{verifyYtDlp:async file=>{if(++verified===2)throw Error('下载的 yt-dlp SHA256 校验失败，已拒绝执行。');return file},run:async()=>{ran++;return JSON.stringify(exact);}});
  assert.equal(ran,1); assert.equal(midway.at(-1).status,'error');assert.match(midway.at(-1).message,/SHA256 校验失败/);
 }finally{await rm(directory,{recursive:true,force:true});}
});
