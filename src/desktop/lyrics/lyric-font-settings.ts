import { t } from '../localization/i18n.js';

const fonts = [
  ['original', '原文字号', 22],
  ['translation', '翻译字号', 18],
  ['romaji', '罗马音字号', 18],
] as const;

const BOLD_STORAGE_KEY = 'lyric-font-bold';
const BOLD_MIN = 0;
const BOLD_MAX = 2.4;

/** 读取持久化的歌词字体加粗厚度（0 ~ 2.4 px），用于全局歌词与《逃亡》题字同步。 */
export function readLyricBoldPx(): number {
  try {
    const raw = Number(localStorage.getItem(BOLD_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= BOLD_MIN && raw <= BOLD_MAX) {
      return Math.round(raw * 10) / 10;
    }
  } catch { /* ignore storage errors */ }
  return 0;
}

/** 写入并全局广播歌词字体加粗厚度，实时同步到播放页、预览与《逃亡》题字。 */
export function setLyricBoldPx(px: number): number {
  const clamped = Number.isFinite(px)
    ? Math.round(Math.max(BOLD_MIN, Math.min(BOLD_MAX, px)) * 10) / 10
    : 0;
  try {
    localStorage.setItem(BOLD_STORAGE_KEY, String(clamped));
  } catch { /* ignore storage errors */ }
  document.documentElement.style.setProperty('--lyric-font-bold', `${clamped}px`);
  window.dispatchEvent(new CustomEvent('lyric-font-bold-changed', { detail: { px: clamped } }));
  return clamped;
}

export function applyLyricFonts() {
  for (const [key, , base] of fonts) {
    const saved = Number(localStorage.getItem('lyric-font-' + key));
    document.documentElement.style.setProperty('--lyric-font-' + key, (saved >= 12 && saved <= 48 ? saved : base) + 'px');
  }
  document.documentElement.style.setProperty('--lyric-font-bold', `${readLyricBoldPx()}px`);
}

export function mountLyricFontSettings(host: HTMLElement) {
  const block = document.createElement('div');
  for (const [key, label, base] of fonts) {
    const row = document.createElement('label');
    row.className = 'setting';
    const text = document.createElement('span');
    text.textContent = t(label);
    const controls = document.createElement('span');
    controls.className = 'lyric-font-control';
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '12';
    input.max = '48';
    input.step = '1';
    input.setAttribute('aria-label', t(label));
    const saved = Number(localStorage.getItem('lyric-font-' + key));
    input.value = String(saved >= 12 && saved <= 48 ? saved : base);
    const output = document.createElement('output');
    output.textContent = input.value + ' px';
    input.oninput = () => {
      localStorage.setItem('lyric-font-' + key, input.value);
      output.textContent = input.value + ' px';
      applyLyricFonts();
    };
    controls.append(input, output);
    row.append(text, controls);
    block.append(row);
  }

  // 歌词字体加粗厚度调节（同色光学加粗，兼容单字重日文字体，并同步到《逃亡》标题与歌词）
  const boldRow = document.createElement('label');
  boldRow.className = 'setting';
  const boldText = document.createElement('span');
  boldText.textContent = t('字体加粗厚度');
  const boldControls = document.createElement('span');
  boldControls.className = 'lyric-font-control';
  const boldInput = document.createElement('input');
  boldInput.type = 'range';
  boldInput.min = String(BOLD_MIN);
  boldInput.max = String(BOLD_MAX);
  boldInput.step = '0.1';
  boldInput.setAttribute('aria-label', t('字体加粗厚度'));
  const initialBold = readLyricBoldPx();
  boldInput.value = String(initialBold);
  const boldOutput = document.createElement('output');
  boldOutput.textContent = `${initialBold.toFixed(1)} px`;
  boldInput.oninput = () => {
    const next = setLyricBoldPx(Number(boldInput.value));
    boldOutput.textContent = `${next.toFixed(1)} px`;
  };
  const onExternalBold = (e: Event) => {
    if (!boldInput.isConnected) {
      window.removeEventListener('lyric-font-bold-changed', onExternalBold);
      return;
    }
    const px = Number((e as CustomEvent<{ px?: number }>).detail?.px);
    if (Number.isFinite(px)) {
      boldInput.value = String(px);
      boldOutput.textContent = `${px.toFixed(1)} px`;
    }
  };
  window.addEventListener('lyric-font-bold-changed', onExternalBold);
  boldControls.append(boldInput, boldOutput);
  boldRow.append(boldText, boldControls);
  block.append(boldRow);

  host.append(block);
}
