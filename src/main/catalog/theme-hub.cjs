'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {randomUUID, verify} = require('node:crypto');
const {readLimitedJson} = require('./read-limited-json.cjs');
const {validCatalog, validPack} = require('../../../dist/shared/theme-pack.js');
const {validTimingPack} = require('../../../dist/shared/lyric-timing-pack.js');

const INDEX = 'https://raw.githubusercontent.com/Asuka-deer715/yorushika-player/main/theme-catalog.json';
const INDEXES = [INDEX.replace('Asuka-deer715/', 'Yorushika-Player/'), INDEX];
const LIMIT = 256 * 1024;

// 发布方公钥只随程序分发。目录为签名后的完整调色板，不接受跳转、远程包或资源地址。
function trusted(raw, key) {
  if (!raw || Object.keys(raw).length!==2 || typeof raw.signature!=='string'
      || !/^[A-Za-z0-9+/]{86}==$/.test(raw.signature) || !validCatalog(raw.payload)
      || key.asymmetricKeyType!=='ed25519') throw Error('invalid catalog');
  const data=Buffer.from(JSON.stringify(raw.payload));
  if (!verify(null,data,key,Buffer.from(raw.signature,'base64'))) throw Error('untrusted');
  return raw.payload;
}

async function syncThemes(file, fetchFn, key) {
  if (!key) return {source:'disabled',catalog:null};
  let previous=null;
  try {
    const stat=await fs.lstat(file);
    if (stat.isFile() && stat.size<=LIMIT) previous=trusted(JSON.parse(await fs.readFile(file,'utf8')),key);
  } catch { /* 首次启动、损坏或公钥已更新：不信任磁盘内容。 */ }
  for (const index of INDEXES) {
    try {
      const response=await fetchFn(index,{
        headers:{Accept:'application/json'},redirect:'error',credentials:'omit',signal:AbortSignal.timeout(6000),
      });
      if (!response.ok || response.redirected || response.url!==index) throw Error('index');
      const raw=await readLimitedJson(response,LIMIT);
      const catalog=trusted(raw,key);
      if (previous && (catalog.revision<previous.revision ||
          (catalog.revision===previous.revision && JSON.stringify(previous)!==JSON.stringify(catalog)))) throw Error('revision');
      if (!previous || previous.revision!==catalog.revision) {
        const tmp=file+'.'+randomUUID()+'.tmp';
        try {
          await fs.writeFile(tmp,JSON.stringify(raw),{flag:'wx',mode:0o600});
          await fs.rename(tmp,file);
        } finally { await fs.unlink(tmp).catch(()=>{}); }
      }
      return {source:'network',catalog};
    } catch { /* try the other fixed, signed index URL */ }
  }
  return {source:previous?'cache':'offline',catalog:previous};
}

function registerThemeHub(root,entryUrl) {
  const {BrowserWindow,dialog,ipcMain,net}=require('electron');
  const {createPublicKey}=require('node:crypto');
  const auth=event=>{
    if (!event.senderFrame || event.senderFrame!==event.sender.mainFrame || event.senderFrame.url!==entryUrl) throw Error('source');
  };
  let key, pending;
  try { key=createPublicKey(require('node:fs').readFileSync(path.join(__dirname,'theme-hub-ed25519.pem'))); }
  catch { /* 未配置公钥：只显示随包配色和本地安装项，不发出网络请求。 */ }
  ipcMain.handle('theme-hub:list',event=>{
    auth(event);
    pending ??= syncThemes(path.join(root,'theme-hub-index.json'),(url,init)=>net.fetch(url,init),key)
      .finally(()=>{pending=null;});
    return pending;
  });
  const save=(channel,validate,defaultPath,name,encode)=>ipcMain.handle(channel,async(event,pack)=>{
    auth(event);
    if (!validate(pack)) throw Error('invalid package');
    const owner=BrowserWindow.fromWebContents(event.sender);
    if (!owner || owner.isDestroyed()) throw Error('window');
    const {canceled,filePath}=await dialog.showSaveDialog(owner,{
      defaultPath,filters:[{name,extensions:['json']}],
      properties:['showOverwriteConfirmation','createDirectory'],
    });
    if (canceled || !filePath) return false;
    auth(event);
    if (path.extname(filePath).toLowerCase()!=='.json' || path.basename(filePath).includes(':')) throw Error('extension');
    await fs.writeFile(filePath,encode(pack),{flag:'wx'});
    return true;
  });
  save('theme-hub:export',validPack,'palette.yoru-theme.json','Yorushika Palette',p=>JSON.stringify(p,null,2)+'\n');
  // Keep the exact compact encoding checked by validTimingPack, including at the 128 KiB limit.
  save('theme-hub:export-timing',validTimingPack,'lyrics.yoru-timing.json','Yorushika Lyric Timing',JSON.stringify);
}

module.exports={registerThemeHub,syncThemes};
