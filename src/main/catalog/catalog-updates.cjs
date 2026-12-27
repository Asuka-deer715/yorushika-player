/**
 * 远程作品目录静默同步模块：
 * 从 GitHub 仓库读取轻量静态文件 catalog-updates.json 并落盘缓存，
 * 让已安装客户端在夜鹿发新歌时无需重新打包即可自动刷新专辑目录；离线时无缝使用本地缓存。
 */
const fs = require('node:fs');
const path = require('node:path');
const { ipcMain, net } = require('electron');
const { readLimitedJson } = require('./read-limited-json.cjs');

const REMOTE_CATALOG_URL =
  'https://raw.githubusercontent.com/Asuka-deer715/yorushika-player/main/catalog-updates.json';
const REMOTE_CATALOG_URLS = ['https://raw.githubusercontent.com/Yorushika-Player/yorushika-player/main/catalog-updates.json', REMOTE_CATALOG_URL];
const VALID_CATEGORIES = new Set(['band', 'nbuna', 'suis', 'collab-n', 'collab-s']);

/** 校验并清洗远程作品目录 JSON，防止异常字段或非法协议污染本地目录。 */
function parseCatalogUpdates(raw) {
  const empty = { version: 1, updatedAt: '', releases: [], descriptions: {}, appleMusicUrls: {} };
  if (!raw || typeof raw !== 'object') return empty;

  const releases = Array.isArray(raw.releases)
    ? raw.releases
        .slice(0, 200)
        .filter(
          item =>
            item &&
            typeof item.id === 'string' &&
            item.id.length > 0 &&
            item.id.length <= 80 &&
            typeof item.name === 'string' &&
            item.name.trim().length > 0 &&
            typeof item.date === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
            VALID_CATEGORIES.has(item.category) &&
            Array.isArray(item.tracks) &&
            item.tracks.length > 0 &&
            item.tracks.every(t => typeof t === 'string' && t.trim().length > 0),
        )
        .map(item => ({
          id: item.id,
          name: item.name.trim().slice(0, 200),
          date: item.date,
          category: item.category,
          tracks: item.tracks.slice(0, 200).map(t => t.trim().slice(0, 200)),
          source: typeof item.source === 'string' && /^https:\/\//.test(item.source) ? item.source : 'https://yorushika.com/discography/',
          ...(typeof item.artist === 'string' && item.artist.trim() ? { artist: item.artist.trim().slice(0, 120) } : {}),
          ...(typeof item.credit === 'string' && item.credit.trim() ? { credit: item.credit.trim().slice(0, 200) } : {}),
          ...(typeof item.album === 'string' && item.album.trim() ? { album: item.album.trim().slice(0, 200) } : {}),
        }))
    : [];

  const descriptions = {};
  if (raw.descriptions && typeof raw.descriptions === 'object') {
    for (const [k, v] of Object.entries(raw.descriptions)) {
      if (typeof k === 'string' && typeof v === 'string' && v.trim()) {
        descriptions[k.slice(0, 80)] = v.trim().slice(0, 1000);
      }
    }
  }

  const appleMusicUrls = {};
  if (raw.appleMusicUrls && typeof raw.appleMusicUrls === 'object') {
    for (const [k, v] of Object.entries(raw.appleMusicUrls)) {
      if (typeof k === 'string' && typeof v === 'string' && /^https:\/\/music\.apple\.com\//.test(v)) {
        appleMusicUrls[k.slice(0, 80)] = v.slice(0, 300);
      }
    }
  }

  return {
    version: Number(raw.version) || 1,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt.slice(0, 32) : '',
    releases,
    descriptions,
    appleMusicUrls,
  };
}

/** 同步远程目录（优先尝试联网更新并写盘缓存，失败时安全返回本地缓存）。 */
async function syncCatalogUpdates(cacheFile, fetchFn) {
  let cached = parseCatalogUpdates(null);
  try {
    cached = parseCatalogUpdates(JSON.parse(fs.readFileSync(cacheFile, 'utf8')));
  } catch {
    /* 首次运行尚无本地缓存 */
  }

  for (const url of REMOTE_CATALOG_URLS) {
    try {
      const res = await fetchFn(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'yorushika-player' },
        redirect: 'follow',
        signal: AbortSignal.timeout(8000),
      });
      if (!res?.ok) continue;
      const raw = await readLimitedJson(res);
      if (!raw || typeof raw !== 'object' || !Array.isArray(raw.releases)) continue;
      const fresh = parseCatalogUpdates(raw);
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      fs.writeFileSync(cacheFile, JSON.stringify(fresh, null, 2), 'utf8');
      return fresh;
    } catch { /* try the other official repository URL */ }
  }
  return cached;
}

/** 注册远程作品目录同步主进程 IPC。 */
function registerCatalogUpdates(dataRoot, entryUrl) {
  const cacheFile = path.join(dataRoot, 'catalog-updates.json');
  const fetchFn = process.versions?.electron && net?.fetch ? (url, opts) => net.fetch(url, opts) : globalThis.fetch;
  ipcMain.handle('catalog:remote-updates', event => {
    if (event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) {
      throw new Error('不允许的调用来源');
    }
    return syncCatalogUpdates(cacheFile, fetchFn);
  });
}

module.exports = {
  REMOTE_CATALOG_URL,
  parseCatalogUpdates,
  syncCatalogUpdates,
  registerCatalogUpdates,
};
