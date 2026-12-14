
const { ipcMain, dialog, safeStorage, shell } = require('electron');
const { randomBytes, createHash } = require('node:crypto');
const { createServer } = require('node:http');
const { previewYouTubePlaylist } = require('./youtube-playlist-preview.cjs');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const path = require('node:path');
const { nativeInterfaceText: text } = require('../../../dist/main/window/interface-language.js');

const scope = 'https://www.googleapis.com/auth/youtube.readonly';
const playlistPattern = /^[A-Za-z0-9_-]{2,150}$/;
const videoPattern = /^[A-Za-z0-9_-]{11}$/;
const baseUrl = 'https://music.youtube.com';

function playlistId(input) {
    if (typeof input !== 'string' || input.length > 2048) throw new Error(text('请输入 YouTube Music 歌单链接。', '請輸入 YouTube Music 歌單連結。'));
    let url;
    try { url = new URL(input.trim()); } catch { throw new Error(text('请输入完整的 YouTube Music 歌单链接。', '請輸入完整的 YouTube Music 歌單連結。')); }
    const allowed = ['music.youtube.com', 'www.youtube.com', 'youtube.com'];
    const id = url.searchParams.get('list');
    if (url.protocol !== 'https:' || !allowed.includes(url.host) || url.username || url.password ||
        !['/playlist','/watch'].includes(url.pathname) || !id || !playlistPattern.test(id)) {
        throw new Error(text('此链接没有可识别的 YouTube Music 歌单。', '此連結沒有可辨識的 YouTube Music 歌單。'));
    }
    return id;
}

function musicUrl(kind, id) {
    const playlist = kind === 'playlist';
    if (typeof id !== 'string' || !(playlist ? playlistPattern : videoPattern).test(id)) {
        throw new Error(text('YouTube Music 链接无效。', 'YouTube Music 連結無效。'));
    }
    const url = new URL(playlist ? '/playlist' : '/watch', baseUrl);
    url.searchParams.set(playlist ? 'list' : 'v', id);
    return url.href;
}

async function google(url, options = {}) {
    const response = await fetch(url, { ...options, redirect: 'error', signal: options.signal ?? AbortSignal.timeout(20000) });
    const body = await response.json();
    if (!response.ok) {
        const code = typeof body.error === 'string' ? body.error : body.error?.errors?.[0]?.reason;
        const messages = {
            invalid_client: text('Google 无法识别此 OAuth 客户端。请确认使用桌面应用凭据。', 'Google 無法辨識此 OAuth 用戶端。請確認使用桌面應用程式憑證。'),
            invalid_grant: text('Google 授权已失效，请重新连接账号。', 'Google 授權已失效，請重新連結帳號。'),
            accessNotConfigured: text('请在 OAuth 凭据所属的 Cloud 项目启用 YouTube Data API v3。', '請在 OAuth 憑證所屬的 Cloud 專案啟用 YouTube Data API v3。'),
            quotaExceeded: text('YouTube Data API 今日的配额已用完。', 'YouTube Data API 今日的配額已用完。'),
            playlistNotFound: text('Google 找不到此歌单，或当前账号无法访问。', 'Google 找不到此歌單，或目前帳號無法存取。'),
            playlistItemsNotAccessible: text('当前账号无法读取此歌单的曲目。', '目前帳號無法讀取此歌單的曲目。'),
            youtubeSignupRequired: text('这个 Google 账号需要先在 YouTube 创建频道。', '這個 Google 帳號需要先在 YouTube 建立頻道。'),
        };
        const error = new Error(messages[code] ?? text('Google 无法完成请求', 'Google 無法完成請求')+'（HTTP '+response.status+'）。');
        error.code = code;
        throw error;
    }
    return body;
}

function tokenRequest(fields) {
    return google('https://oauth2.googleapis.com/token',{
        method:'POST', body: new URLSearchParams(fields),
    });
}

async function authorize(client) {
    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    const server = createServer();
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const redirect = 'http://127.0.0.1:'+server.address().port+'/oauth';
    const browserUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    browserUrl.search = new URLSearchParams({
        client_id:client.client_id, redirect_uri:redirect, response_type:'code', scope,
        state, code_challenge_method:'S256', code_challenge:createHash('sha256').update(verifier).digest('base64url'),
        access_type:'offline', prompt:'consent select_account',
    });
    let timer;
    try {
        const result = new Promise((resolve, reject) => {
            timer = setTimeout(() => reject(new Error(text('等待 Google 授权超时，请重试。', '等待 Google 授權逾時，請重試。'))),180000);
            server.on('request',(req,res) => {
                const callback = new URL('http://127.0.0.1'+req.url);
                if (req.method !== 'GET' || callback.pathname !== '/oauth' || callback.searchParams.get('state') !== state) {
                    res.writeHead(404).end();
                    return;
                }
                const code = callback.searchParams.get('code');
                res.writeHead(code ? 200 : 400, {'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}).end(
                    code ? text('已收到 Google 授权。请回到 Yorushika Player。', '已收到 Google 授權。請回到 Yorushika Player。') : text('Google 授权未完成。请回到 Yorushika Player。', 'Google 授權未完成。請回到 Yorushika Player。')
                );
                if (code) resolve(code);
                else reject(new Error(text('Google 授权已取消或未完成。', 'Google 授權已取消或未完成。')));
            });
        });
        await shell.openExternal(browserUrl.href);
        const code = await result;
        return await tokenRequest({ ...client, code, code_verifier:verifier, redirect_uri:redirect, grant_type:'authorization_code' });
    } finally {
        clearTimeout(timer);
        server.close();
        server.closeAllConnections();
    }
}

async function fetchPages(endpoint, parameters, token) {
    const rows = [];
    let next;
    do {
        const url = new URL('https://youtube.googleapis.com/youtube/v3/'+endpoint);
        url.search = new URLSearchParams({maxResults:'50', ...parameters, ...(next ? {pageToken:next} : {})});
        const page = await google(url, {headers:{Authorization:'Bearer '+token}});
        rows.push(...(page.items ?? []));
        if (page.nextPageToken && page.nextPageToken === next) throw new Error(text('Google 返回的分页信息无效。', 'Google 回傳的分頁資訊無效。'));
        next = page.nextPageToken;
    } while (next);
    return rows;
}

function registerYouTubeMusic(dataDir, entryUrl) {
    const credentials = path.join(dataDir,'youtube-music-oauth.bin');
    let relinking = false;
    let access;
    let refreshing;
    const read = async () => {
        const bytes = await fs.readFile(credentials).catch(error => {
            if (error.code !== 'ENOENT') throw error;
        });
        if (!bytes) return null;
        if (!safeStorage.isEncryptionAvailable()) throw new Error(text('无法使用系统功能加密账号凭据。', '無法使用系統功能加密帳號憑證。'));
        return JSON.parse(safeStorage.decryptString(bytes));
    };
    const setAccess = token => {
        if (!token.access_token || !(Number(token.expires_in) > 0)) throw new Error(text('Google 返回的授权数据不完整。', 'Google 回傳的授權資料不完整。'));
        access = {value:token.access_token, expires:Date.now()+Math.max(0,Number(token.expires_in)-30)*1000};
        return access.value;
    };
    const getAccess = async () => {
        if (relinking) throw new Error(text('请先完成 Google 账号连接。', '請先完成 Google 帳號連結。'));
        if (access?.expires > Date.now()) return access.value;
        refreshing ??= (async () => {
            const saved = await read();
            if (!saved) throw new Error(text('请先连接 YouTube Music 账号。', '請先連結 YouTube Music 帳號。'));
            return setAccess(await tokenRequest({ ...saved.client, refresh_token:saved.refresh, grant_type:'refresh_token' }));
        })().finally(() => { refreshing = undefined; });
        return refreshing;
    };
    const handle = (name, fn) => ipcMain.handle('youtube-music:'+name,(event,...args) => {
        if (event.senderFrame !== event.sender.mainFrame || event.senderFrame?.url !== entryUrl) throw new Error(text('无效的操作来源。', '無效的操作來源。'));
        return fn(...args);
    });
    handle('info', async () => Boolean(await read()));
    handle('validate', input => playlistId(input));
    handle('preview', async input => {
        const id = playlistId(input);
        const key = process.env.YORUSHIKA_YOUTUBE_API_KEY?.trim();
        const tryPreview = credentials => previewYouTubePlaylist(id, {...credentials, request: google})
            .catch(error => {
                if (['playlistNotFound','playlistItemsNotAccessible','forbidden'].includes(error.code)) return null;
                throw error;
            });
        if (key) {
            const publicPreview = await tryPreview({key});
            if (publicPreview) return publicPreview;
        }
        if (await read().catch(() => null)) {
            const accountPreview = await tryPreview({token: await getAccess()});
            if (accountPreview) return accountPreview;
            return {id, unavailable: 'not-readable'};
        }
        return {id, unavailable: key ? 'not-readable' : 'unconfigured'};
    });
    handle('open-playlist', id => shell.openExternal(musicUrl('playlist',id)));
    handle('open-song', id => shell.openExternal(musicUrl('watch',id)));
    handle('link', async () => {
        if (relinking || refreshing) throw new Error(text('Google 账号操作正在进行。', 'Google 帳號作業正在進行。'));
        if (!safeStorage.isEncryptionAvailable()) throw new Error(text('无法使用系统功能加密账号凭据。', '無法使用系統功能加密帳號憑證。'));
        relinking = true;
        try {
            const file = await dialog.showOpenDialog({
                title:text('选择 Google OAuth 桌面客户端 JSON', '選擇 Google OAuth 桌面用戶端 JSON'),
                properties:['openFile'], filters:[{name:'Google OAuth JSON',extensions:['json']}],
            });
            if (file.canceled || !file.filePaths[0]) return false;
            const filename = file.filePaths[0];
            if ((await fs.stat(filename)).size > 65536) throw new Error(text('凭据文件大小不符。', '憑證檔案大小不符。'));
            let config;
            try { config = JSON.parse(await fs.readFile(filename,'utf8')).installed; }
            catch { throw new Error(text('无法读取 Google OAuth JSON。', '無法讀取 Google OAuth JSON。')); }
            if (typeof config?.client_id !== 'string' || !/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(config.client_id) ||
                typeof config.client_secret !== 'string' || !config.client_secret || config.client_secret.length > 2048) {
                throw new Error(text('请选择从 Google Cloud 下载的桌面应用 OAuth JSON。', '請選擇從 Google Cloud 下載的桌面應用程式 OAuth JSON。'));
            }
            const client = {client_id:config.client_id,client_secret:config.client_secret};
            const token = await authorize(client);
            if (!(token.scope ?? '').split(' ').includes(scope) || !token.refresh_token || !token.access_token) {
                throw new Error(text('Google 未提供 YouTube 只读权限或可刷新的授权。', 'Google 未提供 YouTube 唯讀權限或可重新整理的授權。'));
            }
            const temporary = credentials+'.tmp';
            await fs.writeFile(temporary,safeStorage.encryptString(JSON.stringify({client,refresh:token.refresh_token})));
            await fs.rename(temporary,credentials);
            setAccess(token);
            return true;
        } finally {
            relinking = false;
        }
    });
    handle('unlink', async () => {
        if (relinking || refreshing) throw new Error(text('请等待当前 Google 账号操作完成后重试。', '請在目前的 Google 帳號作業完成後重試。'));
        await fs.rm(credentials,{force:true});
        access = undefined;
    });
    handle('playlists', async () => {
        const rows = await fetchPages('playlists',{part:'snippet',mine:'true',fields:'nextPageToken,items(id,snippet(title))'},await getAccess());
        return rows.filter(row => playlistPattern.test(row.id ?? '')).map(row => ({id:row.id,title:row.snippet?.title || row.id}));
    });
    handle('tracks', async id => {
        musicUrl('playlist',id);
        const token = await getAccess();
        const rows = await fetchPages('playlistItems',{
            part:'snippet', playlistId:id,
            fields:'nextPageToken,items(snippet(title,videoOwnerChannelTitle,resourceId(videoId)))',
        },token);
        return rows.flatMap(({snippet:row}) => {
            const video = row?.resourceId?.videoId;
            return videoPattern.test(video ?? '') && !['Private video','Deleted video'].includes(row.title)
                ? [{id:video,title:row.title || video,artist:row.videoOwnerChannelTitle || ''}] : [];
        });
    });
}

module.exports = { registerYouTubeMusic, playlistId, musicUrl };
