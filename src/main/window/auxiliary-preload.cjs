const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('interfacePreferences', {
 defaultLanguage: process.argv.includes('--yorushika-default-language=zh-TW') ? 'zh-TW' : 'zh-CN',
});
contextBridge.exposeInMainWorld('auxiliary',{onLock:callback=>ipcRenderer.on('aux:lock',(_event,locked)=>callback(locked)),onState:callback=>ipcRenderer.on('aux:state',(_event,state)=>callback(state)),resizeLyrics:height=>ipcRenderer.send('aux:lyrics-height',height),action:action=>ipcRenderer.send('aux:action',action)});
