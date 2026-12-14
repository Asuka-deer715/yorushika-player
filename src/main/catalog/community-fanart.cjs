/**
 * 社区同人投稿画廊主进程模块：
 * 负责拉取并缓存 Cloudflare Workers 上已审核通过的同人作品列表，并提供安全的外部投稿/主页跳转。
 */
const fs = require('node:fs');
const path = require('node:path');
const { ipcMain, net, shell } = require('electron');
const { readLimitedJson } = require('./read-limited-json.cjs');

const FANART_ORIGIN = 'https://fanart.yorushika-player.workers.dev';
const FANART_API_URL = `${FANART_ORIGIN}/api/gallery`;
const DEFAULT_SUBMIT_EMAIL = '1245613770@qq.com';

function sanitizeCommunityPayload(raw) {
  const empty = { submitUrl: FANART_ORIGIN, submitEmail: DEFAULT_SUBMIT_EMAIL, items: [] };
  if (!raw || typeof raw !== 'object') return empty;
  const items = Array.isArray(raw.items)
    ? raw.items
        .slice(0, 200)
        .filter(
          i =>
            i &&
            typeof i.id === 'string' &&
            typeof i.title === 'string' &&
            typeof i.author === 'string' &&
            typeof i.imageUrl === 'string' &&
            i.imageUrl.startsWith(`${FANART_ORIGIN}/images/`),
        )
        .map(i => ({
          id: i.id.slice(0, 64),
          title: i.title.trim().slice(0, 80),
          author: i.author.trim().slice(0, 60),
          song: typeof i.song === 'string' ? i.song.trim().slice(0, 80) : '',
          sourceUrl: typeof i.sourceUrl === 'string' && /^https:\/\//.test(i.sourceUrl) ? i.sourceUrl.slice(0, 300) : '',
          imageUrl: i.imageUrl.slice(0, 300),
          createdAt: typeof i.createdAt === 'string' ? i.createdAt.slice(0, 32) : '',
        }))
    : [];

  return {
    submitUrl: typeof raw.submitUrl === 'string' && /^https:\/\//.test(raw.submitUrl) ? raw.submitUrl : FANART_ORIGIN,
    submitEmail: typeof raw.submitEmail === 'string' && raw.submitEmail.includes('@') ? raw.submitEmail : DEFAULT_SUBMIT_EMAIL,
    items,
  };
}

async function fetchCommunityFanart(cacheFile, fetchFn) {
  let cached = sanitizeCommunityPayload(null);
  try {
    cached = sanitizeCommunityPayload(JSON.parse(fs.readFileSync(cacheFile, 'utf8')));
  } catch {
    /* 尚无本地缓存 */
  }

  try {
    const res = await fetchFn(FANART_API_URL, {
      headers: { Accept: 'application/json', 'User-Agent': 'yorushika-player' },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    if (!res?.ok) return cached;
    const raw = await readLimitedJson(res);
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) return cached;
    const fresh = sanitizeCommunityPayload(raw);
    fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
    fs.writeFileSync(cacheFile, JSON.stringify(fresh, null, 2), 'utf8');
    return fresh;
  } catch {
    return cached;
  }
}

function registerCommunityFanart(dataRoot, entryUrl) {
  const cacheFile = path.join(dataRoot, 'community-fanart.json');
  const fetchFn = process.versions?.electron && net?.fetch ? (url, opts) => net.fetch(url, opts) : globalThis.fetch;
  const auth = event => {
    if (event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) {
      throw new Error('不允许的调用来源');
    }
  };

  ipcMain.handle('fanart:community-list', event => {
    auth(event);
    return fetchCommunityFanart(cacheFile, fetchFn);
  });
  ipcMain.handle('fanart:open-submit', event => {
    auth(event);
    return shell.openExternal(FANART_ORIGIN);
  });
  ipcMain.handle('fanart:open-source', (event, rawUrl) => {
    auth(event);
    if (typeof rawUrl !== 'string' || !/^https:\/\//.test(rawUrl) || rawUrl.length > 300) {
      throw new Error('无效的作者链接');
    }
    return shell.openExternal(rawUrl);
  });
}

module.exports = {
  FANART_ORIGIN,
  sanitizeCommunityPayload,
  fetchCommunityFanart,
  registerCommunityFanart,
};
