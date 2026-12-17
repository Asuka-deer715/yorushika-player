import {observeLyricsLayout} from './lyrics/desktop-lyrics-layout.js';
import { traditionalInterfaceText as uiTextTW } from '../../dist/browser/desktop/localization/i18n.js';
// 精简播放器与桌面歌词辅助窗口脚本：同步主窗口播放/主题状态，并修复封面更新误覆盖自定义背景图的问题
import { mountMiniBackground } from './mini-background.js';
import { mountLyricsLock } from './lyrics/desktop-lyrics-lock.js';
import { t, translateStaticUI } from '../../dist/browser/desktop/localization/i18n.js';

const isMac = navigator.platform.startsWith('Mac');
const icons = {
  previous: '<path d="m19 5-11 7 11 7ZM5 5v14"/>',
  next: '<path d="m5 5 11 7-11 7ZM19 5v14"/>',
  play: '<path d="m8 5 12 7-12 7Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="2.2"/>',
  restore: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M9 12h6M12 9v6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;

/** 将「歌手 - 歌名」拆成副标与主标题，避免精简模式重复显示固定 Yorushika 标题。 */
function splitTrackTitle(raw) {
  const clean = (raw || '').trim();
  if (!clean) return { artist: 'YORUSHIKA', title: t('选择一首，开始聆听') };
  const idx = clean.indexOf(' - ');
  if (idx > 0 && idx < clean.length - 3) {
    return { artist: clean.slice(0, idx).trim(), title: clean.slice(idx + 3).trim() };
  }
  return { artist: 'YORUSHIKA', title: clean };
}

/** 根据主题背景亮度同步浅色/深色标记，保证精简播放器在所有主题下都可读。 */
function applyThemeVars(root, theme) {
  if (!theme) return;
  for (const [key, value] of Object.entries(theme)) {
    if (value) root.style.setProperty('--' + key, value);
  }
  const bg = theme.bg;
  if (typeof bg === 'string' && /^#[0-9a-f]{6}$/i.test(bg)) {
    const [r, g, b] = bg.slice(1).match(/../g).map(v => parseInt(v, 16) / 255);
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    root.dataset.surfaceTone = luma < 0.36 ? 'dark' : 'light';
  }
}

const mode = new URLSearchParams(location.search).get('mode');
const root = document.getElementById('content');

if (mode === 'mini') {
  root.className = 'mini';
  root.innerHTML =
    '<div class="mini-top-tools">' +
    `<button type="button" class="mini-util-icon" data-action="restore" aria-label="${uiTextTW("恢复主窗口")}" title="${uiTextTW("恢复主窗口")}">${icon('restore')}</button>` +
    `<button type="button" class="mini-util-icon" data-action="close" aria-label="${uiTextTW("关闭精简模式")}" title="${uiTextTW("关闭精简模式")}">${icon('close')}</button>` +
    '</div>' +
    '<div class="art"><img class="mini-cover-img" src="assets/elma.svg" alt=""></div>' +
    '<div class="info">' +
    '<div class="mini-track">' +
    ("<strong class=\"mini-title\">" + uiTextTW("选择一首，开始聆听") + "</strong>") +
    '<span class="mini-artist">YORUSHIKA</span>' +
    '</div>' +
    ("<div class=\"mini-lyric\" aria-live=\"off\"><span>" + uiTextTW("暂无同步歌词") + "</span></div>") +
    '</div>' +
    '<div class="mini-transport"><div class="controls">' +
    `<button type="button" class="mini-ctrl" data-action="previous" aria-label="上一首" title="上一首">${icon('previous')}</button>` +
    `<button type="button" class="play" data-action="toggle" aria-label="${uiTextTW("播放或暂停")}" title="${uiTextTW("播放或暂停")}">${icon('play')}</button>` +
    `<button type="button" class="mini-ctrl" data-action="next" aria-label="下一首" title="下一首">${icon('next')}</button>` +
    '</div><span class="mini-time" hidden></span></div>' +
    '<div class="mini-timeline" hidden><progress max="1"></progress></div>';
  root.querySelector('.mini-timeline progress').setAttribute('aria-label', t('播放进度'));
  mountMiniBackground(root, root.querySelector('.mini-top-tools'));
} else {
  // 桌面歌词：单排悬浮柔光工具条（悬停即用，告别被小窗口裁切的二级弹窗），一键切换字号/译文/横竖排/配色预设/微调
  root.className = 'desktop-lyrics';
  root.innerHTML =
    ("<div class=\"lyric-toolbar\" role=\"toolbar\" aria-label=\"" + uiTextTW("桌面歌词控制栏") + "\">") +
    `<button type="button" data-action="previous" title="上一首" aria-label="上一首">${icon('previous')}</button>` +
    `<button type="button" data-action="toggle" class="lyric-play" title="${uiTextTW("播放或暂停")}" aria-label="${uiTextTW("播放或暂停")}">${icon('play')}</button>` +
    `<button type="button" data-action="next" title="下一首" aria-label="下一首">${icon('next')}</button>` +
    '<i></i>' +
    ("<button type=\"button\" class=\"lyric-pill-btn\" data-translation aria-pressed=\"true\" title=\"" + uiTextTW("开关中文译文") + "\">" + uiTextTW("译") + "</button>") +
    ("<button type=\"button\" class=\"lyric-pill-btn\" data-orientation title=\"" + uiTextTW("切换横排 / 竖排") + "\">" + uiTextTW("竖") + "</button>") +
    ("<button type=\"button\" class=\"lyric-pill-btn\" data-tone title=\"" + uiTextTW("切换歌词配色（纯白 / 主题 / 暖金）") + "\">白</button>") +
    ("<button type=\"button\" class=\"lyric-pill-btn\" data-size=\"smaller\" title=\"" + uiTextTW(isMac ? "缩小字号（⌘ + 滚轮）" : "缩小字号（也可 Ctrl+滚轮）") + "\" aria-label=\"" + uiTextTW("缩小歌词") + "\">A−</button>") +
    ("<button type=\"button\" class=\"lyric-pill-btn\" data-size=\"larger\" title=\"" + uiTextTW(isMac ? "放大字号（⌘ + 滚轮）" : "放大字号（也可 Ctrl+滚轮）") + "\" aria-label=\"" + uiTextTW("放大歌词") + "\">A+</button>") +
    '<i></i>' +
    ("<button type=\"button\" class=\"lyric-pill-btn lyric-nudge\" data-action=\"earlier\" title=\"" + uiTextTW("歌词提前 0.5 秒") + "\" aria-label=\"" + uiTextTW("歌词提前") + "\">−0.5s</button>") +
    ("<button type=\"button\" class=\"lyric-pill-btn lyric-nudge\" data-action=\"later\" title=\"" + uiTextTW("歌词延后 0.5 秒") + "\" aria-label=\"" + uiTextTW("歌词延后") + "\">+0.5s</button>") +
    '<i></i>' +
    `<button type="button" data-action="lock" title="${uiTextTW("锁定桌面歌词（鼠标穿透）")}" aria-label="${uiTextTW("锁定桌面歌词")}">${icon('lock')}</button>` +
    `<button type="button" data-action="close" title="${uiTextTW("关闭桌面歌词")}" aria-label="${uiTextTW("关闭桌面歌词")}">${icon('close')}</button>` +
    '</div>' +
    '<div class="lyric-stage">' +
    ("<p class=\"original\">" + uiTextTW("暂无同步歌词") + "</p>") +
    '<p class="translation"></p>' +
    '</div>';

  // 1. 字号调节（按钮 + Ctrl 滚轮快捷缩放）
  let size = Number(localStorage.getItem('desktop-lyrics-font-size') || 28);
  const applySize = () => root.style.setProperty('--desktop-lyric-size', size + 'px');
  const stepSize = delta => {
    size = Math.max(18, Math.min(48, size + delta));
    localStorage.setItem('desktop-lyrics-font-size', String(size));
    applySize();
  };
  applySize();
  root.querySelectorAll('[data-size]').forEach(button => {
    button.onclick = () => stepSize(button.dataset.size === 'larger' ? 2 : -2);
  });
  root.addEventListener(
    'wheel',
    event => {
      if (!(isMac ? event.metaKey : event.ctrlKey)) return;
      event.preventDefault();
      stepSize(event.deltaY < 0 ? 2 : -2);
    },
    { passive: false }
  );

  // 2. 译文开关
  const translation = root.querySelector('[data-translation]');
  const applyTranslation = () => {
    const show = localStorage.getItem('desktop-lyrics-translation') !== 'false';
    root.querySelector('.translation').hidden = !show;
    translation.setAttribute('aria-pressed', String(show));
  };
  translation.onclick = () => {
    localStorage.setItem('desktop-lyrics-translation', String(translation.getAttribute('aria-pressed') !== 'true'));
    applyTranslation();
  };
  applyTranslation();

  // 3. 横排 / 竖排一键切换
  const orientation = root.querySelector('[data-orientation]');
  const applyOrientation = () => {
    const vertical = localStorage.getItem('desktop-lyrics-vertical') === 'true';
    root.classList.toggle('vertical', vertical);
    orientation.textContent = vertical ? uiTextTW('横') : uiTextTW('竖');
    orientation.setAttribute('aria-pressed', String(vertical));
    window.auxiliary.action(vertical ? 'vertical' : 'horizontal');
  };
  orientation.onclick = () => {
    localStorage.setItem('desktop-lyrics-vertical', String(!root.classList.contains('vertical')));
    applyOrientation();
  };
  applyOrientation();

  // 4. 歌词配色快捷切换：纯白柔影（通用壁纸清晰） / 主题色 / 暖金墨影
  const TONES = [
    { id: 'snow', label: '白', title: '当前：纯白柔影（点击切至主题色）' },
    { id: 'theme', label: '题', title: '当前：跟随主题色（点击切至暖金）' },
    { id: 'amber', label: '金', title: '当前：暖金墨影（点击切至纯白）' },
  ];
  const toneBtn = root.querySelector('[data-tone]');
  const applyTone = id => {
    const entry = TONES.find(item => item.id === id) || TONES[0];
    root.dataset.lyricTone = entry.id;
    toneBtn.textContent = entry.label;
    toneBtn.title = entry.title;
  };
  applyTone(localStorage.getItem('desktop-lyrics-tone') || 'snow');
  toneBtn.onclick = () => {
    const idx = TONES.findIndex(item => item.id === root.dataset.lyricTone);
    const next = TONES[(idx + 1) % TONES.length];
    localStorage.setItem('desktop-lyrics-tone', next.id);
    applyTone(next.id);
  };
}

translateStaticUI(root);
if (mode !== 'mini') { mountLyricsLock(root, window.auxiliary, t); observeLyricsLayout(root, window.auxiliary); }
root.querySelectorAll('[data-action]').forEach(button => {
  button.addEventListener('click', () => window.auxiliary.action(button.dataset.action));
});

const miniCoverFallback = new URL('assets/elma.svg', import.meta.url).href;
const miniCover = mode === 'mini' ? root.querySelector('.mini-cover-img') : null;
let lastMiniCover = '';
miniCover?.addEventListener('error', () => {
  if (miniCover.src !== miniCoverFallback) {
    miniCover.src = miniCoverFallback;
  } else {
    miniCover.hidden = true;
  }
});
miniCover?.addEventListener('load', () => { miniCover.hidden = false; });
let lastLyricLine = '';

window.auxiliary.onState(state => {
  applyThemeVars(root, state.theme);
  for (const btn of root.querySelectorAll('[data-action="previous"],[data-action="next"],[data-action="earlier"],[data-action="later"]')) {
    btn.disabled = Boolean(state.bilibili);
  }

  if (mode === 'mini') {
    const parsed = state.bilibili ? { artist: 'Bilibili', title: state.title } : splitTrackTitle(state.title);
    const artistEl = root.querySelector('.mini-artist');
    const titleEl = root.querySelector('.mini-title');
    if (artistEl) artistEl.textContent = parsed.artist;
    if (titleEl && titleEl.textContent !== parsed.title) {
      titleEl.textContent = parsed.title;
      titleEl.title = parsed.title;
    }

    const lyric = root.querySelector('.mini-lyric span');
    const text = state.original || '';
    if (lyric) lyric.parentElement.hidden = !text;
    if (lyric && lyric.textContent !== text) {
      lyric.textContent = text;
      lyric.classList.remove('scrolling');
      lyric.getAnimations().forEach(animation => animation.cancel());
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        lyric.animate(
          [
            { opacity: 0, transform: 'translateY(6px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 240, easing: 'ease-out' }
        );
      }
      requestAnimationFrame(() => {
        const overflow = lyric.scrollWidth - lyric.parentElement.clientWidth;
        if (overflow > 2 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          lyric.style.setProperty('--lyric-overflow', overflow + 'px');
          lyric.style.setProperty('--lyric-duration', Math.max(5, overflow / 24 + 3) + 's');
          lyric.classList.add('scrolling');
        }
      });
    }

    const timeline = root.querySelector('.mini-timeline');
    const duration = state.duration;
    const elapsed = Number.isFinite(state.position) ? Math.max(0, Math.min(state.position, duration)) : 0;
    const time = root.querySelector('.mini-time');
    timeline.hidden = time.hidden = !state.title || !Number.isFinite(duration) || duration <= 0;
    if (!timeline.hidden) {
      const stamp = value => {
        const s = Math.floor(value);
        return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      };
      const positionText = stamp(elapsed), durationText = stamp(duration);
      const progress = timeline.querySelector('progress');
      progress.value = elapsed / duration;
      if (time.textContent !== positionText) time.textContent = positionText;
      if (time.dataset.total !== durationText) time.dataset.total = durationText;
      const fullTime = positionText + ' / ' + durationText;
      time.title = fullTime;
      progress.setAttribute('aria-valuetext', fullTime);
    }

    const playBtn = root.querySelector('.play');
    if (playBtn) {
      const playing = !state.paused;
      if (playBtn.getAttribute('aria-pressed') !== String(playing)) {
        playBtn.innerHTML = icon(playing ? 'pause' : 'play');
        playBtn.setAttribute('aria-pressed', String(playing));
      }
    }

    // 关键修复：精准定位封面 .art img，绝不误选到前置的自定义背景 .mini-background-media！
    const nextCover = typeof state.cover === 'string' && state.cover.trim() ? state.cover.trim() : miniCoverFallback;
    if (miniCover && nextCover !== lastMiniCover) {
      lastMiniCover = nextCover;
      miniCover.src = nextCover;
    }
  } else {
    const playBtn = root.querySelector('.lyric-play');
    if (playBtn) playBtn.innerHTML = icon(state.paused ? 'play' : 'pause');
    const originalEl = root.querySelector('.original');
    const translationEl = root.querySelector('.translation');
    const nextOriginal = state.original || t('暂无同步歌词');
    const nextTranslation = state.translation || '';
    if (originalEl && nextOriginal !== lastLyricLine) {
      lastLyricLine = nextOriginal;
      originalEl.textContent = nextOriginal;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        originalEl.getAnimations().forEach(a => a.cancel());
        originalEl.animate(
          [
            { opacity: 0.35, transform: 'translateY(3px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' }
        );
      }
    }
    if (translationEl) translationEl.textContent = nextTranslation;
  }
});
