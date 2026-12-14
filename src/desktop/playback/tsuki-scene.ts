import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type { Player } from './player.js';
import type { Lyrics } from '../../shared/collection.js';
import { t } from '../localization/i18n.js';

const STORAGE_OPEN = 'tsuki-scene-open';
const STORAGE_FULL_WIN = 'tsuki-full-window';
const STORAGE_WALKED = 'tsuki-walked-chapters';

/** 剪影镂空窗内部支持的动态童话世界类型 */
type TsukiWorld = 'clouds' | 'petals' | 'snow' | 'sunset' | 'cello' | 'moonsea' | 'kaeru';

interface TsukiAlbumChapter {
  no: string;
  key: string;
  jpTitle: string;
  aliases: string[];
  kind: 'prologue' | 'song' | 'interlude' | 'epilogue';
  world: TsukiWorld;
  worldHint: string;
}

/** 《月を歩いている》(2016) 完整 15 章绘本结构（用于页码印记、翻页插曲识别与『花の咲いたカエル』漫步足迹解锁） */
const TSUKI_CHAPTERS: ReadonlyArray<TsukiAlbumChapter> = [
  { no: '01', key: 'monologue', jpTitle: 'モノローグ', aliases: ['monologue', '独白'], kind: 'prologue', world: 'clouds', worldHint: '序章 · 月面流云' },
  { no: '02', key: 'lula', jpTitle: 'ルラ', aliases: ['lula', 'rura'], kind: 'song', world: 'moonsea', worldHint: '窗内：午夜微光与月海流云' },
  { no: '03', key: 'sangatsu', jpTitle: '三月と狼少年', aliases: ['三月与狼少年'], kind: 'song', world: 'clouds', worldHint: '窗内：早春疾风与流云' },
  { no: '04', key: 'suiren', jpTitle: '歌う睡蓮', aliases: ['歌唱的睡莲'], kind: 'song', world: 'kaeru', worldHint: '窗内：睡莲水面涟漪' },
  { no: '05', key: 'hanafurashi', jpTitle: '花降らし', aliases: ['落花缤纷', 'hanafurashi'], kind: 'song', world: 'petals', worldHint: '窗内：落樱与飞舞的红凉鞋' },
  { no: '06', key: 'rakka', jpTitle: '落花', aliases: ['rakka'], kind: 'interlude', world: 'petals', worldHint: '插曲 · 落花过页' },
  { no: '07', key: 'naita', jpTitle: '泣いた振りをした', aliases: ['假装哭泣'], kind: 'song', world: 'clouds', worldHint: '窗内：童话原稿与流云' },
  { no: '08', key: 'shirayuki', jpTitle: '白ゆき', aliases: ['白雪', 'shirayuki'], kind: 'song', world: 'snow', worldHint: '窗内：春日河滩晨光与白雪' },
  { no: '09', key: 'rapunzel', jpTitle: 'ラプンツェル', aliases: ['长发公主', 'rapunzel'], kind: 'song', world: 'moonsea', worldHint: '窗内：高塔夜空与浮光' },
  { no: '10', key: 'rakuyou', jpTitle: '落陽', aliases: ['落阳', 'rakuyou'], kind: 'interlude', world: 'sunset', worldHint: '插曲 · 落阳暮晖' },
  { no: '11', key: 'shirayuki-mono', jpTitle: '白ゆきの独白', aliases: ['白雪的独白'], kind: 'interlude', world: 'snow', worldHint: '插曲 · 白雪独白' },
  { no: '12', key: 'cello', jpTitle: 'セロ弾き群青', aliases: ['大提琴手群青'], kind: 'song', world: 'cello', worldHint: '窗内：群青星夜与震颤的琴弦' },
  { no: '13', key: 'soredemo', jpTitle: 'それでもいいよ。', aliases: ['这样也没关系', 'それでもいいよ'], kind: 'song', world: 'clouds', worldHint: '窗内：澄空流云' },
  { no: '14', key: 'kaguya', jpTitle: 'かぐや', aliases: ['辉夜', 'kaguya'], kind: 'song', world: 'moonsea', worldHint: '窗内：冰冷窗外，月球迎春' },
  { no: '15', key: 'epilogue', jpTitle: 'エピローグ', aliases: ['epilogue', '尾声'], kind: 'epilogue', world: 'kaeru', worldHint: '终章 · 雨后水洼与归途（帰る）' },
];

/** 清洗曲名（去掉歌手前缀、扩展名与括号附注）以便精确匹配绘本章节 */
function cleanTrackBase(raw: string): string {
  const split = raw.indexOf(' - ');
  const base = split > 0 ? raw.slice(split + 3) : raw;
  return base.replace(/\.[^.]+$/, '').trim();
}

function normKey(s: string): string {
  return s.normalize('NFKC').toLowerCase().replace(/[\s\-_.、。・()（）【】「」『』]/g, '');
}

/** 匹配《月を歩いている》专辑章节；若为其他歌曲则按意象关键词分配合适的窗内世界 */
function resolveTrackWorld(rawName: string): {
  chapter: TsukiAlbumChapter | null;
  isKaeruBonus: boolean;
  world: TsukiWorld;
  hint: string;
} {
  const clean = cleanTrackBase(rawName);
  const nk = normKey(clean);
  if (nk.includes('カエルのはなし') || nk.includes('花の咲いたカエル') || nk.includes('青蛙的故事')) {
    return {
      chapter: null,
      isKaeruBonus: true,
      world: 'kaeru',
      hint: '初回限定绘本 · 『花の咲いたカエル（帰る）』',
    };
  }
  // 优先精确匹配长名（如「白ゆきの独白」优先于「白ゆき」）
  const sorted = [...TSUKI_CHAPTERS].sort((a, b) => b.jpTitle.length - a.jpTitle.length);
  for (const ch of sorted) {
    const candidates = [ch.jpTitle, ...ch.aliases].map(normKey);
    if (candidates.some(c => nk === c || (c.length >= 3 && nk.includes(c)))) {
      return { chapter: ch, isKaeruBonus: false, world: ch.world, hint: ch.worldHint };
    }
  }
  // 其他夜鹿/n-buna 曲目的意象匹配
  if (/[花桜春桃茜]/.test(clean) && !/落陽|夕/.test(clean)) {
    return { chapter: null, isKaeruBonus: false, world: 'petals', hint: '窗内：春风落瓣与月面流云' };
  }
  if (/[雪冬氷白]/.test(clean)) {
    return { chapter: null, isKaeruBonus: false, world: 'snow', hint: '窗内：静雪与清冷暮空' };
  }
  if (/夕|落陽|茜|黄昏/.test(clean)) {
    return { chapter: null, isKaeruBonus: false, world: 'sunset', hint: '窗内：暮色余晖与流云' };
  }
  if (/雨|海|水|湖|川|涙/.test(clean)) {
    return { chapter: null, isKaeruBonus: false, world: 'kaeru', hint: '窗内：水面微光涟漪' };
  }
  if (/夜|星|群青|藍|弦/.test(clean)) {
    return { chapter: null, isKaeruBonus: false, world: 'cello', hint: '窗内：群青星夜与琴弦微颤' };
  }
  if (/月|空|雲|風/.test(clean)) {
    return { chapter: null, isKaeruBonus: false, world: 'moonsea', hint: '窗内：月海流云' };
  }
  return { chapter: null, isKaeruBonus: false, world: 'clouds', hint: '窗内：原版月面流云' };
}

/** 读取并更新已走过的《月を歩いている》章节集合 */
function loadWalkedChapters(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_WALKED) ?? '[]');
    if (Array.isArray(raw)) return new Set(raw.filter((x): x is string => typeof x === 'string'));
  } catch {
    /* 忽略损坏缓存 */
  }
  return new Set();
}

function recordWalkedChapter(key: string): Set<string> {
  const set = loadWalkedChapters();
  if (!set.has(key)) {
    set.add(key);
    try {
      localStorage.setItem(STORAGE_WALKED, JSON.stringify([...set]));
    } catch {
      /* 忽略存储异常 */
    }
  }
  return set;
}

interface TimedLine {
  actual: number;
  jp: string;
  zh: string;
}

function extractTimedLines(data: Lyrics): TimedLine[] {
  const offsetSec = (data.offset || 0) / 1000;
  const originals = data.tracks.original
    .filter((l): l is { time: number; text: string } => l.time !== null && l.text.trim().length > 0)
    .sort((a, b) => a.time - b.time);
  const translations = data.tracks.translation.filter(
    (l): l is { time: number; text: string } => l.time !== null && l.text.trim().length > 0,
  );
  return originals.map(line => ({
    actual: Math.max(0, line.time + offsetSec),
    jp: line.text.trim(),
    zh: translations.find(item => Math.abs(item.time - line.time) < 0.38)?.text.trim() ?? '',
  }));
}

/** 为竖排手写歌词列填充带自然笔触微偏摆的字符 */
function renderHandwrittenColumn(host: HTMLElement, text: string, animate: boolean): void {
  host.replaceChildren();
  if (!text) return;
  [...text].forEach((ch, idx) => {
    const span = document.createElement('span');
    span.className = 'tsuki-hw-char';
    // 确定性微偏摆，模拟封面手写字的自然呼吸感
    const seed = ch.charCodeAt(0) * 17 + idx * 31;
    const dx = ((seed % 7) - 3) * 0.52;
    const rot = (((seed >> 2) % 9) - 4) * 0.42;
    span.style.setProperty('--dx', `${dx.toFixed(2)}px`);
    span.style.setProperty('--rot', `${rot.toFixed(2)}deg`);
    if (animate) {
      span.style.animationDelay = `${Math.min(idx * 32, 580)}ms`;
    } else {
      span.classList.add('is-instant');
    }
    span.textContent = ch;
    host.append(span);
  });
}

/**
 * 挂载「月を歩いている」主题专属播放场景：
 * - 还原 No.734 正版封面的纯粹深群青（#072c87）大片留白与奶油月白（#fef3d5）；
 * - 像素级官方少女赤脚行走剪影作为镂空窗，内部透出随曲目切换的流动童话世界；
 * - 纤细错落的手写竖排真实歌词 + 切歌绘本翻页折光过渡 + 『花の咲いたカエル（帰る）』漫步足迹彩蛋。
 */
export function mountTsukiScene(
  host: HTMLElement,
  player: Player,
  getLyrics: () => Lyrics,
): () => void {
  if (document.documentElement.dataset.theme !== 'tsuki') {
    return () => {};
  }

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'quiet tsuki-scene-toggle';
  toggle.textContent = t('月步');
  toggle.setAttribute('aria-pressed', 'false');
  host.append(toggle);

  let open = false;
  let rafId = 0;
  let sceneEl: HTMLElement | null = null;
  let detachEvents: (() => void) | null = null;

  /** 退出纯群青沉浸页时，将原生窗口标题栏按钮颜色恢复为常规护眼夜群青 */
  const restoreNativeBar = () => {
    const style = getComputedStyle(document.documentElement);
    const bg = style.getPropertyValue('--bg').trim();
    const fg = style.getPropertyValue('--text').trim();
    if (/^#[0-9a-f]{6}$/i.test(bg) && /^#[0-9a-f]{6}$/i.test(fg)) {
      void window.appearance?.setColors(bg, fg).catch(() => {});
    }
  };

  const closeScene = (persistChoice = false) => {
    open = false;
    if (persistChoice) localStorage.setItem(STORAGE_OPEN, 'false');
    toggle.setAttribute('aria-pressed', 'false');
    host.classList.remove('tsuki-active');
    document.body.classList.remove('tsuki-shell-active');
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    detachEvents?.();
    detachEvents = null;
    sceneEl?.remove();
    sceneEl = null;
    restoreNativeBar();
  };

  const openScene = () => {
    if (open) return;
    open = true;
    localStorage.setItem(STORAGE_OPEN, 'true');
    toggle.setAttribute('aria-pressed', 'true');
    host.classList.add('tsuki-active');
    document.body.classList.add('tsuki-shell-active');
    // 同步顶栏/原生窗口按钮为封面原版纯群青与奶油月白
    void window.appearance?.setColors('#072c87', '#fef3d5').catch(() => {});

    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let fullWindow = localStorage.getItem(STORAGE_FULL_WIN) === 'true';

    const root = document.createElement('section');
    root.className = 'tsuki-scene';

    // 绘本翻页折光过渡遮罩
    const pageTurnVeil = document.createElement('div');
    pageTurnVeil.className = 'tsuki-page-turn-veil';
    pageTurnVeil.setAttribute('aria-hidden', 'true');

    const layout = document.createElement('div');
    layout.className = 'tsuki-canvas-layout';

    // 1. 左下留白列：原版斜置手写 n-buna 落款 + 绘本页码与漫步足迹抽屉触发器
    const leftCol = document.createElement('div');
    leftCol.className = 'tsuki-left-margin';
    const signImg = document.createElement('img');
    signImg.className = 'tsuki-official-sign';
    signImg.src = 'assets/tsuki/nbuna-sign.png';
    signImg.alt = 'n-buna';

    const pageBtn = document.createElement('button');
    pageBtn.type = 'button';
    pageBtn.className = 'tsuki-page-trigger';
    pageBtn.setAttribute('aria-expanded', 'false');
    const pageTitleSpan = document.createElement('span');
    const pageSubSmall = document.createElement('small');
    pageBtn.append(pageTitleSpan, pageSubSmall);
    leftCol.append(signImg, pageBtn);

    // 2. 中左核心视觉：官方原版赤脚少女镂空剪影窗（固定锚点，不受歌词长短影响；不设底部小字）
    const girlCol = document.createElement('div');
    girlCol.className = 'tsuki-girl-col';
    const girlWin = document.createElement('div');
    girlWin.className = 'tsuki-girl-window';
    girlWin.title = t('点击切换「原版半透流云 / 全身童话镂空窗」');
    const worldCanvas = document.createElement('canvas');
    worldCanvas.className = 'tsuki-world-canvas';
    worldCanvas.width = 315;
    worldCanvas.height = 680;
    girlWin.append(worldCanvas);
    girlCol.append(girlWin);

    // 3. 中右：错落手写竖排真实歌词区
    const lyricsCol = document.createElement('div');
    lyricsCol.className = 'tsuki-lyrics-col';
    const colPast = document.createElement('div');
    colPast.className = 'tsuki-hw-col is-past';
    const colActive = document.createElement('div');
    colActive.className = 'tsuki-hw-col is-active';
    const colNext = document.createElement('div');
    colNext.className = 'tsuki-hw-col is-next';
    const colZh = document.createElement('div');
    colZh.className = 'tsuki-hw-zh';
    const interludeBox = document.createElement('div');
    interludeBox.className = 'tsuki-interlude-caption';
    const interludeInner = document.createElement('div');
    interludeBox.append(interludeInner);
    lyricsCol.append(colPast, colActive, colNext, colZh, interludeBox);

    // 4. 最右边缘：官方封面原版手写竖排「月を歩いている」
    const rightCol = document.createElement('aside');
    rightCol.className = 'tsuki-title-col';
    rightCol.setAttribute('aria-hidden', 'true');
    const verticalTitleImg = document.createElement('img');
    verticalTitleImg.className = 'tsuki-official-vtitle';
    verticalTitleImg.src = 'assets/tsuki/title-vertical.png';
    verticalTitleImg.alt = '';
    rightCol.append(verticalTitleImg);

    layout.append(leftCol, girlCol, lyricsCol, rightCol);

    // 5. 『花の咲いたカエル（帰る）』漫步彩蛋印记
    const kaeruBadge = document.createElement('div');
    kaeruBadge.className = 'tsuki-kaeru-egg';
    kaeruBadge.hidden = true;
    kaeruBadge.innerHTML = `
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <ellipse cx="18" cy="24" rx="9" ry="6.5" fill="#fef3d5"/>
        <circle cx="13" cy="18.5" r="2.4" fill="#fef3d5"/>
        <circle cx="23" cy="18.5" r="2.4" fill="#fef3d5"/>
        <circle cx="13" cy="18.5" r="1" fill="#072c87"/>
        <circle cx="23" cy="18.5" r="1" fill="#072c87"/>
        <path d="M18 18 L18 11" stroke="#fef3d5" stroke-width="1.3"/>
        <circle cx="18" cy="9" r="1.6" fill="#072c87"/>
        <circle cx="18" cy="6.4" r="1.7" fill="#fef3d5"/>
        <circle cx="20.5" cy="8.2" r="1.7" fill="#fef3d5"/>
        <circle cx="19.6" cy="11" r="1.7" fill="#fef3d5"/>
        <circle cx="16.4" cy="11" r="1.7" fill="#fef3d5"/>
        <circle cx="15.5" cy="8.2" r="1.7" fill="#fef3d5"/>
      </svg>
      <span>花の咲いたカエル · 帰る</span>
    `;

    // 6. 15 章绘本漫步足迹抽屉
    const drawer = document.createElement('aside');
    drawer.className = 'tsuki-storybook-drawer';
    const drawerHead = document.createElement('div');
    drawerHead.className = 'tsuki-drawer-head';
    const drawerTitle = document.createElement('strong');
    drawerTitle.textContent = '『月を歩いている』绘本足迹';
    const drawerCount = document.createElement('small');
    drawerHead.append(drawerTitle, drawerCount);
    const drawerList = document.createElement('div');
    drawerList.className = 'tsuki-drawer-list';
    drawer.append(drawerHead, drawerList);

    // 7. 左下控制胶囊（译文开关 / 剪影透景深度开关 / 返回播放页）
    const controls = document.createElement('div');
    controls.className = 'tsuki-controls';

    const zhBtn = document.createElement('button');
    zhBtn.type = 'button';
    zhBtn.className = 'tsuki-ctrl-btn';
    const syncZhBtn = () => {
      const on = localStorage.getItem('lyrics-translation') === 'true';
      zhBtn.textContent = on ? t('译：开') : t('译：关');
      zhBtn.setAttribute('aria-pressed', String(on));
      colZh.hidden = !on;
    };
    syncZhBtn();
    zhBtn.onclick = () => {
      const next = localStorage.getItem('lyrics-translation') !== 'true';
      localStorage.setItem('lyrics-translation', String(next));
      syncZhBtn();
    };

    const winModeBtn = document.createElement('button');
    winModeBtn.type = 'button';
    winModeBtn.className = 'tsuki-ctrl-btn';
    const syncWinBtn = () => {
      winModeBtn.textContent = fullWindow ? t('剪影：全身窗') : t('剪影：半透云');
      winModeBtn.setAttribute('aria-pressed', String(fullWindow));
    };
    syncWinBtn();
    const toggleWindowDepth = () => {
      fullWindow = !fullWindow;
      localStorage.setItem(STORAGE_FULL_WIN, String(fullWindow));
      syncWinBtn();
    };
    winModeBtn.onclick = toggleWindowDepth;
    girlWin.onclick = toggleWindowDepth;

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'tsuki-ctrl-btn';
    exitBtn.textContent = t('返回播放页');
    exitBtn.onclick = () => closeScene(true);

    const recordBtn = document.createElement('button');
    recordBtn.type = 'button';
    recordBtn.className = 'tsuki-ctrl-btn';
    recordBtn.textContent = t('录制视频');
    recordBtn.title = t('设置清晰度并将当前主题画面导出为视频');
    recordBtn.onclick = () => {
      window.dispatchEvent(new CustomEvent('scene-recorder:start', { detail: { fullSong: false } }));
    };

    controls.append(zhBtn, winModeBtn, recordBtn, exitBtn);
    root.append(pageTurnVeil, layout, kaeruBadge, drawer, controls);
    host.append(root);
    sceneEl = root;

    // ==================== 状态同步与动画循环 ====================
    let timedLines: TimedLine[] = [];
    let currentTrackId = '';
    let activeLineIdx = -99;
    let currentWorld: TsukiWorld = 'clouds';
    let lastMediaTime = NaN;
    let seekBoost = 0;

    const triggerPageTurn = () => {
      if (reduced) return;
      pageTurnVeil.classList.remove('is-turning');
      void pageTurnVeil.offsetWidth;
      pageTurnVeil.classList.add('is-turning');
    };

    const rebuildDrawer = (activeChapterKey: string | null, walked: Set<string>) => {
      drawerCount.textContent = `${uiTextTW("已走过 ")}${walked.size} / ${TSUKI_CHAPTERS.length} 章`;
      drawerList.replaceChildren();
      for (const ch of TSUKI_CHAPTERS) {
        const row = document.createElement('div');
        const isCurrent = ch.key === activeChapterKey;
        const isDone = walked.has(ch.key);
        row.className =
          'tsuki-chapter-row' +
          (ch.kind !== 'song' ? ' is-interlude' : '') +
          (isCurrent ? ' is-current' : '');
        const tagText = isCurrent
          ? '正在漫步'
          : isDone
            ? '已留足迹 ✓'
            : ch.kind === 'prologue'
              ? '序章'
              : ch.kind === 'interlude'
                ? '插曲'
                : ch.kind === 'epilogue'
                  ? '终章'
                  : '未踏足';
        row.innerHTML = `<span class="c-no">${ch.no}</span><span class="c-name">${ch.jpTitle}</span><span class="c-tag">${tagText}</span>`;
        drawerList.append(row);
      }
    };

    const refreshTrackAndLyrics = (isSwitch: boolean) => {
      const item = player.current;
      const rawName = item?.name ?? '';
      const cleanName = cleanTrackBase(rawName) || '月を歩いている';
      const resolved = resolveTrackWorld(rawName);
      currentWorld = resolved.world;

      let walked = loadWalkedChapters();
      if (resolved.chapter) {
        walked = recordWalkedChapter(resolved.chapter.key);
        pageTitleSpan.textContent = `P.${resolved.chapter.no} / 15 · ${resolved.chapter.jpTitle}`;
        pageSubSmall.textContent = `${uiTextTW("绘本足迹 ")}${walked.size}/15 ▾`;
      } else if (resolved.isKaeruBonus) {
        pageTitleSpan.textContent = `特典 · カエルのはなし`;
        pageSubSmall.textContent = `花の咲いたカエル ▾`;
      } else {
        pageTitleSpan.textContent = cleanName;
        pageSubSmall.textContent = `${uiTextTW("绘本足迹 ")}${walked.size}/15 ▾`;
      }

      // 走过至少 5 章、或抵达终章 エピローグ / 特典曲 カエルのはなし 时点亮开花的青蛙彩蛋
      const unlockedKaeru =
        walked.size >= 5 || resolved.isKaeruBonus || resolved.chapter?.kind === 'epilogue';
      kaeruBadge.hidden = !unlockedKaeru;
      rebuildDrawer(resolved.chapter?.key ?? null, walked);

      timedLines = extractTimedLines(getLyrics());
      activeLineIdx = -99;

      if (isSwitch) triggerPageTurn();
    };

    pageBtn.onclick = () => {
      const nextOpen = !drawer.classList.contains('is-open');
      drawer.classList.toggle('is-open', nextOpen);
      pageBtn.setAttribute('aria-expanded', String(nextOpen));
    };

    const onDocPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (drawer.classList.contains('is-open') && !drawer.contains(target) && !pageBtn.contains(target)) {
        drawer.classList.remove('is-open');
        pageBtn.setAttribute('aria-expanded', 'false');
      }
    };

    const onLyricsReady = () => {
      if (!sceneEl?.isConnected) return;
      timedLines = extractTimedLines(getLyrics());
      activeLineIdx = -99;
    };

    document.addEventListener('pointerdown', onDocPointerDown);
    window.addEventListener('playback-lyrics-ready', onLyricsReady);
    window.addEventListener('lyrics-updated', onLyricsReady);
    detachEvents = () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
      window.removeEventListener('playback-lyrics-ready', onLyricsReady);
      window.removeEventListener('lyrics-updated', onLyricsReady);
    };

    currentTrackId = player.current?.id ?? '';
    refreshTrackAndLyrics(false);

    // ==================== 少女剪影窗内动态世界 Canvas 渲染 ====================
    const wCtx = worldCanvas.getContext('2d')!;
    const W = worldCanvas.width;
    const H = worldCanvas.height;
    const particles = Array.from({ length: 26 }, (_, i) => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 2.1 + (i % 5) * 0.85,
      vx: -0.32 - (i % 4) * 0.13,
      vy: 0.4 + (i % 5) * 0.15,
      ang: Math.random() * Math.PI * 2,
    }));
    let worldScroll = 0;
    let prevTs = performance.now();

    const drawCloudBands = (c1: string, c2: string, alpha: number) => {
      wCtx.save();
      wCtx.globalAlpha = alpha;
      const bands = [
        { y: H * 0.63, h: 16, speed: 0.7, col: c1 },
        { y: H * 0.71, h: 22, speed: 1.05, col: c2 },
        { y: H * 0.79, h: 18, speed: 0.85, col: c1 },
        { y: H * 0.87, h: 26, speed: 1.25, col: c2 },
      ];
      for (const b of bands) {
        wCtx.fillStyle = b.col;
        const shift = (worldScroll * b.speed) % 160;
        wCtx.beginPath();
        wCtx.moveTo(-160, b.y + b.h);
        for (let x = -160; x <= W + 160; x += 40) {
          const wx = x - shift;
          const wy = b.y + Math.sin((x + b.y) * 0.045) * 6;
          wCtx.quadraticCurveTo(wx + 20, wy - 7, wx + 40, b.y);
        }
        wCtx.lineTo(W + 160, b.y + b.h);
        wCtx.closePath();
        wCtx.fill();
      }
      wCtx.restore();
    };

    const tick = (ts: number) => {
      if (!sceneEl?.isConnected) return;
      const dt = Math.min(50, Math.max(0, ts - prevTs));
      prevTs = ts;

      // 检测切歌
      const nowId = player.current?.id ?? '';
      if (nowId !== currentTrackId) {
        currentTrackId = nowId;
        refreshTrackAndLyrics(true);
      }

      // 检测拖动进度条带来的漫步加速反馈
      const mediaTime = player.media.currentTime || 0;
      if (Number.isFinite(lastMediaTime)) {
        const delta = Math.abs(mediaTime - lastMediaTime);
        if (delta > 0.45) {
          seekBoost = Math.min(2.6, delta * 0.45);
        }
      }
      lastMediaTime = mediaTime;

      const paused = player.media.paused;
      girlWin.classList.toggle('is-paused', paused || reduced);

      // 同步当前手写竖排歌词行
      if (!timedLines.length) {
        colPast.replaceChildren();
        colActive.replaceChildren();
        colNext.replaceChildren();
        colZh.textContent = '';
        const cleanTitle = cleanTrackBase(player.current?.name ?? '');
        const resolved = resolveTrackWorld(player.current?.name ?? '');
        interludeInner.textContent =
          resolved.chapter && resolved.chapter.kind !== 'song'
            ? `${resolved.chapter.kind === 'prologue' ? '序章' : resolved.chapter.kind === 'epilogue' ? '終章' : '間奏'} · ${resolved.chapter.jpTitle}`
            : cleanTitle;
        interludeBox.classList.add('is-shown');
      } else {
        interludeBox.classList.remove('is-shown');
        let idx = 0;
        for (let i = 0; i < timedLines.length; i++) {
          if (timedLines[i].actual <= mediaTime + 0.08) idx = i;
          else break;
        }
        if (idx !== activeLineIdx) {
          activeLineIdx = idx;
          const activeJp = timedLines[idx].jp;
          // 长歌词自适应紧凑阶梯，避免折成多列后撑满或探出底栏
          colActive.classList.toggle('is-long', activeJp.length > 16);
          colActive.classList.toggle('is-xlong', activeJp.length > 28);
          renderHandwrittenColumn(colPast, timedLines[idx - 1]?.jp ?? '', false);
          renderHandwrittenColumn(colActive, activeJp, !reduced && !paused);
          renderHandwrittenColumn(colNext, timedLines[idx + 1]?.jp ?? '', false);
          colZh.textContent = timedLines[idx].zh;
        }
      }

      // 绘制剪影镂空窗内的动态童话世界
      const speedMul = reduced ? 0 : (paused ? 0.12 : 1) + seekBoost * 10;
      worldScroll += dt * 0.032 * speedMul;
      seekBoost *= 0.88;

      wCtx.clearRect(0, 0, W, H);
      if (currentWorld === 'clouds') {
        wCtx.fillStyle = '#fef3d5';
        wCtx.fillRect(0, 0, W, H);
        drawCloudBands('#7da2dc', '#668fd1', 0.84);
      } else if (currentWorld === 'petals') {
        const g = wCtx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#fef3d5');
        g.addColorStop(0.45, '#eef1e6');
        g.addColorStop(1, '#9ab8e6');
        wCtx.fillStyle = g;
        wCtx.fillRect(0, 0, W, H);
        drawCloudBands('#7ea3dc', '#9ab8e6', 0.46);
        for (const p of particles) {
          p.x += p.vx * speedMul;
          p.y += p.vy * speedMul;
          p.ang += 0.02 * speedMul;
          if (p.x < -10) p.x = W + 10;
          if (p.y > H + 10) { p.y = 70; p.x = Math.random() * W; }
          wCtx.save();
          wCtx.translate(p.x, p.y);
          wCtx.rotate(p.ang);
          wCtx.fillStyle = 'rgba(214, 114, 128, 0.72)';
          wCtx.beginPath();
          wCtx.ellipse(0, 0, p.r * 1.5, p.r * 0.82, 0, 0, Math.PI * 2);
          wCtx.fill();
          wCtx.restore();
        }
        // 《花降らし》脚部一抹红凉鞋（赤いサンダル）微影点睛
        const shoeGlow = wCtx.createRadialGradient(W * 0.45, H * 0.91, 4, W * 0.45, H * 0.91, 95);
        shoeGlow.addColorStop(0, 'rgba(198, 66, 78, 0.6)');
        shoeGlow.addColorStop(1, 'rgba(198, 66, 78, 0)');
        wCtx.fillStyle = shoeGlow;
        wCtx.fillRect(0, H * 0.76, W, H * 0.24);
      } else if (currentWorld === 'snow') {
        const g = wCtx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#eef3fa');
        g.addColorStop(0.5, '#9bb6de');
        g.addColorStop(1, '#395d9c');
        wCtx.fillStyle = g;
        wCtx.fillRect(0, 0, W, H);
        for (const p of particles) {
          p.y += p.vy * 0.75 * speedMul;
          p.x += Math.sin(ts * 0.0015 + p.ang) * 0.35 * (reduced ? 0 : 1);
          if (p.y > H + 8) { p.y = 40; p.x = Math.random() * W; }
          wCtx.fillStyle = 'rgba(254, 248, 235, 0.88)';
          wCtx.beginPath();
          wCtx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
          wCtx.fill();
        }
      } else if (currentWorld === 'sunset') {
        const g = wCtx.createLinearGradient(0, 80, 0, H);
        g.addColorStop(0, '#fef3d5');
        g.addColorStop(0.48, '#e8a87c');
        g.addColorStop(0.82, '#8b689c');
        g.addColorStop(1, '#2b4587');
        wCtx.fillStyle = g;
        wCtx.fillRect(0, 0, W, H);
        drawCloudBands('#514a82', '#334887', 0.56);
      } else if (currentWorld === 'cello') {
        const g = wCtx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#133d9e');
        g.addColorStop(1, '#041a56');
        wCtx.fillStyle = g;
        wCtx.fillRect(0, 0, W, H);
        for (const p of particles) {
          const tw = reduced ? 0.8 : 0.35 + 0.65 * Math.sin(ts * 0.003 + p.ang);
          wCtx.fillStyle = `rgba(254, 243, 213, ${(0.75 * tw).toFixed(2)})`;
          wCtx.beginPath();
          wCtx.arc(p.x, p.y, p.r * 0.48, 0, Math.PI * 2);
          wCtx.fill();
        }
        wCtx.strokeStyle = 'rgba(254, 243, 213, 0.58)';
        wCtx.lineWidth = 1.25;
        for (let s = 0; s < 4; s++) {
          const sx = W * 0.36 + s * 24;
          const vib = !paused && !reduced ? Math.sin(ts * (0.014 + s * 0.003)) * (4.4 - s * 0.6) : 0;
          wCtx.beginPath();
          wCtx.moveTo(sx, 60);
          wCtx.quadraticCurveTo(sx + vib, H * 0.56, sx, H - 20);
          wCtx.stroke();
        }
      } else if (currentWorld === 'moonsea') {
        const g = wCtx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#1d4cb5');
        g.addColorStop(0.6, '#5c87d6');
        g.addColorStop(1, '#fef3d5');
        wCtx.fillStyle = g;
        wCtx.fillRect(0, 0, W, H);
        drawCloudBands('#fef3d5', '#b9cef0', 0.66);
        for (const p of particles) {
          p.y -= p.vy * 0.7 * speedMul;
          if (p.y < 20) { p.y = H - 10; p.x = Math.random() * W; }
          wCtx.fillStyle = 'rgba(254, 243, 213, 0.8)';
          wCtx.beginPath();
          wCtx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2);
          wCtx.fill();
        }
      } else if (currentWorld === 'kaeru') {
        wCtx.fillStyle = '#89ace0';
        wCtx.fillRect(0, 0, W, H);
        wCtx.strokeStyle = 'rgba(254, 243, 213, 0.72)';
        wCtx.lineWidth = 1.4;
        for (let r = 0; r < 4; r++) {
          const phase = reduced ? (r + 1) * 0.22 : (ts * 0.00045 + r * 0.25) % 1;
          wCtx.globalAlpha = 1 - phase;
          wCtx.beginPath();
          wCtx.ellipse(W * 0.48, H * 0.78, phase * 125, phase * 42, 0, 0, Math.PI * 2);
          wCtx.stroke();
        }
        wCtx.globalAlpha = 1;
      }

      // 默认「原版半透云海」模式下，上半身平滑过渡为原版奶油月白，仅裙摆与双腿透出童话风景
      if (!fullWindow) {
        const fade = wCtx.createLinearGradient(0, 0, 0, H);
        fade.addColorStop(0, 'rgba(254, 243, 213, 1)');
        fade.addColorStop(0.5, 'rgba(254, 243, 213, 0.98)');
        fade.addColorStop(0.68, 'rgba(254, 243, 213, 0.32)');
        fade.addColorStop(1, 'rgba(254, 243, 213, 0)');
        wCtx.fillStyle = fade;
        wCtx.fillRect(0, 0, W, H);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  };

  toggle.onclick = () => {
    if (open) closeScene(true);
    else openScene();
  };

  // 默认进入月步主题播放页时直接展开月步绘本沉浸舞台（用户主动收起后记住偏好）
  if (localStorage.getItem(STORAGE_OPEN) !== 'false') {
    openScene();
  }

  return () => {
    closeScene(false);
    toggle.remove();
  };
}
