import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const cjs = createRequire(import.meta.url);
const { ffmpegCandidates, validFfmpegPath } = cjs('../dist/main/platform.js');
const { createFfmpegRuntime } = cjs('../dist/main/ffmpeg/optional-ffmpeg.js');
const { readAudioInfo } = cjs('../dist/main/library/audio-info.js');
const { configuredWindowsFfmpeg, copyWindowsFfmpeg } = cjs('../scripts/package-ffmpeg-windows.cjs');
const temporary = async t => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'yoru-optional-'));
  t.after(() => fs.rm(folder, { recursive:true, force:true }));
  return folder;
};
const filename = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
async function placeholder(folder, name=filename) {
  await fs.mkdir(folder, {recursive:true});
  const binary = path.join(folder, name);
  await fs.writeFile(binary, 'fake test bytes', {mode:0o700});
  return binary;
}

test('Windows candidates prefer explicit selections, do not execute a bare command, and guard network/device paths', () => {
  const env = {YORUSHIKA_FFMPEG:'C:\\Tool\\ffmpeg.exe', Path:';.;bin;C:bin;\\\\nas\\tools;"G:\\Media Tools";D:\\bin'};
  const options = {isPackaged:true, platform:'win32', resourcesPath:'C:\\App\\resources', env};
  assert.deepEqual(ffmpegCandidates(options, 'E:\\FFmpeg\\ffmpeg.exe'), [
    {path:'E:\\FFmpeg\\ffmpeg.exe', source:'selected'},
    {path:'C:\\Tool\\ffmpeg.exe', source:'environment'},
    {path:'C:\\App\\resources\\ffmpeg\\ffmpeg.exe', source:'bundled'},
    {path:'G:\\Media Tools\\ffmpeg.exe', source:'path'},
    {path:'D:\\bin\\ffmpeg.exe', source:'path'},
  ]);
  for (const bad of ['ffmpeg.exe','C:ffmpeg.exe','\\\\.\\drive\\ffmpeg.exe','\\\\nas\\ffmpeg.exe','D:\\app\\ffmpeg.exe:stream','D:\\aa\\ffprobe.exe','D:\\x\\ffmpeg.exe\n']) {
    assert.equal(validFfmpegPath(bad,'win32'),false,bad);
  }
});

test('Missing runtime recovers after user selects a valid file; failure/cancel do not replace it; reset restores automatic detection', async t => {
  const root = await temporary(t);
  const automatic = path.join(root,'resources','ffmpeg');
  const chosen = await placeholder(path.join(root,'local'));
  const broken = await placeholder(path.join(root,'broken'));
  const options = {
    dataRoot:root, isPackaged:true, resourcesPath:path.join(root,'resources'), env:{},
    probe:async bin => bin.includes('broken') ? null : 'test-version',
  };
  const runtime = createFfmpegRuntime(options);
  assert.deepEqual(await runtime.status(),{source:null,version:null,selected:false});
  assert.deepEqual(await runtime.useLocalBinary(chosen),{source:'selected',version:'test-version',selected:true});
  await assert.rejects(runtime.useLocalBinary(broken));
  await assert.rejects(runtime.useLocalBinary('ffmpeg'));
  assert.equal((await createFfmpegRuntime(options).lookup()).path,await fs.realpath(chosen));
  const legacy = await placeholder(automatic);
  await fs.unlink(chosen);
  assert.deepEqual(await runtime.status(),{source:'bundled',version:'test-version',selected:true});
  assert.deepEqual(await runtime.reset(),{source:'bundled',version:'test-version',selected:false});
  await fs.unlink(legacy);
  assert.equal(await runtime.lookup(),null);
  await placeholder(automatic);
  assert.equal((await runtime.lookup()).source,'bundled');
});

test('Without optional FFmpeg, audio inspection returns ordinary format and unknown details', async () => {
  assert.deepEqual(await readAudioInfo(null, 'sample.flac'), {
    path:'sample.flac',format:'FLAC',codec:null,sampleRate:null,bitDepth:null,channels:null,bitrate:null,
  });
});

test('Default Windows build omits ffmpeg dir even when configured on the host; explicit bundling preserves compatibility', async t => {
  const root = await temporary(t);
  const source = await placeholder(path.join(root,'source'),'ffmpeg.exe');
  await fs.writeFile(path.join(root,'source','NOTICE.txt'),'test marker');
  const env = {YORUSHIKA_FFMPEG:source};
  const destination = path.join(root,'output');
  assert.equal(configuredWindowsFfmpeg(env),null);
  assert.equal(copyWindowsFfmpeg(null,destination),false);
  await assert.rejects(fs.stat(path.join(destination,'resources','ffmpeg')), {code:'ENOENT'});
  const selected = configuredWindowsFfmpeg({...env,YORUSHIKA_BUNDLE_FFMPEG:'1'});
  assert.equal(copyWindowsFfmpeg(selected,destination),true);
  assert.equal(await fs.readFile(path.join(destination,'resources','ffmpeg','ffmpeg.exe'),'utf8'),'fake test bytes');
  assert.equal(await fs.readFile(path.join(destination,'resources','ffmpeg','NOTICE.txt'),'utf8'),'test marker');
  assert.throws(()=>configuredWindowsFfmpeg({YORUSHIKA_BUNDLE_FFMPEG:'1',YORUSHIKA_FFMPEG:'ffmpeg.exe'}));
});

test('Recorder preserves WebM without FFmpeg or when conversion fails; a successful conversion returns MP4', async t => {
  const root = await temporary(t);
  const temp = path.join(root,'tmp');await fs.mkdir(temp);
  const config = path.join(root,'recorder-settings.json');
  await fs.writeFile(config,JSON.stringify({saveDir:root}));
  const source = await fs.readFile(new URL('../src/main/window/scene-recorder-ipc.cjs',import.meta.url),'utf8');
  const handlers = {};
  let conversion = 'none';
  let calls = 0;
  const module = {exports:{}};
  const electron = {
    app:{getPath:k=>k==='temp'?temp:root},
    ipcMain:{handle:(channel,handler)=>{handlers[channel]=handler;}},
  };
  vm.runInNewContext(source,{
    module,Buffer,Uint8Array,
    require(name) {
      if(name==='electron')return electron;
      if(name==='node:child_process')return {execFile:(binary,args,options,done)=>{
        ++calls;
        assert.equal(binary,'local ffmpeg');
        assert.equal(options.windowsHide,true);
        if(conversion==='failure')return done(new Error('codec not available'));
        void fs.writeFile(args.at(-1),'made mp4').then(()=>done(null,''),done);
      }};
      return cjs(name);
    },
  });
  const entryUrl='file:///test/index.html';
  module.exports.registerSceneRecorderIpc(null,entryUrl,root,{lookup:async()=>conversion==='none'? null : {path:'local ffmpeg'}});
  const frame={url:entryUrl};
  const event={senderFrame:frame,sender:{mainFrame:frame}};
  const bytes=Buffer.from('recording remains');
  const result1=await handlers['recorder:save-video'](event,bytes,'missing-tool');
  assert.equal(result1.format,'webm');assert.equal(await fs.readFile(result1.filePath,'utf8'),'recording remains');
  assert.equal(calls,0);
  conversion='failure';
  const result2=await handlers['recorder:save-video'](event,bytes,'bad-codec');
  assert.equal(result2.format,'webm');assert.equal(await fs.readFile(result2.filePath,'utf8'),'recording remains');
  conversion='success';
  const result3=await handlers['recorder:save-video'](event,bytes,'supported');
  assert.equal(result3.format,'mp4');assert.equal(await fs.readFile(result3.filePath,'utf8'),'made mp4');
  assert.deepEqual(await fs.readdir(temp),[]);
});
