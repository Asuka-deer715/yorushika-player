import { interfaceLanguage, t, traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import {mountTsukiHomeLyrics} from './tsuki-home-lyrics.js';
import type { MediaRecord } from '../../shared/library.js';
import {mountTsukiHomeEntrance} from './tsuki-home-entrance.js';
import {bookmarkOnTrack, mountTsukiProgress} from './tsuki-home-progress.js';
import { bookmarks } from '../lyrics/bookmarks.js';
import { likedSourceLabel, savedTrackLabel } from '../playlists/liked-tracks.js';
import { releases, normalize } from '../catalog/catalog-data.js';
import type { HomeViewDeps } from './home-view.js';

/** 记住月步首页左下栏当前选中的标签 */
let tsukiHomeTab: 'liked' | 'recent' | null = null;

/** 将当前日期格式化为对应语言的雅致月日（中文/日文「十二月十日」，英文「Dec 14」） */
function formatChineseDate(date = new Date()): string {
  if (interfaceLanguage().startsWith('en')) {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  const digits = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const toCn = (n: number): string => {
    if (n <= 9) return digits[n];
    if (n === 10) return '十';
    if (n < 20) return '十' + digits[n % 10];
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return digits[tens] + '十' + (ones ? digits[ones] : '');
  };
  return `${toCn(date.getMonth() + 1)}月${toCn(date.getDate())}日`;
}

/** 构造沿圆环弧线排布的手写竖排文字列（平滑外凸再内收成弧，贴合封面绕圆呼应感）。 */
function buildArcVerticalLine(text: string, radiusBulge: number, reverseCurve = false): HTMLElement {
  const col = document.createElement('div');
  col.className = 'tsuki-home-vcol';
  const chars = [...text];
  const n = chars.length;
  chars.forEach((ch, idx) => {
    const span = document.createElement('span');
    span.className = 'tsuki-home-vchar';
    // t 从 0 到 1 沿圆弧平滑移动：reverseCurve=true 时形成朝右向内环抱的「(」弧
    const tNorm = n > 1 ? idx / (n - 1) : 0.5;
    const arc = Math.sin(Math.PI * tNorm);
    const dx = (reverseCurve ? -1 : 1) * (arc * radiusBulge - radiusBulge * 0.45);
    // 随圆弧斜率微调角度，让笔画切线贴合圆环弧度
    const tangent = Math.cos(Math.PI * tNorm) * (reverseCurve ? 5.5 : -5.5);
    const isPunct = /^[，。、,.]$/.test(ch);
    if (isPunct) span.classList.add('is-punct');
    span.style.setProperty('--hx', `${dx.toFixed(1)}px`);
    span.style.setProperty('--hr', `${tangent.toFixed(1)}deg`);
    span.textContent = ch;
    col.append(span);
  });
  return col;
}

function formatTimeSec(seconds?: number | null): string {
  if (seconds == null || !Number.isFinite(seconds)) return '';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** 识别当前正在播放曲目所属的作品 ID */
function matchPlayingReleaseId(trackName?: string): string | null {
  if (!trackName) return null;
  const clean = normalize(trackName.replace(/\.[^.]+$/, ''));
  if (!clean) return null;
  for (const rel of releases) {
    for (const tr of rel.tracks) {
      const nt = normalize(tr);
      if (nt && (clean === nt || clean.endsWith(nt) || (nt.length >= 2 && clean.includes(nt)))) {
        return rel.id;
      }
    }
  }
  return null;
}

/** 月步首页作品目録展示的代表专辑（突出《月を歩いている》与核心脉络） */
const TSUKI_CATALOG_ITEMS: ReadonlyArray<{ id: string; year: string; subtitle: string }> = [
  { id: '10', year: '2015', subtitle: '1st Album' },
  { id: '9', year: '2016', subtitle: '2nd Album' },
  { id: '8', year: '2017', subtitle: '1st Mini' },
  { id: '7', year: '2018', subtitle: '2nd Mini' },
  { id: '6', year: '2019', subtitle: 'Full Album' },
  { id: '2', year: '2019', subtitle: '2nd Full' },
];

/**
 * 挂载「月を歩いている」主题专属极简绘本首页（仅在 data-theme="tsuki" 时启用）：
 * - 严格复刻月步 Demo 首页的夜群青留白排版；
 * - 无界月光地平线承载静态剪影与真实播放进度，右栏沿用原曲真词和用户书签；
 * - 下半幅完整接通真实的「我喜欢 / 拾音手記」与「作品目録」跳转。
 */
export function mountTsukiHomeView(host: HTMLElement, deps: HomeViewDeps): void {
  host.replaceChildren();

  const root = document.createElement('div');
  root.className = 'tsuki-home';

  // 1. 顶部页眉：首页 + 中文日期 · 月を歩いている
  const top = document.createElement('header');
  top.className = 'tsuki-home-top';
  const titleEl = document.createElement('h1');
  titleEl.textContent = t('首页');
  const dateEl = document.createElement('span');
  dateEl.textContent = `${formatChineseDate()} · 月を歩いている`;
  top.append(titleEl, dateEl);
  root.append(top);

  // 2. 无外框的绘本舞台；圆环、人物脚底共用同一地平线。
  const hero = document.createElement('section');
  hero.className = 'tsuki-home-hero';
  const horizon = document.createElement('div'); horizon.className = 'tsuki-home-horizon';
  const line = document.createElement('div'); line.className = 'tsuki-horizon-line';
  const rail = document.createElement('div'); rail.className = 'tsuki-horizon-track';
  rail.tabIndex = 0; rail.setAttribute('role', 'slider');
  rail.setAttribute('aria-label', uiTextTW('月光地平线：歌曲进度，从右向左推进')); rail.setAttribute('aria-valuemin', '0'); rail.setAttribute('aria-valuemax', '100');
  const nodes = document.createElement('div'); nodes.className = 'tsuki-horizon-nodes';

  const vtitle = document.createElement('div');
  vtitle.className = 'tsuki-home-vtitle';
  vtitle.setAttribute('aria-label', `${t('让故事，')}${t('在旋律里继续')}`);
  // 英文模式采用月轮内横排两行诗歌排版，避免逐字母竖排拉长越界；中日文保持「(」同心圆弧竖排
  if (interfaceLanguage().startsWith('en')) {
    const line1 = document.createElement('p');
    line1.className = 'tsuki-home-hline';
    line1.textContent = t('让故事，');
    const line2 = document.createElement('p');
    line2.className = 'tsuki-home-hline';
    line2.textContent = t('在旋律里继续');
    vtitle.append(line1, line2);
  } else {
    // 朝右向内环抱中央行走少女剪影的「(」同心圆弧排印：内圈靠右短句，外圈靠左长句
    vtitle.append(
      buildArcVerticalLine(t('让故事，'), 16, true),
      buildArcVerticalLine(t('在旋律里继续'), 26, true),
    );
  }

  const posterBtn = document.createElement('button');
  posterBtn.type = 'button';
  posterBtn.className = 'tsuki-home-poster';
  posterBtn.title = t('查看专辑《月を歩いている》');
  posterBtn.setAttribute('aria-label', t('查看专辑《月を歩いている》'));
  const posterImg = document.createElement('img');
  posterImg.src = 'assets/tsuki/girl-mask.png';
  posterImg.alt = '月を歩いている';
  posterBtn.append(posterImg);
  posterBtn.onclick = () => deps.onOpenRelease('9');

  const quoteCol = document.createElement('div');
  quoteCol.className = 'tsuki-home-quote';
  let bookmarkIdx = 0;
  let quoteTicket = 0;
  let progress: ReturnType<typeof mountTsukiProgress> | undefined;
  const quoteList = () => {
    const all = bookmarks();
    const current = all.filter(item => bookmarkOnTrack(item, deps.playback?.current?.id));
    return current.length ? current : all;
  };

  const renderQuote = (fade = true) => {
    const ticket = ++quoteTicket;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 先淡出旧句再替换文字；连续换句取消旧回调，不闪回上一句。
    if (fade && progress && root.isConnected && !reduced) {
      quoteCol.getAnimations().forEach(animation => animation.cancel());
      const out = quoteCol.animate([{opacity:1}, {opacity:0}], {duration:140, fill:'forwards', easing:'cubic-bezier(.22,1,.36,1)'});
      void out.finished.then(() => {
        if (ticket !== quoteTicket || !root.isConnected) return;
        out.cancel(); renderQuote(false);
      }).catch(() => {});
      return;
    }
    quoteCol.replaceChildren();
    const list = quoteList();
    const active = list.length ? list[bookmarkIdx % list.length] : null;

    const kicker = document.createElement('small');
    kicker.className = 'tsuki-home-kicker';
    kicker.textContent = active ? t('留住的一句') : `${t('留住的一句')} · 月を歩いている`;

    const block = document.createElement('blockquote');
    block.className = 'tsuki-home-blockquote';
    block.textContent = active ? active.text.trim() : '冷たい窓の外 月に春が来た';

    const meta = document.createElement('div');
    meta.className = 'tsuki-home-quote-meta';
    if (active) {
      const ts = formatTimeSec(active.time);
      meta.textContent = `${ts ? ts + ' · ' : ''}${deps.displayName(active.title)}`;
    } else {
      meta.textContent = 'n-buna - かぐや（《月を歩いている》Track 14）';
    }

    quoteCol.append(kicker, block, meta);

    if (active) {
      const bmLinks = document.createElement('div');
      bmLinks.className = 'tsuki-home-bm-links';
      const playBm = document.createElement('button');
      playBm.type = 'button';
      playBm.className = 'is-accent';
      playBm.textContent = `${t('从此句起播')} →`;
      // 复用现有书签起播，只发一次播放请求；不先 seek 旧音源再重新起播。
      playBm.onclick = () => deps.onPlayBookmark(active);
      bmLinks.append(playBm);

      if (list.length > 1) {
        const nextBm = document.createElement('button');
        nextBm.type = 'button';
        nextBm.textContent = t('换一句');
        nextBm.onclick = () => {
          bookmarkIdx = (bookmarkIdx + 1) % list.length;
          renderQuote();
          progress?.jump(list[bookmarkIdx]);
        };
        bmLinks.append(nextBm);
      }

      const allBm = document.createElement('button');
      allBm.type = 'button';
      allBm.textContent = t('全部书签');
      allBm.onclick = () => deps.onOpenRoute('bookmarks');
      bmLinks.append(allBm);
      quoteCol.append(bmLinks);
    }

    const actions = document.createElement('div');
    actions.className = 'tsuki-home-actions';
    const openMusicBtn = document.createElement('button');
    openMusicBtn.type = 'button';
    openMusicBtn.className = 'tsuki-home-btn-outline';
    openMusicBtn.textContent = t('打开我的音乐');
    openMusicBtn.onclick = () => deps.onOpenRoute('imports', true);

    const openCatalogBtn = document.createElement('button');
    openCatalogBtn.type = 'button';
    openCatalogBtn.className = 'tsuki-home-btn-link';
    openCatalogBtn.textContent = `${t('浏览作品集')} →`;
    openCatalogBtn.onclick = () => deps.onOpenRoute('catalog');

    actions.append(openMusicBtn, openCatalogBtn);
    quoteCol.append(actions);
    if (progress && root.isConnected && !reduced) {
      quoteCol.getAnimations().forEach(animation => animation.cancel());
      quoteCol.animate([{opacity:0}, {opacity:1}], {duration:350, easing:'cubic-bezier(.22,1,.36,1)'});
    }
  };

  renderQuote();
  const onBookmarksChanged = () => {
    if (!root.isConnected) {
      window.removeEventListener('bookmarks-changed', onBookmarksChanged);
      return;
    }
    bookmarkIdx = 0;
    renderQuote();
  };

  horizon.append(line, posterBtn, rail, nodes);
  const liveLyrics=document.createElement('div');liveLyrics.className='tsuki-home-live-lyrics';liveLyrics.hidden=true;liveLyrics.setAttribute('aria-label',uiTextTW('当前歌词'));
  hero.append(vtitle, quoteCol, horizon, liveLyrics);
  root.append(hero);

  // 3. 下半幅双栏：左「♥ 我喜欢 / 拾音手記」 × 右「作品目録」
  const lower = document.createElement('section');
  lower.className = 'tsuki-home-cols';

  // 3A. 左栏
  const leftCol = document.createElement('div');
  leftCol.className = 'tsuki-home-col';
  const leftHead = document.createElement('div');
  leftHead.className = 'tsuki-home-col-head';

  const tabWrap = document.createElement('div');
  tabWrap.className = 'tsuki-home-tabs';
  const likedTabBtn = document.createElement('button');
  likedTabBtn.type = 'button';
  likedTabBtn.className = 'tsuki-home-tab';
  const recentTabBtn = document.createElement('button');
  recentTabBtn.type = 'button';
  recentTabBtn.className = 'tsuki-home-tab';
  recentTabBtn.textContent = t('拾音手記');
  tabWrap.append(likedTabBtn, recentTabBtn);

  const leftHint = document.createElement('small');
  leftHead.append(tabWrap, leftHint);
  const leftBody = document.createElement('div');
  leftBody.className = 'tsuki-home-list';
  leftCol.append(leftHead, leftBody);

  let likedRows: MediaRecord[] = [];
  let likedTicket = 0;

  const renderLeftList = () => {
    const activeTab = tsukiHomeTab ?? (likedRows.length > 0 ? 'liked' : 'recent');
    likedTabBtn.setAttribute('aria-selected', String(activeTab === 'liked'));
    recentTabBtn.setAttribute('aria-selected', String(activeTab === 'recent'));
    likedTabBtn.textContent = likedRows.length ? `♥ ${t('我喜欢')} (${likedRows.length})` : `♥ ${t('我喜欢')}`;
    leftHint.textContent = activeTab === 'liked' ? t('点击直接播放') : t('最近聆听');

    leftBody.replaceChildren();
    if (activeTab === 'liked') {
      if (!likedRows.length) {
        const empty = document.createElement('p');
        empty.className = 'tsuki-home-empty';
        empty.textContent = t('还没有点亮喜欢的歌曲。点击播放栏歌名旁的爱心即可收进这里。');
        leftBody.append(empty);
        return;
      }
      const queue = likedRows.map(item => deps.records.find(r => r.id === item.id) ?? item);
      const label = savedTrackLabel(queue);
      queue.slice(0, 6).forEach((item, idx) => {
        const rowWrap = document.createElement('div');
        rowWrap.className = 'tsuki-home-liked-wrap';

        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'tsuki-home-row';
        const display = label(item, item.kind === 'audio' ? deps.displayName(item.name) : item.name);
        row.title = display;
        const leftSpan = document.createElement('span');
        leftSpan.className = 'tsuki-row-main';
        leftSpan.textContent = `${String(idx + 1).padStart(2, '0')} · ${display}`;
        const rightEm = document.createElement('em');
        rightEm.textContent = likedSourceLabel(item.id);
        row.append(leftSpan, rightEm);
        row.onclick = () => deps.onPlayTrack(item, queue);

        const unlike = document.createElement('button');
        unlike.type = 'button';
        unlike.className = 'tsuki-home-unlike';
        unlike.textContent = '♥';
        unlike.title = t('取消喜欢');
        unlike.onclick = async () => {
          if (!deps.collection.setLikedTrack) return;
          unlike.disabled = true;
          try {
            await deps.collection.setLikedTrack(item, false);
            window.dispatchEvent(new Event('liked-tracks-changed'));
          } catch (error) {
            unlike.disabled = false;
            deps.onNotify?.((error as Error).message);
          }
        };

        rowWrap.append(row, unlike);
        leftBody.append(rowWrap);
      });
    } else {
      if (!deps.recent.length) {
        const empty = document.createElement('p');
        empty.className = 'tsuki-home-empty';
        empty.textContent = t('还没有最近播放记录，导入本机音乐或连接在线账号即可开始聆听。');
        leftBody.append(empty);
        return;
      }
      const shown = deps.recent.slice(0, 6);
      shown.forEach((item, idx) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'tsuki-home-row';
        const display = item.kind === 'audio' ? deps.displayName(item.name) : item.name;
        const leftSpan = document.createElement('span');
        leftSpan.className = 'tsuki-row-main';
        leftSpan.textContent = `${String(idx + 1).padStart(2, '0')} · ${display}`;
        const rightEm = document.createElement('em');
        rightEm.textContent = item.missing ? t('文件不可用') : `${deps.playCount(item.id)} ${t('次')}`;
        row.append(leftSpan, rightEm);
        row.onclick = () => deps.onPlayTrack(item, shown.filter(entry => !entry.missing));
        leftBody.append(row);
      });
    }
  };

  likedTabBtn.onclick = () => {
    tsukiHomeTab = 'liked';
    renderLeftList();
  };
  recentTabBtn.onclick = () => {
    tsukiHomeTab = 'recent';
    renderLeftList();
  };

  const refreshLiked = async () => {
    if (!deps.collection.likedTracks) {
      renderLeftList();
      return;
    }
    const ticket = ++likedTicket;
    try {
      const saved = await deps.collection.likedTracks();
      if (!root.isConnected || ticket !== likedTicket) return;
      likedRows = saved;
      renderLeftList();
    } catch {
      renderLeftList();
    }
  };

  const onLikedChanged = () => {
    if (!root.isConnected) {
      window.removeEventListener('liked-tracks-changed', onLikedChanged);
      return;
    }
    void refreshLiked();
  };
  window.addEventListener('liked-tracks-changed', onLikedChanged);
  renderLeftList();
  void refreshLiked();

  // 3B. 右栏：作品目録
  const rightCol = document.createElement('div');
  rightCol.className = 'tsuki-home-col';
  const rightHead = document.createElement('div');
  rightHead.className = 'tsuki-home-col-head';
  const rightTitle = document.createElement('h3');
  rightTitle.textContent = t('作品目録');
  const allCatalogBtn = document.createElement('button');
  allCatalogBtn.type = 'button';
  allCatalogBtn.className = 'tsuki-home-btn-link is-small';
  allCatalogBtn.textContent = `${t('全部作品')} →`;
  allCatalogBtn.onclick = () => deps.onOpenRoute('catalog');
  rightHead.append(rightTitle, allCatalogBtn);

  const rightList = document.createElement('div');
  rightList.className = 'tsuki-home-list';
  const playingRelId = matchPlayingReleaseId(deps.currentTrackName);

  for (const item of TSUKI_CATALOG_ITEMS) {
    const rel = releases.find(r => r.id === item.id);
    if (!rel) continue;
    const row = document.createElement('button');
    row.type = 'button';
    const isTsuki = rel.id === '9';
    const isPlaying = playingRelId === rel.id;
    row.className = 'tsuki-home-row' + (isTsuki || isPlaying ? ' is-highlight' : '');
    const leftSpan = document.createElement('span');
    leftSpan.className = 'tsuki-row-main';
    leftSpan.textContent = `${item.year} · ${rel.name}`;
    const rightEm = document.createElement('em');
    rightEm.textContent = isPlaying ? `← ${t('正在听')}` : isTsuki ? `← ${t('当前主题')}` : item.subtitle;
    row.append(leftSpan, rightEm);
    row.onclick = () => deps.onOpenRelease(rel.id);
    rightList.append(row);
  }

  rightCol.append(rightHead, rightList);
  lower.append(leftCol, rightCol);
  root.append(lower);
  host.append(root);
  progress = mountTsukiProgress(root, rail, posterBtn, nodes, deps.playback, item => {
    // 列表读取产生新对象，按真实 ID/时间/文本定位，不按歌名吸附。
    bookmarkIdx = Math.max(0, quoteList().findIndex(row => row.id === item.id && row.time === item.time && row.text === item.text));
    renderQuote();
  }, onBookmarksChanged);
  mountTsukiHomeLyrics(root,liveLyrics,deps.playback,deps.collection,deps.playbackOrigin??(()=>undefined));
  mountTsukiHomeEntrance(root);
}
