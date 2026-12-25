import { dialog, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { open, writeFile } from 'node:fs/promises';
import type { BackupSettings } from '../../shared/collection-backup';
import { check, maxBackupBytes } from './backup-format';
import type { BackupStore } from './backup-store';

const filters=[{name:'Yorushika Player',extensions:['json']}];
async function readBackup(path:string){
  const file=await open(path,'r');
  try{
    const info=await file.stat();
    check(info.isFile()&&info.size>0&&info.size<=maxBackupBytes);
    const buffer=Buffer.alloc(info.size+1);
    let read=0;
    while(read<buffer.length){
      const {bytesRead}=await file.read(buffer,read,buffer.length-read,read);
      if(!bytesRead)break;
      read+=bytesRead;
    }
    check(read===info.size);
    return new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,read));
  }finally{await file.close();}
}

/** Restore sources and destination folders are picked natively, never supplied by the page. */
export function registerBackupIpc(store:BackupStore,auth:(event:IpcMainInvokeEvent)=>void){
  let busy=false;
  function handle<T extends unknown[]>(channel:string,work:(...args:T)=>unknown){
    ipcMain.handle('collection-backup:'+channel,async(event,...args:T)=>{
      auth(event);
      check(!busy);
      busy=true;
      try{return await work(...args);}
      catch{throw Error('Cannot process the selected collection backup');}
      finally{busy=false;}
    });
  }
  handle('save',async(settings:BackupSettings)=>{
    const raw=store.export(settings);
    const {canceled,filePath}=await dialog.showSaveDialog({
      defaultPath:'Yorushika-'+new Date().toISOString().replace(/[:.]/g,'-')+'.yoru-backup.json',filters
    });
    if(canceled||!filePath)return false;
    check(/\.json$/i.test(filePath));
    await writeFile(filePath,raw,{encoding:'utf8',flag:'wx',mode:0o600});
    return true;
  });
  handle('open',async()=>{
    const {canceled,filePaths}=await dialog.showOpenDialog({properties:['openFile'],filters});
    if(canceled||!filePaths[0])return null;
    return store.open(await readBackup(filePaths[0]));
  });
  handle('map',async(token:string,index:number)=>{
    const {canceled,filePaths}=await dialog.showOpenDialog({properties:['openDirectory']});
    if(canceled||!filePaths[0])return null;
    return store.map(token,index,filePaths[0]);
  });
  handle('prepare',(token:string)=>store.prepare(token));
  handle('commit',(token:string)=>store.commit(token));
  handle('discard',(token:string)=>store.discard(token));
}