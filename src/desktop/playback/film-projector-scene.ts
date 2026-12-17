import type { Player } from './player.js';
import type { Lyrics } from '../../shared/collection.js';
import { t } from '../localization/i18n.js';
import type { FilmPackImage } from '../../shared/film-pack.js';
import { visualCopy } from './inkflow-visual-settings.js';
import { analyzeCover, makeScheme, withAlpha } from '../lyrics/card-generator/color.js';

interface FilmPhotoEntry {
  src: string;
  title: string;
  code: string;
  packId?: string;
}

const STORAGE_KEY = 'makeinu-film-photos';
const PACK_HIDDEN_KEY = 'makeinu-film-pack-hidden';
function packHidden(): Set<string> {
  try {
    const value = JSON.parse(localStorage.getItem(PACK_HIDDEN_KEY) ?? '[]');
    return new Set(Array.isArray(value) ? value.filter((id: unknown) => typeof id === 'string' && /^[a-f0-9]{64}$/.test(id)).slice(0, 120) : []);
  } catch { return new Set(); }
}
function hidePackPhotos(ids: string[]) {
  if (!ids.length) return;
  try { localStorage.setItem(PACK_HIDDEN_KEY, JSON.stringify([...new Set([...packHidden(), ...ids])].slice(-120))); } catch {}
}
const AUTO_ADVANCE_KEY = 'makeinu-film-auto-advance';
const MAT_TONE_KEY = 'makeinu-film-mat-tone';
const MAX_PHOTOS = 18;
const AUTO_ADVANCE_MS = 12000;

type MatTone = 'darkroom' | 'paper';
const MAT_TONES: ReadonlyArray<{ id: MatTone; label: string }> = [
  { id: 'darkroom', label: '暗房深色' },
  { id: 'paper', label: '相纸浅色' },
];

/** 复用歌词分享卡片的 OKLCH 取色引擎，从当前照片动态推导和谐的暗房深色 / 相纸浅色画框色板。 */
function applyDynamicFilmPalette(sceneEl: HTMLElement, imgEl: HTMLImageElement, tone: MatTone): void {
  let seed = '#a66336';
  try {
    if (imgEl.complete && imgEl.naturalWidth > 0) {
      const analysis = analyzeCover(imgEl);
      const swatch = analysis?.swatches?.[analysis.defaultIndex] ?? analysis?.swatches?.[0];
      seed = swatch?.hex || seed;
    }
  } catch {
    // 图片未就绪或解码异常时安全回退专辑焦糖棕种子色
  }
  const scheme = makeScheme(seed, 'content');
  if (tone === 'darkroom') {
    const bg = scheme.n(8);
    const barBg = scheme.n(6);
    const ink = scheme.n(92);
    const sub = withAlpha(scheme.nv(80), 0.78);
    const faint = withAlpha(scheme.nv(72), 0.5);
    const ctrlBg = withAlpha(scheme.n(14), 0.78);
    const ctrlLine = withAlpha(scheme.nv(55), 0.32);
    const accent = scheme.p(74);
    sceneEl.style.setProperty('--film-mat-bg', bg);
    sceneEl.style.setProperty('--film-mat-ink', ink);
    sceneEl.style.setProperty('--film-mat-sub', sub);
    sceneEl.style.setProperty('--film-mat-faint', faint);
    sceneEl.style.setProperty('--film-ctrl-bg', ctrlBg);
    sceneEl.style.setProperty('--film-ctrl-line', ctrlLine);
    sceneEl.style.setProperty('--film-accent', accent);
    // 同步写入顶栏/底栏暗房沉浸色变量，并同步 Windows 原生标题栏窗口按钮（— □ ×）配色
    document.documentElement.style.setProperty('--film-shell-bg', barBg);
    document.documentElement.style.setProperty('--film-shell-text', ink);
    document.documentElement.style.setProperty('--film-shell-muted', sub);
    document.documentElement.style.setProperty('--film-shell-line', ctrlLine);
    document.documentElement.style.setProperty('--film-shell-accent', accent);
    void window.appearance?.setColors(barBg, ink).catch(() => {});
  } else {
    const bg = scheme.n(94);
    const ink = scheme.n(14);
    const sub = withAlpha(scheme.nv(32), 0.78);
    const faint = withAlpha(scheme.nv(42), 0.56);
    const ctrlBg = withAlpha(scheme.n(97), 0.86);
    const ctrlLine = withAlpha(scheme.nv(55), 0.34);
    const accent = scheme.p(44);
    sceneEl.style.setProperty('--film-mat-bg', bg);
    sceneEl.style.setProperty('--film-mat-ink', ink);
    sceneEl.style.setProperty('--film-mat-sub', sub);
    sceneEl.style.setProperty('--film-mat-faint', faint);
    sceneEl.style.setProperty('--film-ctrl-bg', ctrlBg);
    sceneEl.style.setProperty('--film-ctrl-line', ctrlLine);
    sceneEl.style.setProperty('--film-accent', accent);
    clearFilmShellPalette();
  }
}

/** 离开暗房深色模式或关闭胶片放映时，清除顶栏与底栏的临时暗房色变量，并恢复 Windows 原生标题栏配色。 */
function clearFilmShellPalette(): void {
  const root = document.documentElement;
  if (!root?.style) return;
  for (const key of ['--film-shell-bg', '--film-shell-text', '--film-shell-muted', '--film-shell-line', '--film-shell-accent']) {
    root.style.removeProperty(key);
  }
  const style = getComputedStyle(root);
  const bg = style.getPropertyValue('--bg').trim();
  const text = style.getPropertyValue('--text').trim();
  if (bg && text) void window.appearance?.setColors(bg, text).catch(() => {});
}

let opened = false;

/** 读取用户保存在本地的 Super 8 胶片相片列表。 */
function loadFilmPhotos(): FilmPhotoEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (item): item is FilmPhotoEntry =>
        Boolean(item && typeof item.src === 'string' && item.src.startsWith('data:image/')),
    );
  } catch {
    return [];
  }
}

/** 持久化胶片相片（若超容量则保留最近导入的帧，保证不报错中断）。 */
function saveFilmPhotos(list: FilmPhotoEntry[]): void {
  list = list.filter(entry => !entry.packId);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_PHOTOS)));
  } catch {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-6)));
    } catch {
      // 忽略受限存储环境错误
    }
  }
}

/** 将用户选择的本地照片等比压缩为轻量化 JPEG DataURL（宽 ≤ 1600px），兼顾暗墙画质与体积。 */
function compressFilmPhoto(file: File, indexOffset: number): Promise<FilmPhotoEntry | null> {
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
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const src = canvas.toDataURL('image/jpeg', 0.84);
        const title = file.name.replace(/\.[^.]+$/, '').trim() || t('未命名胶片');
        const code = `${String(14 + (indexOffset % 24)).padStart(2, '0')}A`;
        resolve({ src, title, code });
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

/** 根据当前播放时间检索正在唱的日文/中文/罗马音歌词行。 */
function activeLyricAt(data: Lyrics, now: number): { jp: string; zh: string; romaji: string } {
  const originals = data.tracks.original
    .filter((line): line is { time: number; text: string } => line.time !== null && line.text.trim().length > 0)
    .sort((a, b) => a.time - b.time);
  if (!originals.length) return { jp: '', zh: '', romaji: '' };

  let cur = originals[0];
  for (const line of originals) {
    if (line.time + data.offset / 1000 <= now + 0.08) cur = line;
    else break;
  }
  const zh =
    data.tracks.translation
      .find(item => item.time !== null && Math.abs(item.time - cur.time) < 0.35)
      ?.text.trim() ?? '';
  const romaji =
    data.tracks.romaji
      .find(item => item.time !== null && Math.abs(item.time - cur.time) < 0.35)
      ?.text.trim() ?? '';
  return { jp: cur.text.trim(), zh, romaji };
}

/** 清洗歌名，供空片门或副注记展示。 */
function cleanTrackName(raw: string): string {
  const split = raw.indexOf(' - ');
  const base = split > 0 ? raw.slice(split + 3) : raw;
  return base.replace(/\.[^.]+$/, '').trim() || raw;
}

/**
 * 挂载「败犬不配得到安可」主题专属的 Super 8 暗墙胶片放映机沉浸场景：
 * - 4:3 老式弧角片门 + 左侧单齿孔暗影 + 极轻 18fps 机械片门微颤 + 漂浮微尘与偶发划痕；
 * - 彻底零土味缓慢放大，切图采用真实机械过片（短暂黑场 + 过曝白闪 + 0.35s 光学手动对焦）；
 * - 右侧暗墙留白处以竖排字幕实时同步当前歌曲歌词，完全不遮挡画面。
 */
export function mountFilmProjectorScene(
  host: HTMLElement,
  player: Player,
  getLyrics: () => Lyrics,
): () => void {
  if (document.documentElement?.dataset?.theme !== 'makeinu') return () => {};

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'film-scene-toggle quiet';
  button.textContent = t('胶片放映');
  button.setAttribute('aria-pressed', 'false');
  host.append(button);

  let scene: HTMLElement | null = null;
  let rafId = 0;
  let autoTimer: number | null = null;
  let photos: FilmPhotoEntry[] = loadFilmPhotos();
  let currentIndex = 0;
  let autoAdvance = localStorage.getItem(AUTO_ADVANCE_KEY) !== 'false';
  let matTone: MatTone = (localStorage.getItem(MAT_TONE_KEY) as MatTone) || 'darkroom';
  if (!MAT_TONES.some(m => m.id === matTone)) matTone = 'darkroom';
  let lastLyricKey = '';

  const stopAutoTimer = () => {
    if (autoTimer !== null) {
      window.clearInterval(autoTimer);
      autoTimer = null;
    }
  };

  const close = () => {
    stopAutoTimer();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    clearFilmShellPalette();
    scene?.remove();
    scene = null;
    lastLyricKey = '';
    button.setAttribute('aria-pressed', 'false');
    button.textContent = t('胶片放映');
  };

  const show = () => {
    if (!player.current) return;
    photos = loadFilmPhotos();
    if (currentIndex >= photos.length) currentIndex = 0;

    scene = document.createElement('div');
    scene.className = 'film-scene';
    scene.dataset.mat = matTone;

    const wallTexture = document.createElement('div');
    wallTexture.className = 'film-wall-texture';

    const dustCanvas = document.createElement('canvas');
    dustCanvas.className = 'film-dust-canvas';
    dustCanvas.setAttribute('aria-hidden', 'true');

    // 居中摄影画册式主舞台：上方居中胶片画幅，正下方宽留白处落一行拉宽字距的细明朝体歌词（参考日系摄影集构图）
    const stage = document.createElement('div');
    stage.className = 'film-stage';

    const projectorWrap = document.createElement('div');
    projectorWrap.className = 'film-s8-wrap';

    const gate = document.createElement('div');
    gate.className = 'film-s8-gate';

    const img = document.createElement('img');
    img.className = 'film-s8-img';
    img.alt = t('Super 8 放映帧');

    const vignette = document.createElement('div');
    vignette.className = 'film-s8-vignette';

    // 仅覆在相片画面上的 15fps 8mm 胶片物理质感层（原生 1:1 细银盐颗粒 + 偶发竖向划痕 + 1 帧尘点）
    const fxCanvas = document.createElement('canvas');
    fxCanvas.className = 'film-s8-fx-canvas';
    fxCanvas.setAttribute('aria-hidden', 'true');

    const emptyLeader = document.createElement('div');
    emptyLeader.className = 'film-s8-leader';
    emptyLeader.innerHTML = `<div class="film-leader-ring"><span>8mm</span></div><p>${t('胶片片门已就绪 · 点击下方「相片库」装入回忆')}</p>`;

    const shutter = document.createElement('div');
    shutter.className = 'film-s8-shutter';

    gate.append(img, vignette, fxCanvas, emptyLeader, shutter);
    projectorWrap.append(gate);

    // 正下方宽留白处的居中横排细明朝体歌词（不显示文件名等杂讯，让画面保持摄影展级纯净）
    const lyricWrap = document.createElement('div');
    lyricWrap.className = 'film-bottom-lyric';
    const jpEl = document.createElement('p');
    jpEl.className = 'film-lyric-jp';
    const zhEl = document.createElement('p');
    zhEl.className = 'film-lyric-zh';
    const roEl = document.createElement('p');
    roEl.className = 'film-lyric-romaji';
    lyricWrap.append(jpEl, zhEl, roEl);

    const frameCaption = document.createElement('div');
    frameCaption.className = 'film-frame-caption';

    stage.append(projectorWrap, lyricWrap);

    // 右上角返回播放页按钮（平时极低存在感，悬停清晰）
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'quiet film-scene-close';
    dismiss.textContent = t('返回播放页');
    dismiss.onclick = () => {
      opened = false;
      close();
    };

    // 左下角轻巧控制条：相片库（管理/单选/单删/追加导入）/ 过片 / 自动走片 / 画框 / 译 / 音
    const controls = document.createElement('div');
    controls.className = 'film-scene-controls';

    const libraryBtn = document.createElement('button');
    libraryBtn.type = 'button';
    libraryBtn.className = 'film-ctrl';

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'film-ctrl';
    nextBtn.textContent = t('过片 →');

    const autoBtn = document.createElement('button');
    autoBtn.type = 'button';
    autoBtn.className = 'film-ctrl';

    const matBtn = document.createElement('button');
    matBtn.type = 'button';
    matBtn.className = 'film-ctrl';

    const zhBtn = document.createElement('button');
    zhBtn.type = 'button';
    zhBtn.className = 'film-ctrl';

    const roBtn = document.createElement('button');
    roBtn.type = 'button';
    roBtn.className = 'film-ctrl';

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.multiple = true;
    fileInput.hidden = true;

    // 胶片相片库弹窗（仅限負け犬主题：支持网格预览、点击单张切换、单张删除、追加导入与清空）
    const libraryOverlay = document.createElement('div');
    libraryOverlay.className = 'film-library-overlay';
    libraryOverlay.hidden = true;

    const libraryPanel = document.createElement('div');
    libraryPanel.className = 'film-library-panel';
    libraryPanel.setAttribute('role', 'dialog');
    libraryPanel.setAttribute('aria-label', t('胶片相片库'));

    const libHead = document.createElement('div');
    libHead.className = 'film-library-head';
    const libTitleWrap = document.createElement('div');
    const libKicker = document.createElement('span');
    libKicker.className = 'film-library-kicker';
    libKicker.textContent = 'REEL ARCHIVE · 8MM';
    const libTitle = document.createElement('h3');
    libTitle.className = 'film-library-title';
    libTitle.textContent = t('胶片相片库');
    libTitleWrap.append(libKicker, libTitle);

    const libActions = document.createElement('div');
    libActions.className = 'film-library-actions';
    const libCount = document.createElement('span');
    libCount.className = 'film-library-count';
    const libAddBtn = document.createElement('button');
    libAddBtn.type = 'button';
    libAddBtn.className = 'film-ctrl is-accent';
    libAddBtn.textContent = `＋ ${t('添加相片')}`;
    const libClearBtn = document.createElement('button');
    libClearBtn.type = 'button';
    libClearBtn.className = 'film-ctrl';
    libClearBtn.textContent = t('清空全部');
    const libCloseBtn = document.createElement('button');
    libCloseBtn.type = 'button';
    libCloseBtn.className = 'film-ctrl';
    libCloseBtn.textContent = t('关闭');
    const packApi = window.filmPack;
    const libInstallPack = document.createElement('button');
    libInstallPack.type = 'button';
    libInstallPack.className = 'film-ctrl';
    libInstallPack.textContent = visualCopy('安装图包', '写真パックを追加', 'Install photo pack');
    const packFeedback = document.createElement('span');
    packFeedback.className = 'film-library-count';
    packFeedback.setAttribute('role', 'status');
    libActions.append(libCount, libAddBtn);
    if (packApi) libActions.append(libInstallPack, packFeedback);
    libActions.append(libClearBtn, libCloseBtn);
    libHead.append(libTitleWrap, libActions);

    const libGrid = document.createElement('div');
    libGrid.className = 'film-library-grid';

    libraryPanel.append(libHead, libGrid);
    libraryOverlay.append(libraryPanel);

    const openLibrary = () => {
      libraryOverlay.hidden = false;
      renderLibraryGrid();
      if (packApi) void packApi.list().then(syncPackPhotos, () => {});
    };
    const closeLibrary = () => {
      libraryOverlay.hidden = true;
    };
    libraryOverlay.onclick = event => {
      if (event.target === libraryOverlay) closeLibrary();
    };
    libCloseBtn.onclick = closeLibrary;

    const syncButtons = () => {
      const hasAny = photos.length > 0;
      libraryBtn.textContent = hasAny ? `${t('相片库')} (${photos.length})` : t('相片库');
      nextBtn.hidden = photos.length <= 1;
      autoBtn.hidden = photos.length <= 1;
      libClearBtn.hidden = !hasAny;
      libCount.textContent = photos.some(entry => entry.packId) ? visualCopy('共 ' + photos.length + ' 张', photos.length + ' 枚', photos.length + ' photos') : String(photos.length) + ' / ' + String(MAX_PHOTOS);
      autoBtn.textContent = autoAdvance ? t('自动过片：开') : t('自动过片：关');
      autoBtn.setAttribute('aria-pressed', String(autoAdvance));
      const toneMeta = MAT_TONES.find(m => m.id === matTone) ?? MAT_TONES[0];
      matBtn.textContent = `${t('画框：')}${t(toneMeta.label)}`;
      const zhOn = localStorage.getItem('lyrics-translation') === 'true';
      zhBtn.textContent = zhOn ? t('译：开') : t('译：关');
      zhBtn.setAttribute('aria-pressed', String(zhOn));
      const roOn = localStorage.getItem('lyrics-romaji') === 'true';
      roBtn.textContent = roOn ? t('音：开') : t('音：关');
      roBtn.setAttribute('aria-pressed', String(roOn));
    };

    const renderLibraryGrid = () => {
      libGrid.replaceChildren();
      if (!photos.length) {
        const empty = document.createElement('div');
        empty.className = 'film-library-empty';
        empty.innerHTML = `<p>${t('相片库还没有底片，点击右上角「添加相片」装入你的回忆。')}</p>`;
        libGrid.append(empty);
        return;
      }
      photos.forEach((entry, idx) => {
        const card = document.createElement('div');
        card.className = 'film-thumb-card' + (idx === currentIndex % photos.length ? ' is-active' : '');
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.title = t('点击切换到这一帧');

        const thumb = document.createElement('img');
        thumb.loading = 'lazy';
        thumb.decoding = 'async';
        thumb.src = entry.src;
        thumb.alt = entry.title || entry.code;

        const badge = document.createElement('span');
        badge.className = 'film-thumb-code';
        badge.textContent = idx === currentIndex % photos.length ? `${entry.code} · ${t('放映中')}` : entry.code;

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'film-thumb-del';
        delBtn.textContent = '×';
        delBtn.title = t('删除这张相片');
        delBtn.setAttribute('aria-label', t('删除这张相片'));
        delBtn.onclick = event => {
          event.stopPropagation();
          if (entry.packId) hidePackPhotos([entry.packId]);
          photos.splice(idx, 1);
          if (!photos.length) {
            currentIndex = 0;
            try { localStorage.removeItem(STORAGE_KEY); } catch {}
            stopAutoTimer();
          } else {
            if (currentIndex >= photos.length) currentIndex = photos.length - 1;
            else if (idx < currentIndex) currentIndex = Math.max(0, currentIndex - 1);
            saveFilmPhotos(photos);
          }
          renderCurrentFrame(false);
          renderLibraryGrid();
        };

        const selectFrame = () => {
          currentIndex = idx;
          renderCurrentFrame(true);
          restartAutoTimer();
          renderLibraryGrid();
        };
        card.onclick = selectFrame;
        card.onkeydown = event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            selectFrame();
          }
        };

        card.append(thumb, badge, delBtn);
        libGrid.append(card);
      });
    };

    const renderCurrentFrame = (withMechanicalAdvance: boolean) => {
      const hasAny = photos.length > 0;
      img.hidden = !hasAny;
      emptyLeader.hidden = hasAny;

      if (!hasAny) {
        frameCaption.textContent = 'SUPER 8 · 00 / 00';
        if (scene) applyDynamicFilmPalette(scene, img, matTone);
        syncButtons();
        return;
      }

      const item = photos[currentIndex % photos.length];
      const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      const applyFrame = () => {
        img.onload = () => {
          if (scene?.isConnected) applyDynamicFilmPalette(scene, img, matTone);
        };
        if (item.packId) img.crossOrigin = 'anonymous';
        else img.removeAttribute('crossorigin');
        img.src = item.src;
        if (img.complete && img.naturalWidth > 0 && scene?.isConnected) {
          applyDynamicFilmPalette(scene, img, matTone);
        }
        frameCaption.textContent = `SUPER 8 · ${item.code} · ${String((currentIndex % photos.length) + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`;
      };

      if (withMechanicalAdvance && !reduced) {
        shutter.classList.remove('is-firing');
        void shutter.offsetWidth;
        shutter.classList.add('is-firing');
        gate.classList.add('is-focusing');
        window.setTimeout(applyFrame, 90);
        window.setTimeout(() => gate.classList.remove('is-focusing'), 190);
      } else {
        applyFrame();
      }
      syncButtons();
    };

    const restartAutoTimer = () => {
      stopAutoTimer();
      if (!autoAdvance || photos.length <= 1) return;
      autoTimer = window.setInterval(() => {
        if (!scene?.isConnected || document.hidden || player.media.paused) return;
        currentIndex = (currentIndex + 1) % photos.length;
        renderCurrentFrame(true);
      }, AUTO_ADVANCE_MS);
    };

    function syncPackPhotos(images: FilmPackImage[]) {
      if (!libraryOverlay.isConnected) return;
      const selected = photos[currentIndex]?.src;
      const hidden = packHidden();
      const entries = images.filter(entry => !hidden.has(entry.id)).map((entry, i) => ({
        src: entry.url, title: entry.title, code: 'P' + String(i + 1).padStart(2, '0'), packId: entry.id,
      }));
      if (photos.filter(entry => entry.packId).map(entry => entry.packId).join() === entries.map(entry => entry.packId).join()) return;
      photos = [...photos.filter(entry => !entry.packId), ...entries];
      currentIndex = Math.max(0, photos.findIndex(entry => entry.src === selected));
      renderCurrentFrame(false);
      restartAutoTimer();
      if (!libraryOverlay.hidden) renderLibraryGrid();
    }
    libInstallPack.onclick = async () => {
      if (!packApi) return;
      libInstallPack.disabled = true;
      try {
        const images = await packApi.install();
        if (images && libraryOverlay.isConnected) {
          syncPackPhotos(images);
          packFeedback.textContent = visualCopy('图包已就绪', '写真パックを追加済み', 'Photo pack ready');
        }
      } catch {
        packFeedback.textContent = visualCopy('无法安装图包', '写真パックを追加できません', 'Could not install photo pack');
      } finally { libInstallPack.disabled = false; }
    };
    libraryBtn.onclick = openLibrary;
    libAddBtn.onclick = () => {
      fileInput.value = '';
      fileInput.click();
    };
    fileInput.onchange = async () => {
      const files = Array.from(fileInput.files ?? []).filter(f => f.type.startsWith('image/'));
      if (!files.length) return;
      const baseOffset = photos.length;
      const compressed = (
        await Promise.all(files.slice(0, MAX_PHOTOS).map((f, i) => compressFilmPhoto(f, baseOffset + i)))
      ).filter((item): item is FilmPhotoEntry => Boolean(item));
      if (!compressed.length) return;
      photos = [
        ...[...compressed, ...photos.filter(entry => !entry.packId)].slice(0, MAX_PHOTOS),
        ...photos.filter(entry => entry.packId),
      ];
      saveFilmPhotos(photos);
      currentIndex = 0;
      renderCurrentFrame(true);
      restartAutoTimer();
      if (!libraryOverlay.hidden) renderLibraryGrid();
    };

    nextBtn.onclick = () => {
      if (photos.length <= 1) return;
      currentIndex = (currentIndex + 1) % photos.length;
      renderCurrentFrame(true);
      restartAutoTimer();
    };

    // 点击片门画面：有图则过片下一帧，空片门则直接打开相片库
    gate.onclick = () => {
      if (photos.length > 1) {
        currentIndex = (currentIndex + 1) % photos.length;
        renderCurrentFrame(true);
        restartAutoTimer();
      } else if (!photos.length) {
        openLibrary();
      }
    };

    autoBtn.onclick = () => {
      autoAdvance = !autoAdvance;
      localStorage.setItem(AUTO_ADVANCE_KEY, String(autoAdvance));
      syncButtons();
      restartAutoTimer();
    };

    matBtn.onclick = () => {
      const idx = MAT_TONES.findIndex(m => m.id === matTone);
      matTone = MAT_TONES[(idx + 1) % MAT_TONES.length].id;
      localStorage.setItem(MAT_TONE_KEY, matTone);
      if (scene) {
        scene.dataset.mat = matTone;
        applyDynamicFilmPalette(scene, img, matTone);
      }
      syncButtons();
    };

    libClearBtn.onclick = () => {
      hidePackPhotos(photos.flatMap(entry => entry.packId ? [entry.packId] : []));
      photos = [];
      currentIndex = 0;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
      stopAutoTimer();
      renderCurrentFrame(false);
      renderLibraryGrid();
    };

    zhBtn.onclick = () => {
      localStorage.setItem('lyrics-translation', String(localStorage.getItem('lyrics-translation') !== 'true'));
      lastLyricKey = '';
      syncButtons();
    };

    roBtn.onclick = () => {
      localStorage.setItem('lyrics-romaji', String(localStorage.getItem('lyrics-romaji') !== 'true'));
      lastLyricKey = '';
      syncButtons();
    };

    const recordBtn = document.createElement('button');
    recordBtn.type = 'button';
    recordBtn.className = 'film-ctrl';
    recordBtn.textContent = t('录制视频');
    recordBtn.title = t('设置清晰度并将当前主题画面导出为视频');
    recordBtn.onclick = () => {
      window.dispatchEvent(new CustomEvent('scene-recorder:start', { detail: { fullSong: false } }));
    };

    controls.append(libraryBtn, nextBtn, autoBtn, matBtn, zhBtn, roBtn, recordBtn, fileInput);
    scene.append(wallTexture, dustCanvas, stage, frameCaption, dismiss, controls, libraryOverlay);
    host.append(scene);
    if (packApi) void packApi.list().then(syncPackPhotos, () => {});

    button.setAttribute('aria-pressed', 'true');
    button.textContent = t('关闭胶片');

    renderCurrentFrame(false);
    restartAutoTimer();

    // 轻量投影光束微尘 + 15fps 8mm 相片银盐细颗粒/偶发竖向细划痕/1帧尘点 + 实时歌词同步
    const ctx = dustCanvas.getContext('2d');
    const fxCtx = fxCanvas.getContext('2d');
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dust = Array.from({ length: 18 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.2,
      vx: (Math.random() - 0.5) * 0.0002,
      vy: -0.00012 - Math.random() * 0.00016,
      a: 0.12 + Math.random() * 0.24,
    }));

    // 预生成 256×256 原生 1:1 极细银盐噪点切片，每帧随机平移平铺（细腻不结块且几乎零 CPU 占用）
    let grainPattern: CanvasPattern | null = null;
    if (fxCtx) {
      const grainTile = document.createElement('canvas');
      grainTile.width = 256;
      grainTile.height = 256;
      const gCtx = grainTile.getContext('2d');
      if (gCtx) {
        const tileImg = gCtx.createImageData(256, 256);
        for (let i = 0; i < tileImg.data.length; i += 4) {
          const v = Math.random() * 255;
          tileImg.data[i] = v;
          tileImg.data[i + 1] = v * 0.96;
          tileImg.data[i + 2] = v * 0.9;
          tileImg.data[i + 3] = Math.random() < 0.36 ? 18 : 0;
        }
        gCtx.putImageData(tileImg, 0, 0);
        grainPattern = fxCtx.createPattern(grainTile, 'repeat');
      }
    }

    let lastFxTick = 0;
    let scratch = { x: 0.3, life: 0, alpha: 0.18, dark: false };

    const tick = (frameNow: number) => {
      if (!scene?.isConnected) return;
      // 同步当前句歌词到画框正下方居中细明朝字幕
      const now = player.media.currentTime || 0;
      const showZh = localStorage.getItem('lyrics-translation') === 'true';
      const showRo = localStorage.getItem('lyrics-romaji') === 'true';
      const cur = activeLyricAt(getLyrics(), now);
      const key = `${cur.jp}|${showZh ? cur.zh : ''}|${showRo ? cur.romaji : ''}`;
      if (key !== lastLyricKey) {
        lastLyricKey = key;
        jpEl.textContent = cur.jp || cleanTrackName(player.current?.name ?? '');
        zhEl.textContent = showZh ? cur.zh : '';
        zhEl.hidden = !showZh || !cur.zh;
        roEl.textContent = showRo ? cur.romaji : '';
        roEl.hidden = !showRo || !cur.romaji;
      }

      if (!reduced && !document.hidden) {
        // 外围暗房极轻漂浮微尘
        if (ctx) {
          const w = dustCanvas.clientWidth || 1000;
          const h = dustCanvas.clientHeight || 560;
          if (dustCanvas.width !== w || dustCanvas.height !== h) {
            dustCanvas.width = w;
            dustCanvas.height = h;
          }
          ctx.clearRect(0, 0, w, h);
          for (const d of dust) {
            d.x = (d.x + d.vx + 1) % 1;
            d.y = (d.y + d.vy + 1) % 1;
            ctx.fillStyle = `rgba(255, 236, 202, ${d.a})`;
            ctx.beginPath();
            ctx.arc(d.x * w, d.y * h, d.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 相片画幅专属：15fps 8mm 细腻银盐颗粒 + 偶发竖向细划痕 + 1 帧灰尘毛丝
        if (fxCtx && photos.length > 0 && frameNow - lastFxTick >= 66) {
          lastFxTick = frameNow;
          const fw = fxCanvas.clientWidth || 640;
          const fh = fxCanvas.clientHeight || 480;
          if (fxCanvas.width !== fw || fxCanvas.height !== fh) {
            fxCanvas.width = fw;
            fxCanvas.height = fh;
          }
          fxCtx.clearRect(0, 0, fw, fh);

          if (grainPattern) {
            fxCtx.save();
            fxCtx.globalAlpha = 0.72;
            const ox = Math.floor(Math.random() * 256);
            const oy = Math.floor(Math.random() * 256);
            fxCtx.translate(-ox, -oy);
            fxCtx.fillStyle = grainPattern;
            fxCtx.fillRect(ox, oy, fw, fh);
            fxCtx.restore();
          }

          if (scratch.life <= 0 && Math.random() < 0.16) {
            scratch = {
              x: 0.08 + Math.random() * 0.84,
              life: 2 + Math.floor(Math.random() * 4),
              alpha: 0.14 + Math.random() * 0.18,
              dark: Math.random() < 0.35,
            };
          }
          if (scratch.life > 0) {
            scratch.life--;
            scratch.x += (Math.random() - 0.5) * 0.004;
            const sx = scratch.x * fw;
            fxCtx.strokeStyle = scratch.dark
              ? `rgba(18, 14, 12, ${scratch.alpha})`
              : `rgba(255, 244, 222, ${scratch.alpha})`;
            fxCtx.lineWidth = 0.85;
            fxCtx.beginPath();
            fxCtx.moveTo(sx, 0);
            fxCtx.lineTo(sx + (Math.random() - 0.5) * 2.5, fh);
            fxCtx.stroke();
          }

          if (Math.random() < 0.18) {
            const dx = (0.08 + Math.random() * 0.84) * fw;
            const dy = (0.08 + Math.random() * 0.84) * fh;
            fxCtx.fillStyle = Math.random() < 0.5 ? 'rgba(255, 246, 226, 0.34)' : 'rgba(15, 12, 10, 0.36)';
            fxCtx.beginPath();
            fxCtx.arc(dx, dy, 0.8 + Math.random() * 1.3, 0, Math.PI * 2);
            fxCtx.fill();
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  };

  button.onclick = () => {
    opened = !scene;
    if (scene) close();
    else show();
  };

  if (opened) show();
  return close;
}
