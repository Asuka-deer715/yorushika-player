/**
 * 本地视频缩略图两级缓存（L1 内存 + L2 IndexedDB）：
 * 首次按最多 2 路并发离屏抓取一帧压缩为轻量 WebP/JPEG 后立即释放视频解码器，
 * 后续切页、搜索或重启软件均直接秒显，不再重复解码大体积本地视频。
 */

const DB_NAME = 'yorushika-video-thumbs';
const STORE_NAME = 'thumbs';
const DB_VERSION = 1;
const MAX_CONCURRENT = 2;
const THUMB_WIDTH = 480;
const THUMB_HEIGHT = 270;

const memoryCache = new Map<string, string>();
const inflight = new Map<string, Promise<string | null>>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  dbPromise = new Promise(resolve => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

async function readPersistent(key: string): Promise<string | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writePersistent(key: string, dataUrl: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** 删除已移除视频的缩略图缓存，避免无用数据堆积。 */
export function purgeVideoThumbnail(id: string): void {
  const prefix = `${id}|`;
  for (const key of [...memoryCache.keys()]) {
    if (key.startsWith(prefix)) memoryCache.delete(key);
  }
  void openDb().then(db => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        if (typeof cursor.key === 'string' && cursor.key.startsWith(prefix)) cursor.delete();
        cursor.continue();
      };
    } catch {
      // 忽略清理失败
    }
  });
}

// 限制同时进行的离屏视频解码数量，防止数十个视频齐抢硬盘 IO 与硬解资源导致卡顿
let activeDecoders = 0;
const decodeQueue: Array<() => void> = [];

function scheduleDecode<T>(task: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const run = () => {
      activeDecoders++;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeDecoders--;
          const next = decodeQueue.shift();
          if (next) next();
        });
    };
    if (activeDecoders < MAX_CONCURRENT) run();
    else decodeQueue.push(run);
  });
}

/** 离屏加载单个视频并截取一帧压缩图，完成后立即清空 src 释放解码器与文件句柄。 */
function captureFrame(url: string): Promise<string | null> {
  return scheduleDecode(
    () =>
      new Promise(resolve => {
        const video = document.createElement('video');
        video.muted = true;
        video.preload = 'metadata';
        video.playsInline = true;
        video.crossOrigin = 'anonymous';

        let settled = false;
        const finish = (result: string | null) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          video.onloadedmetadata = null;
          video.onseeked = null;
          video.onerror = null;
          video.pause();
          video.removeAttribute('src');
          video.load();
          resolve(result);
        };

        // 单个视频最长等待 8 秒，避免损坏文件长期占用解码槽位
        const timer = setTimeout(() => finish(null), 8000);

        video.onerror = () => finish(null);
        video.onloadedmetadata = () => {
          if (Number.isFinite(video.duration) && video.duration > 0) {
            video.currentTime = Math.min(3, video.duration * 0.1);
          } else {
            video.currentTime = 0;
          }
        };
        video.onseeked = () => {
          try {
            const vw = video.videoWidth || THUMB_WIDTH;
            const vh = video.videoHeight || THUMB_HEIGHT;
            const scale = Math.min(THUMB_WIDTH / vw, THUMB_HEIGHT / vh, 1);
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(vw * scale));
            canvas.height = Math.max(1, Math.round(vh * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              finish(null);
              return;
            }
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            let dataUrl = canvas.toDataURL('image/webp', 0.78);
            if (!dataUrl.startsWith('data:image/webp')) {
              dataUrl = canvas.toDataURL('image/jpeg', 0.78);
            }
            finish(dataUrl);
          } catch {
            finish(null);
          }
        };
        video.src = url;
      })
  );
}

/** 同步读取内存缓存（用于切页/搜索时零延迟直接渲染）。 */
export function peekVideoThumbnail(id: string, url: string): string | null {
  return memoryCache.get(`${id}|${url}`) ?? null;
}

/** 获取视频缩略图：优先 L1 内存 → L2 IndexedDB → 限流离屏截帧并自动回填缓存。 */
export function loadVideoThumbnail(id: string, url: string): Promise<string | null> {
  const key = `${id}|${url}`;
  const hit = memoryCache.get(key);
  if (hit) return Promise.resolve(hit);

  const pending = inflight.get(key);
  if (pending) return pending;

  const work = (async () => {
    const stored = await readPersistent(key);
    if (stored) {
      memoryCache.set(key, stored);
      return stored;
    }
    const captured = await captureFrame(url);
    if (captured) {
      memoryCache.set(key, captured);
      void writePersistent(key, captured);
    }
    return captured;
  })().finally(() => {
    inflight.delete(key);
  });

  inflight.set(key, work);
  return work;
}
