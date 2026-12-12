import {t} from '../localization/i18n.js';

const IMAGE_KEY = 'seek-thumb-image';
const SHAPE_KEY = 'seek-thumb-shape'; // 'badge'（圆形徽章） | 'sticker'（自由透明贴纸）
const SIZE_KEY = 'seek-thumb-size';   // '20' | '26' | '32'
const PRESET_KEY = 'seek-thumb-preset';

type ThumbShape = 'badge' | 'sticker' | 'mark';

/** 将内联 SVG 编码为 data URL，用于内置夜鹿意象滑块预设。 */
function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** 官方夜鹿月牙之眼 SVG（配合 CSS mask 自动适配所有浅色/深色主题的文字色）。 */
const OFFICIAL_YORUSHIKA_MARK_URL = svgDataUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 206.27 138.26" fill="#000"><path d="M103.14,0c-36.23,0-65.7,31-65.7,69.13s29.47,69.13,65.7,69.13,65.7-31,65.7-69.13S139.36,0,103.14,0Zm0,134.66C68.9,134.66,41,105.27,41,69.13S68.89,3.61,103.14,3.61s62.1,29.39,62.1,65.52S137.37,134.66,103.14,134.66Z"/><path d="M193.88,51.43a161.47,161.47,0,0,0-13-13.79,143.28,143.28,0,0,0-16.1-13.06,72.33,72.33,0,0,1,0,88,142.18,142.18,0,0,0,16.1-13.06,161.08,161.08,0,0,0,13-13.77,146.16,146.16,0,0,0,12.41-17.16A143.4,143.4,0,0,0,193.88,51.43Z"/><path d="M41.77,24.21c-1.11.77-2.24,1.56-3.36,2.4a143.35,143.35,0,0,0-13,10.87,160.47,160.47,0,0,0-13,13.84A144.38,144.38,0,0,0,0,68.57,144.89,144.89,0,0,0,12.4,85.8a160.85,160.85,0,0,0,13,13.86,142.24,142.24,0,0,0,13,10.87c1.1.84,2.22,1.63,3.34,2.39a72.42,72.42,0,0,1,0-88.71Z"/><path d="M109.27,22a78.54,78.54,0,0,0-2-7.89,57.33,57.33,0,0,0-2.34-6.51c-.14-.34-.3-.69-.45-1l-.06-.15-.1-.2-.39-.57-.79-1.14-.88,1.23-.32.48-.09.2-.07.16c-.15.33-.31.68-.45,1A57.49,57.49,0,0,0,99,14.07,76.34,76.34,0,0,0,97,22a87.13,87.13,0,0,0-1.15,31.13l0,.37a83.51,83.51,0,0,0,2.84,15.76,44.55,44.55,0,0,1,1.6,15.58,47.49,47.49,0,0,1-2,9,64.34,64.34,0,0,0-1.68,6.7,32.42,32.42,0,0,0-.4,7.93,69.4,69.4,0,0,0,.79,7.88,52.26,52.26,0,0,0,4.2,14.42c.16.35.33.69.5,1l.07.14.1.22.14.24.28.43.73,1,0,0,0,0,.82-1.08.22-.37.13-.24a2,2,0,0,0,.1-.21l.08-.15c.17-.34.33-.68.5-1a52.6,52.6,0,0,0,4.2-14.42,72.19,72.19,0,0,0,.79-7.89,32.31,32.31,0,0,0-.4-7.92,66.72,66.72,0,0,0-1.67-6.69,46.68,46.68,0,0,1-2-9,44.86,44.86,0,0,1,1.59-15.59,84.34,84.34,0,0,0,2.85-15.76l0-.39a103.65,103.65,0,0,0,.84-15.35A103.07,103.07,0,0,0,109.27,22Z"/></svg>'
);

const PRESETS: ReadonlyArray<{ id: string; label: string; url: string; shape: ThumbShape }> = [
  {
    id: 'eye',
    label: '夜鹿徽标',
    shape: 'mark',
    url: OFFICIAL_YORUSHIKA_MARK_URL,
  },
  {
    id: 'petal',
    label: '春樱花瓣',
    shape: 'sticker',
    url: svgDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M32 6C44 16 52 28 48 42c-3 10-11 15-16 16-5-1-13-6-16-16C12 28 20 16 32 6z" fill="#e7a6b4" stroke="#b86b7d" stroke-width="2.6"/><path d="M32 6c-3 5-3 9 0 13 3-4 3-8 0-13z" fill="#fdf5f7"/></svg>'),
  },
  {
    id: 'moon',
    label: '新月',
    shape: 'sticker',
    url: svgDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M42 10A22 22 0 1 0 54 44 17 17 0 1 1 42 10z" fill="#e9cf89" stroke="#8a6d3b" stroke-width="2.6" stroke-linejoin="round"/></svg>'),
  },
  {
    id: 'vinyl',
    label: '黑胶',
    shape: 'badge',
    url: svgDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#232220"/><circle cx="32" cy="32" r="22" fill="none" stroke="#44413c" stroke-width="1.5"/><circle cx="32" cy="32" r="15" fill="none" stroke="#44413c" stroke-width="1.5"/><circle cx="32" cy="32" r="9.5" fill="#c95b54"/><circle cx="32" cy="32" r="2.6" fill="#f7f4ef"/></svg>'),
  },
];

function currentShape(): ThumbShape {
  const saved = localStorage.getItem(SHAPE_KEY);
  if (saved === 'sticker' || saved === 'mark') return saved;
  return 'badge';
}

function currentSize(): string {
  const saved = localStorage.getItem(SIZE_KEY);
  return saved === '20' || saved === '26' || saved === '32' ? saved : '26';
}

/** 检测图片是否自带透明通道（如透明底 PNG 贴纸），用于自动匹配最佳裁切模式。 */
function detectHasAlpha(ctx: CanvasRenderingContext2D, size: number): boolean {
  const data = ctx.getImageData(0, 0, size, size).data;
  let transparent = 0;
  // 抽样检查像素透明度
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] < 240) transparent++;
  }
  return transparent > 12;
}

/** 将用户上传的图片处理为 128x128 居中裁切图（方图用 cover 铺满，透明贴纸用 contain 保留完整轮廓）。 */
function renderThumbDataUrl(image: HTMLImageElement, mode: ThumbShape): string {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('无法处理图片');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const scale =
    mode === 'badge'
      ? Math.max(size / image.naturalWidth, size / image.naturalHeight)
      : Math.min((size - 8) / image.naturalWidth, (size - 8) / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
  return canvas.toDataURL('image/png');
}

export function applySeekAppearance() {
  // 若之前选过旧版手绘「夜鹿之眼」预设，自动平滑迁移为官方夜鹿徽标 SVG
  if (localStorage.getItem(PRESET_KEY) === 'eye' && localStorage.getItem(SHAPE_KEY) !== 'mark') {
    localStorage.setItem(IMAGE_KEY, OFFICIAL_YORUSHIKA_MARK_URL);
    localStorage.setItem(SHAPE_KEY, 'mark');
  }
  const image = localStorage.getItem(IMAGE_KEY);
  const shape = currentShape();
  const size = currentSize();
  const seek = document.getElementById('seek');
  if (!seek) return;
  seek.classList.toggle('custom-seek-thumb', !!image);
  seek.classList.toggle('is-thumb-badge', !!image && shape === 'badge');
  seek.classList.toggle('is-thumb-sticker', !!image && shape === 'sticker');
  seek.classList.toggle('is-thumb-mark', !!image && shape === 'mark');
  seek.style.setProperty('--seek-thumb-size', `${size}px`);
  if (image) {
    seek.style.setProperty('--seek-thumb-image', `url("${image}")`);
  } else {
    seek.style.removeProperty('--seek-thumb-image');
  }
}

export function mountSeekAppearance(host: HTMLElement) {
  const section = document.createElement('div');
  section.className = 'setting setting-seek-thumb';

  const label = document.createElement('span');
  label.textContent = t('进度滑块图案');
  const hint = document.createElement('small');
  hint.textContent = t('方图会自动裁为圆形徽章，透明 PNG 可切为自由贴纸；仅保存在本机。');
  label.append(hint);

  const panel = document.createElement('div');
  panel.className = 'seek-thumb-panel';

  // 1. 实时效果预览条（所见即所得）
  const previewWrap = document.createElement('div');
  previewWrap.className = 'seek-thumb-preview';
  const previewTrack = document.createElement('div');
  previewTrack.className = 'seek-thumb-preview-track';
  const previewFill = document.createElement('div');
  previewFill.className = 'seek-thumb-preview-fill';
  const previewThumb = document.createElement('span');
  previewThumb.className = 'seek-thumb-preview-dot';
  previewTrack.append(previewFill, previewThumb);
  previewWrap.append(previewTrack);

  // 2. 内置夜鹿意象预设
  const presetRow = document.createElement('div');
  presetRow.className = 'seek-thumb-presets';
  const presetButtons = new Map<string, HTMLButtonElement>();

  const defaultBtn = document.createElement('button');
  defaultBtn.type = 'button';
  defaultBtn.className = 'seek-preset-btn';
  defaultBtn.textContent = t('默认圆点');
  presetButtons.set('default', defaultBtn);
  presetRow.append(defaultBtn);

  for (const preset of PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seek-preset-btn';
    if (preset.shape === 'mark') {
      const iconMark = document.createElement('span');
      iconMark.className = 'seek-preset-mark';
      iconMark.style.setProperty('--seek-thumb-image', `url("${preset.url}")`);
      btn.append(iconMark);
    } else {
      const img = document.createElement('img');
      img.src = preset.url;
      img.alt = '';
      btn.append(img);
    }
    const text = document.createElement('span');
    text.textContent = t(preset.label);
    btn.append(text);
    presetButtons.set(preset.id, btn);
    presetRow.append(btn);
  }

  // 3. 自定义上传 + 形状（圆形徽章 / 透明贴纸）+ 尺寸选择
  const actions = document.createElement('div');
  actions.className = 'seek-image-actions';

  const upload = document.createElement('button');
  upload.type = 'button';
  upload.className = 'quiet';
  upload.textContent = t('上传自定义图片');

  const shapeGroup = document.createElement('div');
  shapeGroup.className = 'seek-thumb-segmented';
  shapeGroup.setAttribute('role', 'group');
  shapeGroup.setAttribute('aria-label', t('滑块裁切样式'));
  const badgeBtn = document.createElement('button');
  badgeBtn.type = 'button';
  badgeBtn.textContent = t('圆形徽章');
  const stickerBtn = document.createElement('button');
  stickerBtn.type = 'button';
  stickerBtn.textContent = t('透明贴纸');
  shapeGroup.append(badgeBtn, stickerBtn);

  const sizeGroup = document.createElement('div');
  sizeGroup.className = 'seek-thumb-segmented';
  sizeGroup.setAttribute('role', 'group');
  sizeGroup.setAttribute('aria-label', t('滑块尺寸'));
  const sizeButtons: Array<[string, HTMLButtonElement]> = [
    ['20', document.createElement('button')],
    ['26', document.createElement('button')],
    ['32', document.createElement('button')],
  ];
  const sizeLabels: Record<string, string> = { '20': '小', '26': '中', '32': '大' };
  for (const [val, btn] of sizeButtons) {
    btn.type = 'button';
    btn.textContent = t(sizeLabels[val]);
    sizeGroup.append(btn);
  }

  const status = document.createElement('small');
  status.setAttribute('role', 'status');

  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/png,image/jpeg,image/webp';
  input.hidden = true;

  const syncUi = () => {
    const image = localStorage.getItem(IMAGE_KEY);
    const shape = currentShape();
    const size = currentSize();
    const activePreset = !image ? 'default' : (localStorage.getItem(PRESET_KEY) || 'custom');

    for (const [id, btn] of presetButtons) {
      btn.setAttribute('aria-pressed', String(id === activePreset));
    }
    badgeBtn.setAttribute('aria-pressed', String(shape === 'badge'));
    stickerBtn.setAttribute('aria-pressed', String(shape === 'sticker'));
    shapeGroup.hidden = !image || shape === 'mark';
    sizeGroup.hidden = !image;
    for (const [val, btn] of sizeButtons) {
      btn.setAttribute('aria-pressed', String(val === size));
    }

    previewThumb.classList.toggle('is-custom', !!image);
    previewThumb.classList.toggle('is-badge', !!image && shape === 'badge');
    previewThumb.classList.toggle('is-sticker', !!image && shape === 'sticker');
    previewThumb.classList.toggle('is-mark', !!image && shape === 'mark');
    previewThumb.style.setProperty('--seek-thumb-size', `${size}px`);
    if (image) {
      previewThumb.style.setProperty('--seek-thumb-image', `url("${image}")`);
      previewThumb.style.backgroundImage = shape === 'mark' ? '' : `url("${image}")`;
    } else {
      previewThumb.style.removeProperty('--seek-thumb-image');
      previewThumb.style.backgroundImage = '';
    }
    applySeekAppearance();
  };

  defaultBtn.onclick = () => {
    localStorage.removeItem(IMAGE_KEY);
    localStorage.removeItem(PRESET_KEY);
    status.textContent = t('已恢复默认圆点');
    syncUi();
  };

  for (const preset of PRESETS) {
    presetButtons.get(preset.id)!.onclick = () => {
      localStorage.setItem(IMAGE_KEY, preset.url);
      localStorage.setItem(SHAPE_KEY, preset.shape);
      localStorage.setItem(PRESET_KEY, preset.id);
      status.textContent = `${t('已应用')}「${t(preset.label)}」`;
      syncUi();
    };
  }

  badgeBtn.onclick = () => {
    localStorage.setItem(SHAPE_KEY, 'badge');
    status.textContent = t('已切换为圆形徽章样式');
    syncUi();
  };
  stickerBtn.onclick = () => {
    localStorage.setItem(SHAPE_KEY, 'sticker');
    status.textContent = t('已切换为透明贴纸样式');
    syncUi();
  };

  for (const [val, btn] of sizeButtons) {
    btn.onclick = () => {
      localStorage.setItem(SIZE_KEY, val);
      syncUi();
    };
  }

  upload.onclick = () => input.click();
  input.onchange = () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      status.textContent = t('请选择 10 MB 以内的 PNG、JPEG 或 WebP 图片');
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        // 先探查原图是否自带透明通道：透明贴纸自动保留轮廓，普通方图自动居中裁成圆形徽章
        const probe = document.createElement('canvas');
        probe.width = probe.height = 64;
        const pCtx = probe.getContext('2d');
        if (!pCtx) throw Error('无法处理图片');
        pCtx.drawImage(image, 0, 0, 64, 64);
        const autoShape: ThumbShape = detectHasAlpha(pCtx, 64) ? 'sticker' : 'badge';
        const dataUrl = renderThumbDataUrl(image, autoShape);
        localStorage.setItem(IMAGE_KEY, dataUrl);
        localStorage.setItem(SHAPE_KEY, autoShape);
        localStorage.setItem(PRESET_KEY, 'custom');
        status.textContent =
          autoShape === 'badge'
            ? t('已自动裁为圆形徽章并保存')
            : t('检测到透明背景，已按贴纸样式保存');
        syncUi();
      } catch {
        status.textContent = t('图片保存失败，请重试');
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      status.textContent = t('图片无法读取');
    };
    image.src = url;
  };

  actions.append(upload, shapeGroup, sizeGroup, input, status);
  panel.append(previewWrap, presetRow, actions);
  section.append(label, panel);
  host.append(section);
  syncUi();
}
