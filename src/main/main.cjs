const { app, BrowserWindow, Menu, protocol, net, ipcMain, shell, dialog } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { mediaResponse } = require('./library/media-response.cjs');

// 防止偶发的网络流取消异常触发未处理 Promise Rejection 导致主进程闪退（仅记录脱敏后的错误类型与摘要）
process.on('unhandledRejection', reason => {
  const summary = reason instanceof Error ? `${reason.name}: ${reason.message}` : typeof reason;
  console.error('主进程捕获未处理的异步异常：', summary);
});

const fs = require('node:fs');
const { LibraryStore } = require('../../dist/main/library/library-store.js');
const { LibraryService } = require('../../dist/main/library/library-service.js');
const { registerLibraryIpc } = require('../../dist/main/library/library-ipc.js');
const { createFfmpegRuntime } = require('../../dist/main/ffmpeg/optional-ffmpeg.js');
const { registerFfmpegIpc } = require('../../dist/main/ffmpeg/ffmpeg-ipc.js');
const { appIconPath, mainWindowFrameOptions, linuxTrayLikelyHidden, playerDataRoot } = require('../../dist/main/platform.js');
const isMac = process.platform === 'darwin';
let dataRoot;
try {
  dataRoot = playerDataRoot(app);
  for (const name of ['userData', 'sessionData', 'temp', 'logs', 'crashDumps']) {
    const directory = path.join(dataRoot, name);
    fs.mkdirSync(directory, { recursive: true });
    app.setPath(name, directory);
  }
  // An existing installation may have readable directories but no write access.
  if (app.isPackaged) {
    for (const directory of [dataRoot, app.getPath('userData'), app.getPath('sessionData')]) {
      fs.accessSync(directory, fs.constants.R_OK | fs.constants.W_OK);
    }
  }
} catch (error) {
  const hint = ['ENOSPC', 'EDQUOT'].includes(error.code)
    ? '磁盘可用空间不足。请腾出空间后重新打开播放器。'
    : '请检查当前用户对应用数据文件夹的读写权限，并确认磁盘可写后重试。';
  dialog.showErrorBox('Yorushika 无法打开应用数据文件夹', hint);
  app.exit(1);
  return;
}
const ffmpeg = createFfmpegRuntime({ dataRoot, isPackaged: app.isPackaged });
require('./window/diagnostics.cjs').installDiagnostics(app, app.getPath('logs'));
const hasInstanceLock = app.requestSingleInstanceLock();
if (!hasInstanceLock) {
  app.quit();
} else {
const firstGuide = require('./window/first-launch.cjs').createFirstLaunch(dataRoot, app.isPackaged);
if (!isMac) app.on('second-instance', () => {
  const window = BrowserWindow.getAllWindows()[0];
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
});
app.commandLine.appendSwitch('disk-cache-dir', path.join(dataRoot, 'cache'));
protocol.registerSchemesAsPrivileged([{ scheme: 'local-media', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true } }]);
const { CollectionStore } = require('../../dist/main/collection/collection-store.js');
const { registerCollectionIpc } = require('../../dist/main/collection/collection-ipc.js');
const { OnlineSourceStore, registerOnlineSourcesIpc } = require('../../dist/main/online/online-sources-ipc.js');
const {PlayerTray}=require('./window/tray.cjs');
const { defaultInterfaceLanguage, setNativeInterfaceLanguage, nativeInterfaceText } = require('../../dist/main/window/interface-language.js');
const {CloseBehavior}=require('./window/close-behavior.cjs');
const closeBehavior=new CloseBehavior(app,path.join(dataRoot,'window-preferences.json'),isMac ? 'tray' : 'ask');
let playerTray;
let macMenus;
const firstPaints = new WeakMap();
const windowColors=new WeakMap();
const introWindows=new WeakSet();
const dialogBackdrops=new WeakMap();
const mainFrameOptions = mainWindowFrameOptions();
const {captionColors,defaults:captionDefaults}=require('./window/titlebar-colors.cjs');
function updateCaption(window){
  if (!mainFrameOptions.useTitleBarOverlay || typeof window.setTitleBarOverlay !== 'function') return;
  if(introWindows.has(window)){
    // 开场动画期间让原生标题栏按钮与当前主题底色融合，避免固定深色色块穿帮
    const introBg=(windowColors.get(window)??captionDefaults).color;
    window.setTitleBarOverlay({color:introBg,symbolColor:introBg});
    return;
  }
  window.setTitleBarOverlay(captionColors(windowColors.get(window)??captionDefaults,dialogBackdrops.get(window)??[]));
}
let sourceStore;
let bilibiliVideo;
let collectionStore;
let store;
const entryPath = path.join(__dirname, '..', 'desktop', 'index.html');
const entryUrl = pathToFileURL(entryPath).href;

function createWindow(defaultLanguage) {
  if (!isMac) Menu.setApplicationMenu(null);
  const windowIcon = appIconPath();
  const window = new BrowserWindow({
    icon: windowIcon,
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 650,
    backgroundColor: '#f5f5f1',
    show: false,
    autoHideMenuBar: !isMac,
    titleBarStyle: mainFrameOptions.titleBarStyle,
    ...(mainFrameOptions.trafficLightPosition ? { trafficLightPosition: mainFrameOptions.trafficLightPosition } : {}),
    ...(mainFrameOptions.titleBarOverlay ? { titleBarOverlay: mainFrameOptions.titleBarOverlay } : {}),
    webPreferences: {
      preload: path.resolve(__dirname, '../../dist/main/preload.js'),
      additionalArguments: [`--yorushika-default-language=${defaultLanguage}`],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== entryUrl) event.preventDefault();
  });
  require('./window/auxiliary-windows.cjs').registerAuxiliaryWindows(window, defaultLanguage);
  require('./window/scene-recorder-ipc.cjs').registerSceneRecorderIpc(window, entryUrl, dataRoot, ffmpeg);
  closeBehavior.attach(window);
  firstPaints.set(window, require('./window/first-launch.cjs').presentWhenReady(window));
  window.loadFile(entryPath);
  if (isMac) {
    macMenus = require('./window/mac-menu.cjs').installMacMenus({ app, Menu }, window, entryUrl);
  } else if (linuxTrayLikelyHidden()) {
    // 原生 GNOME 默认无 AppIndicator 托盘区域，避免隐藏到托盘后窗口无法找回
    closeBehavior.setTrayUnavailable();
    console.warn('检测到原生 GNOME 桌面环境，已禁用隐藏到托盘以避免窗口丢失（如已安装 AppIndicator 扩展，可设置 YORUSHIKA_LINUX_FORCE_TRAY=1）。');
  } else {
    try {
      playerTray=new PlayerTray(windowIcon,window,()=>app.quit(),()=>{app.relaunch();app.quit();});
    } catch (error) {
      // 没有系统托盘时不能隐藏窗口，否则用户无法再次打开。
      closeBehavior.setTrayUnavailable();
      console.warn('系统托盘初始化失败，已降级为无托盘运行：', error instanceof Error ? error.message : String(error));
    }
  }
}

app.whenReady().then(() => {
  const defaultLanguage = defaultInterfaceLanguage(app.getPreferredSystemLanguages()[0]);
  setNativeInterfaceLanguage(defaultLanguage);
  ipcMain.on('window:interface-language', (event, language) => {
    if (event.senderFrame !== event.sender.mainFrame || event.senderFrame?.url !== entryUrl) return;
    if (!['zh-CN', 'zh-TW', 'ja', 'en'].includes(language)) return;
    setNativeInterfaceLanguage(language);
    playerTray?.refreshMenu();
    macMenus?.refreshMenu();
  });
  require('./catalog/catalog-cover-cache.cjs').registerCatalogCoverCache(dataRoot,entryUrl);
require('./catalog/catalog-updates.cjs').registerCatalogUpdates(dataRoot,entryUrl);
  require('./catalog/theme-hub.cjs').registerThemeHub(dataRoot,entryUrl);
  require('./lyrics/kana-ipc.cjs').registerLocalKana(dataRoot,entryUrl);
  require('./lyrics/online-dictionary.cjs').registerOnlineLyricDictionary(entryUrl);
require('./catalog/community-fanart.cjs').registerCommunityFanart(dataRoot,entryUrl);
  require('./home/home-gallery.cjs').registerHomeGallery(dataRoot,entryUrl);
  ipcMain.handle('story:source', async (event, url) => {
    if (event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) throw new Error('不允许的调用来源');
    const references = ['https://www.lawson.co.jp/lab/tsuushin/art/1464247_4659.html','https://yorushika.com/news/detail/11644','https://yorushika.com/feature/exhibition_sun','https://yorushika.com/news/detail/11312','https://yorushika.com/news/detail/11499','https://yorushika.com/news/detail/11519','https://tablet.wacom.co.jp/article/drawing-with-wacom124','https://www.universal-music.co.jp/yorushika/products/upzz-1852/','https://store-annex.universal-music.co.jp/product/dued1266/','https://www.universal-music.co.jp/yorushika/news/2019-08-27/','https://yorushika.com/news/detail/11127','https://sp.universal-music.co.jp/yorushika/sousaku/','https://music.fanplus.co.jp/news/20190413321e430f7','https://sp.universal-music.co.jp/yorushika/elma/',
    'https://yorushika.com/discography/detail/11/',
    'https://yorushika.com/discography/detail/10/',
    'https://barks.jp/?p=752650',
    'https://spice.eplus.jp/articles/65707',
    'https://spice.eplus.jp/articles/52718',
    'https://natalie.mu/music/pp/yorushika02/page/3',
    'https://www.youtube.com/watch?v=z8IpY_XeusQ',
    'https://rockinon.com/news/detail/142203',
    'https://yorushika.com/discography/detail/9/',
    'https://skream.jp/interview/2017/06/yorushika.php?page=3',
    'https://yorushika.com/discography/detail/8/',
    'https://ototoy.jp/feature/2026030402/2',
    'https://yorushika.com/discography/detail/7/',
    'https://music.fanplus.co.jp/special/20190413321e430f7',
    'https://www.cinra.net/article/interview-201908-yorushika_nktkk',
    'https://yorushika.com/discography/detail/2/',
    'https://sp.universal-music.co.jp/yorushika/tousaku/',
    'https://yorushika.com/discography/detail/15/',
    'https://www.tfm.co.jp/lock/speciallocks/39011',
    'https://news.j-wave.co.jp/2023/04/content-1623.html',
    'https://www.j-wave.co.jp/original/tokyounited/archives/the-hidden-story/2023/04/21-104018.html',
    'https://sp.universal-music.co.jp/yorushika/gentou/',
    'https://yorushika.com/discography/detail/69/',
    'https://yorushika.com/discography/detail/70/'];
    if (!references.includes(url)) {
      const { isTrackReference } = await import('../../dist/browser/desktop/story/atlas-evidence.js');
      if (!isTrackReference(url)) throw new Error('无效的资料来源');
    }
    return shell.openExternal(url);
  });
  require('./story/story-details.cjs').registerStoryDetails(dataRoot,entryUrl,app.isPackaged);
  ipcMain.handle('catalog:official-videos',event=>{if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl)throw new Error('不允许的调用来源');return shell.openExternal('https://yorushika.com/news/9/');});
  ipcMain.handle('catalog:open-search',(event,title,artist)=>{if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl||typeof title!=='string'||title.length>200||typeof artist!=='string'||artist.length>200)throw new Error('无效的搜索');return shell.openExternal('https://music.163.com/#/search/m/?s='+encodeURIComponent([title,artist].filter(Boolean).join(' '))+'&type=1');});
  ipcMain.handle('window:close-response',(event,mode,remember)=>{if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl)throw new Error('不允许的调用来源');closeBehavior.respond(BrowserWindow.fromWebContents(event.sender),mode,remember);});
  ipcMain.handle('window:close-behavior:get',event=>{if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl)throw new Error('不允许的调用来源');return closeBehavior.get();});
  ipcMain.handle('window:close-behavior:set',(event,mode)=>{if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl)throw new Error('不允许的调用来源');closeBehavior.set(mode);});
  ipcMain.handle('appearance:visible',event=>{
    if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl)throw new Error('不允许的调用来源');
    const window=BrowserWindow.fromWebContents(event.sender);
    return firstPaints.get(window);
  });
  ipcMain.handle('appearance:first-guide',event=>{
    if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl)throw new Error('不允许的调用来源');
    return firstGuide.pending();
  });
  ipcMain.handle('appearance:first-guide-complete',event=>{
    if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl)throw new Error('不允许的调用来源');
    firstGuide.complete();
  });
  ipcMain.handle('appearance:intro',(event,active)=>{
    if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl||typeof active!=='boolean')throw new Error('不允许的调用');
    const window=BrowserWindow.fromWebContents(event.sender);
    if(active)introWindows.add(window);else introWindows.delete(window);
    updateCaption(window);
    if (isMac) window.setWindowButtonVisibility(!active);
    else {window.setClosable(!active);window.setMinimizable(!active);window.setMaximizable(!active);}
  });
  ipcMain.handle('appearance:colors',(event,background,foreground)=>{
    if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl)throw new Error('不允许的调用来源');
    if(![background,foreground].every(value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)))throw new Error('无效的颜色');
    const window=BrowserWindow.fromWebContents(event.sender);window.setBackgroundColor(background);const colors={color:background,symbolColor:foreground};windowColors.set(window,colors);updateCaption(window);
  });
  ipcMain.handle('appearance:dialog-backdrops',(event,layers)=>{
    if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==entryUrl||!Array.isArray(layers)||layers.length>32||!layers.every(layer=>layer&&['r','g','b','a'].every(key=>Number.isFinite(layer[key])&&layer[key]>=0&&layer[key]<=(key==='a'?1:255))))throw new Error('无效的弹窗遮罩');
    const window=BrowserWindow.fromWebContents(event.sender);dialogBackdrops.set(window,layers);bilibiliVideo?.setObscured(window,layers.length>0);updateCaption(window);
  });
  store = new LibraryStore(path.join(dataRoot, 'library.sqlite'));
  collectionStore = new CollectionStore(path.join(dataRoot, 'library.sqlite'));
  registerCollectionIpc(collectionStore, entryUrl);
  require('./online/youtube-music.cjs').registerYouTubeMusic(dataRoot, entryUrl);
  require('./online/playlist-importers.cjs').registerPlaylistImporters(entryUrl);
  require('./updates/update-ipc.cjs').registerUpdates(dataRoot,entryUrl);
  require('./sharing/sharing-ipc.cjs').registerSharing(entryUrl);
  sourceStore = new OnlineSourceStore(path.join(dataRoot, 'library.sqlite'));
  registerOnlineSourcesIpc(sourceStore, collectionStore, entryUrl);
  require('./online/bilibili-login.cjs').registerBilibiliLogin(entryUrl);
  bilibiliVideo=require('./online/bilibili-video.cjs').registerBilibiliVideo(entryUrl,sourceStore);
  const libraryService = new LibraryService(store);
  const readDefaultVideoDir = () => {
    try {
      const cfg = JSON.parse(require('node:fs').readFileSync(path.join(dataRoot, 'recorder-settings.json'), 'utf8'));
      if (typeof cfg?.saveDir === 'string' && cfg.saveDir.trim() && path.isAbsolute(cfg.saveDir.trim())) {
        return path.join(cfg.saveDir.trim(), 'Bilibili');
      }
    } catch { /* 使用系统默认视频目录 */ }
    let base;
    try { base = app.getPath('videos'); } catch { base = app.getPath('downloads'); }
    return path.join(base, 'Bilibili');
  };
  require('./online/bilibili-download.cjs').registerBilibiliDownload(entryUrl,sourceStore,{
    dataRoot,
    defaultDownloadDir: readDefaultVideoDir,
    onDownloaded: async filePath => { await libraryService.importFiles([filePath], 'mv'); },
  });
  const { createSongVideoBackgrounds, registerSongVideoBackgroundIpc } = require('./video-tool/song-video-background.cjs');
  const songVideoBackgrounds = createSongVideoBackgrounds(dataRoot);
  const {createFilmPack,registerFilmPackIpc}=require('./video-tool/film-pack.cjs');
  const filmPack=createFilmPack(dataRoot,songVideoBackgrounds);
  registerFilmPackIpc({ipcMain,dialog,BrowserWindow,entryUrl,filmPack});
  const {createRoomFonts,registerRoomFontIpc}=require('./video-tool/room-afterglow-font.cjs');
  registerRoomFontIpc({ipcMain,entryUrl,fonts:createRoomFonts(dataRoot,(...args)=>net.fetch(...args))});
  registerSongVideoBackgroundIpc({ipcMain,dialog,BrowserWindow,entryUrl,backgrounds:songVideoBackgrounds,localize:nativeInterfaceText});
  registerFfmpegIpc(ffmpeg, entryUrl);
  require('./video-tool/ffmpeg-download-ipc.cjs').registerFfmpegDownloadIpc({
    ipcMain, dialog, app, entryUrl, dataRoot, localize: nativeInterfaceText,
    getMainWindow: () => BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && window.webContents.getURL() === entryUrl),
    activate: ffmpeg.useLocalBinary,
  });
  registerLibraryIpc(libraryService, entryUrl, ffmpeg);
  const subtitleOverlay=require('./subtitles/subtitle-overlay.cjs').registerSubtitleOverlay(dataRoot,entryUrl,store,ffmpeg);
  const platformAccounts=require('./online/platform-accounts.cjs').registerAccounts(dataRoot,entryUrl);
  const netease=require('./online/netease-account.cjs').createNetease(dataRoot,entryUrl);
  require('./listen-together/ipc.cjs').registerListenTogether(entryUrl, netease.togetherAccount);
  protocol.handle('local-media', async request => {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
    try {
      if(url.host==='qq'||url.host==='kugou')return await platformAccounts.stream(url.host,url.pathname.slice(1),request);
      if(url.host==='qq-mv'||url.host==='kugou-mv')return await platformAccounts.mvStream(url.host.slice(0,-3),url.pathname.slice(1),request);
      if(url.host==='netease-mv' && /^\/\d{1,20}$/.test(url.pathname))return await netease.mvStream(url.pathname.slice(1),request);
      if(url.host==='netease' && /^\/\d{1,20}$/.test(url.pathname))return await netease.stream(url.pathname.slice(1),request);
      if(url.host==='film-pack'&&!url.search&&!url.hash)return await filmPack.response(url.pathname.slice(1),request);
      if(url.host==='song-video-background')return await songVideoBackgrounds.response(url.pathname.slice(1),request);
      if(url.host==='subtitle')return await mediaResponse(subtitleOverlay.filePath(url.pathname.slice(1)),request);
      if (url.host !== 'library' || !/^\/[0-9a-f-]{36}$/.test(url.pathname)) return new Response('Invalid media ID', { status: 400 });
      const media = store.get(url.pathname.slice(1));
      return await mediaResponse(media.path,request);
    } catch (error) {
      console.error('媒体读取失败', error);
      return new Response('Media unavailable', { status: 404 });
    }
  });
  createWindow(defaultLanguage);
  if (!isMac) app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(defaultLanguage);
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => { playerTray?.destroy(); sourceStore?.close(); collectionStore?.close(); store?.close(); });

}
