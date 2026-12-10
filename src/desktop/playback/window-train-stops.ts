/**
 * 电车停靠静景摄影图展示槽位控制器：
 * - 从 assets/window-train-stops/manifest.json 异步读取停靠摄影素材清单；
 * - 若当前尚未放入摄影素材（stops 为空），保持完全静默零占用，由底层 Canvas 呈现宁静的海滨夜站剪影；
 * - 一旦放入摄影素材，电车减速停稳时在车窗透空区优雅淡入摄影图（带极缓慢的呼吸缩放与多图柔和切换），
 *   并在右下角浮现克制的摄影注记，重新发车时自动淡出恢复海面花火行驶态。
 */

export interface StopPhotoEntry {
  src: string;
  title?: string;
  caption?: string;
}

interface StopPhotoManifest {
  stops?: StopPhotoEntry[];
}

export interface TrainStopPhotoController {
  /** 更新当前停靠融合度（0 = 行驶中完全隐藏，1 = 停稳完全展示）。 */
  setBlend: (blend: number) => void;
  /** 手动切换到下一张摄影图（有多张素材时生效）。 */
  next: () => void;
  /** 导入用户本地照片作为停靠静景（自动缩放压缩并持久化到本地存储）。 */
  addLocalPhotos: (files: FileList | File[]) => Promise<number>;
  /** 清空用户自定义停靠照片（保留随包 manifest 素材）。 */
  clearCustomPhotos: () => void;
  /** 是否存在用户自定义照片。 */
  hasCustomPhotos: () => boolean;
  /** 是否已加载到可用的停靠摄影素材。 */
  hasPhotos: () => boolean;
  /** 返回当前展示摄影图的标题与副注记。 */
  currentMeta: () => { title: string; caption: string; count: number; index: number } | null;
  /** 清理 DOM 与定时器。 */
  dispose: () => void;
}

const MANIFEST_URL = 'assets/window-train-stops/manifest.json';
const BASE_DIR = 'assets/window-train-stops/';
const CUSTOM_STORAGE_KEY = 'window-train-stop-custom-photos';
const MAX_CUSTOM_PHOTOS = 12;

/** 读取用户自定义的停靠观景照片列表。 */
function loadCustomPhotos(): StopPhotoEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_STORAGE_KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (item): item is StopPhotoEntry =>
        Boolean(item && typeof item.src === 'string' && item.src.startsWith('data:image/'))
    );
  } catch {
    return [];
  }
}

function saveCustomPhotos(list: StopPhotoEntry[]): void {
  try {
    localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(list.slice(0, MAX_CUSTOM_PHOTOS)));
  } catch {
    // 若超出本地存储上限，保留最近几张避免报错中断
    try {
      localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(list.slice(-4)));
    } catch { /* ignore */ }
  }
}

/** 将用户选择的本地图片等比缩放压缩为轻量化 DataURL（宽不超过 1600px），保证窗外画质且不占体积。 */
function compressStopImage(file: File): Promise<StopPhotoEntry | null> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxW = 1600;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { resolve(null); return; }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        const baseName = file.name.replace(/\.[^.]+$/, '').trim() || '自定义停靠静景';
        resolve({ src: dataUrl, title: baseName, caption: '自定义相片' });
      } catch {
        resolve(null);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

/** 缓存已解析的清单结果，避免每次进出窗边重复请求。 */
let cachedManifestPromise: Promise<StopPhotoEntry[]> | null = null;

function loadStopManifest(): Promise<StopPhotoEntry[]> {
  if (!cachedManifestPromise) {
    cachedManifestPromise = fetch(MANIFEST_URL)
      .then(res => (res.ok ? (res.json() as Promise<StopPhotoManifest>) : { stops: [] }))
      .then(data => {
        if (!Array.isArray(data?.stops)) return [];
        return data.stops.filter(
          (item): item is StopPhotoEntry =>
            Boolean(item && typeof item.src === 'string' && item.src.trim().length > 0)
        );
      })
      .catch(() => []);
  }
  return cachedManifestPromise;
}

/** 挂载停靠摄影图展示层到 `.train-windows` 内（受车窗透明蒙版精准裁剪）。 */
export function mountTrainStopPhotos(
  windowsHost: HTMLElement,
  captionHost: HTMLElement,
  onReadyChange?: () => void
): TrainStopPhotoController {
  const layer = document.createElement('div');
  layer.className = 'train-stop-photo-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.opacity = '0';

  const imgA = document.createElement('img');
  imgA.className = 'train-stop-photo';
  imgA.alt = '';

  const imgB = document.createElement('img');
  imgB.className = 'train-stop-photo';
  imgB.alt = '';

  // 停靠摄影图上方叠加一层极柔和的夜间车窗玻璃反光，使其与车厢无缝融合
  const glassTint = document.createElement('div');
  glassTint.className = 'train-stop-glass';

  layer.append(imgA, imgB, glassTint);
  windowsHost.append(layer);

  // 克制的停靠摄影图信息注记（仅在停稳且有素材时显现）
  const captionEl = document.createElement('div');
  captionEl.className = 'train-stop-caption';
  captionEl.hidden = true;
  captionHost.append(captionEl);

  let photos: StopPhotoEntry[] = [];
  let index = 0;
  let activeSlot: 0 | 1 = 0;
  let blend = 0;
  let disposed = false;
  let autoRotateTimer: ReturnType<typeof setInterval> | null = null;

  const resolveSrc = (raw: string): string => {
    const trimmed = raw.trim();
    if (/^(?:https?:|data:|blob:|assets\/)/i.test(trimmed)) return trimmed;
    return BASE_DIR + trimmed.replace(/^\/+/, '');
  };

  const renderCaption = () => {
    if (!photos.length || blend < 0.06) {
      captionEl.hidden = true;
      return;
    }
    const cur = photos[index];
    const title = cur.title?.trim() || '停靠静景';
    const sub = cur.caption?.trim() || '';
    const counter = photos.length > 1 ? ` · ${index + 1}/${photos.length}` : '';
    captionEl.textContent = sub ? `${title} · ${sub}${counter}` : `${title}${counter}`;
    captionEl.hidden = false;
    captionEl.style.opacity = Math.max(0, Math.min(1, (blend - 0.15) / 0.85)).toFixed(3);
  };

  const showIndex = (nextIdx: number) => {
    if (!photos.length) return;
    index = ((nextIdx % photos.length) + photos.length) % photos.length;
    const entry = photos[index];
    const incoming = activeSlot === 0 ? imgB : imgA;
    const outgoing = activeSlot === 0 ? imgA : imgB;
    activeSlot = activeSlot === 0 ? 1 : 0;

    incoming.src = resolveSrc(entry.src);
    incoming.classList.remove('is-visible');
    void incoming.offsetWidth;
    incoming.classList.add('is-visible');
    outgoing.classList.remove('is-visible');
    renderCaption();
    onReadyChange?.();
  };

  const syncAutoRotate = () => {
    if (photos.length > 1 && blend > 0.85) {
      if (!autoRotateTimer) {
        autoRotateTimer = setInterval(() => {
          if (!disposed && blend > 0.85) showIndex(index + 1);
        }, 18000);
      }
    } else if (autoRotateTimer) {
      clearInterval(autoRotateTimer);
      autoRotateTimer = null;
    }
  };

  let manifestPhotos: StopPhotoEntry[] = [];
  let customPhotos: StopPhotoEntry[] = loadCustomPhotos();

  const syncPhotosList = (jumpToIndex?: number) => {
    photos = [...customPhotos, ...manifestPhotos];
    if (!photos.length) {
      layer.style.opacity = '0';
      imgA.classList.remove('is-visible');
      imgB.classList.remove('is-visible');
      renderCaption();
      syncAutoRotate();
      onReadyChange?.();
      return;
    }
    showIndex(jumpToIndex ?? 0);
    layer.style.opacity = blend.toFixed(3);
    renderCaption();
    syncAutoRotate();
    onReadyChange?.();
  };

  if (customPhotos.length) {
    syncPhotosList(0);
  }

  void loadStopManifest().then(list => {
    if (disposed) return;
    manifestPhotos = list;
    if (manifestPhotos.length || customPhotos.length) {
      syncPhotosList(0);
    }
  });

  return {
    setBlend: (nextBlend: number) => {
      const clamped = Math.max(0, Math.min(1, nextBlend));
      if (Math.abs(clamped - blend) < 0.002 && clamped !== 0 && clamped !== 1) return;
      blend = clamped;
      if (photos.length) {
        layer.style.opacity = blend.toFixed(3);
        layer.classList.toggle('is-resting', blend > 0.35);
      } else {
        layer.style.opacity = '0';
      }
      renderCaption();
      syncAutoRotate();
    },
    next: () => {
      if (photos.length <= 1) return;
      showIndex(index + 1);
    },
    addLocalPhotos: async (files: FileList | File[]) => {
      const incoming: StopPhotoEntry[] = [];
      for (const file of Array.from(files).slice(0, MAX_CUSTOM_PHOTOS)) {
        const entry = await compressStopImage(file);
        if (entry) incoming.push(entry);
      }
      if (!incoming.length || disposed) return 0;
      customPhotos = [...incoming, ...customPhotos].slice(0, MAX_CUSTOM_PHOTOS);
      saveCustomPhotos(customPhotos);
      syncPhotosList(0);
      return incoming.length;
    },
    clearCustomPhotos: () => {
      customPhotos = [];
      try { localStorage.removeItem(CUSTOM_STORAGE_KEY); } catch { /* ignore */ }
      syncPhotosList(0);
    },
    hasCustomPhotos: () => customPhotos.length > 0,
    hasPhotos: () => photos.length > 0,
    currentMeta: () => {
      if (!photos.length) return null;
      const cur = photos[index];
      return {
        title: cur.title?.trim() || '停靠静景',
        caption: cur.caption?.trim() || '',
        count: photos.length,
        index,
      };
    },
    dispose: () => {
      disposed = true;
      if (autoRotateTimer) clearInterval(autoRotateTimer);
      autoRotateTimer = null;
      layer.remove();
      captionEl.remove();
    },
  };
}
