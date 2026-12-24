import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';

function displaySource(source: string) {
    const separator = source.indexOf(' · ');
    if (separator < 0) return source;
    return source.slice(0, separator) + uiTextTW(source.slice(separator));
}
// n-buna 的书架：收录夜鹿歌曲背后的文学原著与诗句出处（只呈现原著概要与歌词摘录，留白给听众自行体会）
import { releases } from '../catalog/catalog-data.js';
import { releaseArtist } from '../catalog/catalog-match-keys.js';
import { additionalBookshelfEntries } from './nbuna-bookshelf-additions.js';
import { OFFICIAL_MARK_DATA_URL, isOfficialMarkSrc } from '../shell/official-mark.js';
import { releaseCover } from '../catalog/catalog-artwork.js';
import { officialGallery } from '../gallery/official-gallery.js';
import type { CollectionApi } from '../../shared/collection.js';
import { t } from '../localization/i18n.js';

export type BookshelfCategory = 'foreign' | 'japan' | 'poetry';

export interface BookshelfEntry {
  no: string;
  cat: BookshelfCategory;
  catLabel: string;
  book: string;
  orig: string;
  author: string;
  song: string;
  playTitle: string;
  album: string;
  releaseId: string;
  band: string;
  lyric: string;
  synopsis: string;
  source?: string;
}

/** 首批核实收录的 13 册夜鹿文学与诗学藏书（歌词逐句核对自官方词页，后续可持续扩充）。 */
export const BOOKSHELF_ENTRIES: BookshelfEntry[] = [
  {
    no: 'LIT · 01',
    cat: 'foreign',
    catLabel: '外国文学',
    book: '《老人与海》',
    orig: 'The Old Man and the Sea · 1952',
    author: '欧内斯特·海明威',
    song: '老人と海',
    playTitle: '老人と海',
    album: '幻燈',
    releaseId: '30',
    band: '#356d8b',
    lyric: '「遥か遠くへ まだ遠くへ　僕らは身体も脱ぎ去って」',
    synopsis: '古巴老渔夫圣地亚哥连续八十四天一无所获，仍独自驶向更远的海域，与大马林鱼搏斗三天三夜。归来时虽只剩鱼骨，他仍在梦里看见非洲海滩上的狮子。',
  },
  {
    no: 'LIT · 02',
    cat: 'japan',
    catLabel: '日本文学',
    book: '《风之又三郎》',
    orig: '風の又三郎 · 1934',
    author: '宫泽贤治',
    song: '又三郎',
    playTitle: '又三郎',
    album: '幻燈',
    releaseId: '30',
    band: '#52786a',
    lyric: '「酷い嵐を呼んで欲しいんだ この空も吹き飛ばすほどの　風を待っていたんだ」',
    synopsis: '九月一日狂风大作的日子，山谷小学来了一位红发转学生高田三郎，孩子们猜测他就是掌管风的妖怪“风之又三郎”；短短十二天后，他又伴着秋风悄然离去。',
  },
  {
    no: 'LIT · 03',
    cat: 'foreign',
    catLabel: '外国文学',
    book: '《快乐王子》',
    orig: 'The Happy Prince · 1888',
    author: '奥斯卡·王尔德',
    song: '左右盲',
    playTitle: '左右盲',
    album: '幻燈',
    releaseId: '30',
    band: '#a66336',
    lyric: '「君の右手は頬を突いている　僕は左手に温いマグカップ」',
    synopsis: '伫立在城市高处的快乐王子雕像，请路过的燕子啄下自己眼中的蓝宝石与身上的金箔去救济穷人，最终王子失去双眼与光辉，燕子也冻死在他的脚下。',
  },
  {
    no: 'LIT · 04',
    cat: 'foreign',
    catLabel: '外国文学',
    book: '《地粮》',
    orig: 'Les Nourritures terrestres · 1897',
    author: '安德烈·纪德',
    song: 'チノカテ',
    playTitle: 'チノカテ',
    album: '幻燈',
    releaseId: '30',
    band: '#7d6b4d',
    lyric: '「花瓶の白い花　優しすぎて枯れたみたいだ」',
    synopsis: '纪德以散文诗体写给年轻人的书简，呼吁离开书斋，用全身感官去品尝阳光、果实、旅途与当下的每一次悸动，把世间万物化作滋养生命的“地上之粮”。',
  },
  {
    no: 'LIT · 05',
    cat: 'foreign',
    catLabel: '外国文学',
    book: '《华氏 451》',
    orig: 'Fahrenheit 451 · 1953',
    author: '雷·布拉德伯里',
    song: '451',
    playTitle: '451',
    album: '幻燈',
    releaseId: '30',
    band: '#9b4432',
    lyric: '「あの太陽を見てた 深く燃えてる　見れば胸の辺りが少し燃えてる」',
    synopsis: '451°F 是纸张自燃的温度。在禁止读书的未来社会，消防员的职责是焚毁一切书籍；主角蒙塔格在灰烬中开始怀疑，并试图以记忆保存失落的书页。',
  },
  {
    no: 'LIT · 06',
    cat: 'japan',
    catLabel: '日本文学',
    book: '《雪国》',
    orig: '雪国 · 1948',
    author: '川端康成',
    song: '雪国',
    playTitle: '雪国',
    album: '幻燈',
    releaseId: '30',
    band: '#5f7382',
    lyric: '「国境の長いトンネルを抜けると雪国は　底冷えの夜の静けさを白く帯びている」',
    synopsis: '岛村三次前往越后汤泽的雪国温泉，与艺伎驹子之间展开一段注定无果却如雪光般剔透的羁绊，在苍白雪夜里定格清冷而徒劳的微光。',
  },
  {
    no: 'LIT · 07',
    cat: 'foreign',
    catLabel: '外国文学',
    book: '《献给阿尔吉侬的花束》',
    orig: 'Flowers for Algernon · 1966',
    author: '丹尼尔·凯斯',
    song: 'アルジャーノン',
    playTitle: 'アルジャーノン',
    album: '幻燈',
    releaseId: '30',
    band: '#8b6f5c',
    lyric: '「貴方はどうして僕に心をくれたんでしょう　貴方はどうして僕に目を描いたんだ」',
    synopsis: '接受脑部手术获得超高智商的查理，看着先行实验的小白鼠阿尔吉侬在走出迷宫后逐渐衰退与遗忘，在手记最后请求人们在它的墓前放上一束花。',
  },
  {
    no: 'LIT · 08',
    cat: 'poetry',
    catLabel: '诗歌与古典',
    book: '尾崎放哉句集《大空》',
    orig: '大空 · 1926（自由律俳句）',
    author: '尾崎放哉',
    song: '思想犯',
    playTitle: '思想犯',
    album: '盗作',
    releaseId: '15',
    band: '#6b4f4b',
    lyric: '「春の山のうしろから　また一つ煙が立つ」',
    synopsis: '尾崎放哉（1885–1926），日本大正时期自由律俳句代表诗人，打破五七五定型与季语束缚，以极简清寂的诗行书写孤独与山海微景。其句集《大空》中收有「春の山のうしろから煙が出だした」等代表句。',
  },
  {
    no: 'LIT · 09',
    cat: 'japan',
    catLabel: '日本文学',
    book: '《斜阳》',
    orig: '斜陽 · 1947',
    author: '太宰治',
    song: '斜陽',
    playTitle: '斜陽',
    album: '斜陽',
    releaseId: 'band-斜陽',
    band: '#b5673b',
    lyric: '「頬色に茜さす日は柔らかに爆ぜた　斜陽に僕らは目も開かぬまま」',
    synopsis: '战后没落贵族一家在旧秩序崩塌中的挣扎与浮沉，落日余晖既映照出旧时代的消逝，也成为主人公在黄昏里直面命运的微光。',
  },
  {
    no: 'LIT · 10',
    cat: 'poetry',
    catLabel: '诗歌与古典',
    book: '《吠月》',
    orig: '月に吠える · 1917',
    author: '萩原朔太郎',
    song: '月に吠える',
    playTitle: '月に吠える',
    album: '幻燈',
    releaseId: '30',
    band: '#435869',
    lyric: '「路傍の月に吠える 影一つ町を行く　満ちることも知らないで 夜はすっと深くまで」',
    synopsis: '日本现代诗之父萩原朔太郎的首部诗集，以敏锐而病态的意象开创了日本口语自由诗，诗中对着冷月哀嚎的犬影成为孤独与异化意识的经典意象。',
  },
  {
    no: 'LIT · 11',
    cat: 'foreign',
    catLabel: '外国文学',
    book: '《不来梅的城市乐手》',
    orig: 'Die Bremer Stadtmusikanten · 1819',
    author: '格林兄弟',
    song: 'ブレーメン',
    playTitle: 'ブレーメン',
    album: '幻燈',
    releaseId: '30',
    band: '#8d7b48',
    lyric: '「練り歩く景色を真空パック 踏み鳴らす足音でグルーヴ　まるで僕らはブレーメン たった二人だけのマーチ」',
    synopsis: '年老的驴、狗、猫和公鸡结伴离开旧主人，决定一同前往不来梅当城市乐手；尽管他们最终并未真正抵达不来梅，却在旅途中找到了属于自己的去处。',
  },
  {
    no: 'LIT · 12',
    cat: 'poetry',
    catLabel: '诗歌与古典',
    book: '《万叶集》古歌',
    orig: '万葉集 · 卷二 116 番等（8 世纪）',
    author: '但马皇女 等',
    song: '都落ち',
    playTitle: '都落ち',
    album: '幻燈',
    releaseId: '30',
    band: '#873b53',
    lyric: '「飛ぶ鳥は明日から、何処へ行くの、あの日々が遠く見える」',
    synopsis: '日本现存最古老的诗歌总集《万叶集》，收录了但马皇女和歌等诸多吟咏离别、思慕与告别都城的古典短歌。',
  },
  {
    no: 'LIT · 13',
    cat: 'foreign',
    catLabel: '外国文学',
    book: '《谎言的衰朽》',
    orig: 'The Decay of Lying · 1889',
    author: '奥斯卡·王尔德',
    song: 'エルマ',
    playTitle: 'エルマ',
    album: 'だから僕は音楽を辞めた',
    releaseId: '6',
    band: '#5c6e78',
    lyric: '「嘘つきなんてわかって 触れてエルマ　まだ まだ痛いよ もうさよならだって」',
    synopsis: '王尔德在美学对话录中提出著名论断：“人生模仿艺术远甚于艺术模仿人生”，主张艺术并非现实的被动摹本，而是先于现实并塑造人类感知的源泉。',
  },
  ...additionalBookshelfEntries,
];

export function bookshelfPlayback(entry: BookshelfEntry) {
  if (!entry.playTitle) return undefined;
  const release = releases.find(item => item.id === entry.releaseId);
  return {title: entry.playTitle, artist: release ? releaseArtist(release) : 'ヨルシカ', album: entry.album};
}

const CATS: { id: 'all' | BookshelfCategory; label: string }[] = [
  { id: 'all', label: '全部藏书' },
  { id: 'foreign', label: '外国文学' },
  { id: 'japan', label: '日本文学' },
  { id: 'poetry', label: '诗歌与古典' },
];

/** 优先查找对应单曲的官方画廊封面，若无则回退至所属专辑官方封面。 */
async function resolveBookCover(api: CollectionApi, entry: BookshelfEntry): Promise<string> {
  if (entry.releaseId === '9') return './assets/home-covers/tousaku/moon-cover.webp';
  const quote = `「${entry.playTitle}」`;
  const artIndex = officialGallery.findIndex(item => item.name.includes(quote));
  if (artIndex >= 0) {
    const singleArt = officialGallery[artIndex];
    const cacheId = `gallery-official-${artIndex}`;
    try {
      const saved = await window.catalogCoverCache.get(cacheId);
      const cached = saved || (await window.catalogCoverCache.save(cacheId, singleArt.url));
      if (cached) return cached;
    } catch {
      // 忽略单曲封面缓存失败，回退至专辑封面
    }
  }
  const rel = releases.find(r => r.id === entry.releaseId);
  if (rel) {
    try {
      const url = await releaseCover(api, rel);
      if (url) return url;
    } catch {
      // 回退默认占位徽标
    }
  }
  return OFFICIAL_MARK_DATA_URL;
}

let savedView: 'cards' | 'shelf' = 'cards';
let savedCat: 'all' | BookshelfCategory = 'all';

/** 挂载「n-buna 的书架」文学典故视图，支持借书卡/书脊双视图、检索、对开书页封面展示与按优先级试听。 */
export function mountNbunaBookshelf(
  host: HTMLElement,
  api: CollectionApi,
  onPlaySong: (title: string, artist: string, albumHint?: string) => void,
  onOpenRelease?: (releaseId: string) => void
) {
  let keyword = '';

  const page = document.createElement('section');
  page.className = 'bs-page';

  const header = document.createElement('header');
  header.className = 'bs-header';
  const titleBlock = document.createElement('div');
  const eyebrow = document.createElement('span');
  eyebrow.className = 'bs-eyebrow';
  eyebrow.textContent = uiTextTW("N-BUNA'S BOOKSHELF · 文学典故索引");
  const h1 = document.createElement('h1');
  h1.textContent = t('n-buna 的书架');
  const sub = document.createElement('p');
  sub.className = 'bs-subtitle';
  sub.textContent = uiTextTW('每一首歌的背后，都藏着一册被反复翻旧的书页与诗行。此处只记出处，余韵留给自己。');
  titleBlock.append(eyebrow, h1, sub);

  const viewSwitch = document.createElement('div');
  viewSwitch.className = 'bs-view-switch';
  viewSwitch.setAttribute('role', 'group');
  viewSwitch.setAttribute('aria-label', uiTextTW('切换浏览模式'));
  const btnCards = document.createElement('button');
  btnCards.type = 'button';
  btnCards.textContent = uiTextTW('借书卡');
  const btnShelf = document.createElement('button');
  btnShelf.type = 'button';
  btnShelf.textContent = uiTextTW('书脊架');
  viewSwitch.append(btnCards, btnShelf);
  header.append(titleBlock, viewSwitch);

  const toolbar = document.createElement('div');
  toolbar.className = 'bs-toolbar';
  const catsHost = document.createElement('div');
  catsHost.className = 'bs-cats';
  const searchWrap = document.createElement('div');
  searchWrap.className = 'bs-search';
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.placeholder = uiTextTW('搜歌名、原著书名或作家…');
  searchInput.setAttribute('aria-label', uiTextTW('搜索书架典故'));
  searchWrap.append(searchInput);
  toolbar.append(catsHost, searchWrap);

  const stage = document.createElement('div');
  stage.className = 'bs-stage';

  page.append(header, toolbar, stage);
  host.replaceChildren(page);

  const filtered = () => {
    const q = keyword.trim().toLowerCase();
    return BOOKSHELF_ENTRIES.filter(b => {
      if (savedCat !== 'all' && b.cat !== savedCat) return false;
      if (!q) return true;
      return [b.book, b.orig, b.author, b.song, b.album, b.lyric, b.synopsis]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  };

  /** 打开对开书页详览：左侧展示真实官方封面 + 原著铭牌，右侧呈现歌词摘录与原著概要（不做过度解读）。 */
  const openBookSpread = (entry: BookshelfEntry) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'bs-modal';
    dialog.setAttribute('aria-label', uiTextTW(entry.book));

    const spread = document.createElement('div');
    spread.className = 'bs-spread';

    const left = document.createElement('div');
    left.className = 'bs-spread-left';
    const coverFrame = document.createElement('div');
    coverFrame.className = 'bs-cover-frame';
    const coverImg = document.createElement('img');
    coverImg.src = OFFICIAL_MARK_DATA_URL;
    coverImg.alt = entry.song;
    coverImg.addEventListener('error', () => {
      if (coverImg.src === OFFICIAL_MARK_DATA_URL) return;
      coverImg.classList.remove('is-art');
      coverImg.src = OFFICIAL_MARK_DATA_URL;
    });
    coverFrame.append(coverImg);
    void resolveBookCover(api, entry).then(url => {
      if (coverImg.isConnected && url) {
        coverImg.src = url;
        coverImg.classList.toggle('is-art', !isOfficialMarkSrc(url));
      }
    });

    const plateMeta = document.createElement('div');
    plateMeta.className = 'bs-plate-meta';
    const callNo = document.createElement('span');
    callNo.className = 'bs-plate-cat';
    callNo.textContent = `${entry.no} · ${uiTextTW(entry.catLabel)}`;
    const titleEl = document.createElement('h2');
    titleEl.textContent = uiTextTW(entry.book);
    const authorEl = document.createElement('p');
    authorEl.className = 'bs-plate-author';
    authorEl.textContent = uiTextTW(entry.author);
    const origEl = document.createElement('p');
    origEl.className = 'bs-plate-orig';
    origEl.textContent = displaySource(entry.orig);
    plateMeta.append(callNo, titleEl, authorEl, origEl);
    left.append(coverFrame, plateMeta);

    const right = document.createElement('div');
    right.className = 'bs-spread-right';
    const topBar = document.createElement('div');
    topBar.className = 'bs-spread-top';
    const songTag = document.createElement('span');
    songTag.className = 'bs-spread-song';
    songTag.textContent = `${uiTextTW("♪ 关联曲目 · ")}${entry.song}（《${entry.album}》）`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'bs-close';
    closeBtn.textContent = uiTextTW('合上书页 (Esc)');
    closeBtn.onclick = () => dialog.close();
    topBar.append(songTag, closeBtn);

    const lyricSec = document.createElement('div');
    const lyricKicker = document.createElement('div');
    lyricKicker.className = 'bs-kicker';
    lyricKicker.textContent = uiTextTW('LYRIC EXCERPT · 歌词摘录');
    const quote = document.createElement('blockquote');
    quote.className = 'bs-spread-quote';
    quote.textContent = entry.lyric;
    lyricSec.append(lyricKicker, quote);

    const workSec = document.createElement('div');
    const workKicker = document.createElement('div');
    workKicker.className = 'bs-kicker';
    workKicker.textContent = uiTextTW('ORIGINAL WORK · 原著概要');
    const desc = document.createElement('p');
    desc.className = 'bs-spread-desc';
    desc.textContent = uiTextTW(entry.synopsis);
    workSec.append(workKicker, desc);
    if (entry.source) {
      const source = document.createElement('a');
      source.className = 'bs-plate-orig';
      source.href = entry.source;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      source.textContent = uiTextTW('出处 ↗');
      workSec.append(source);
    }

    const foot = document.createElement('div');
    foot.className = 'bs-spread-foot';
    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'primary bs-primary-play';
    playBtn.textContent = `${uiTextTW("▶ 聆听《")}${entry.playTitle}》`;
    playBtn.onclick = () => {
      dialog.close();
      const request = bookshelfPlayback(entry);
      if (request) onPlaySong(request.title, request.artist, request.album);
    };
    if (entry.playTitle) foot.append(playBtn);
    if (onOpenRelease) {
      const albumBtn = document.createElement('button');
      albumBtn.type = 'button';
      albumBtn.className = 'quiet';
      albumBtn.textContent = `${uiTextTW("翻阅专辑《")}${entry.album}》 →`;
      albumBtn.onclick = () => {
        dialog.close();
        onOpenRelease(entry.releaseId);
      };
      foot.append(albumBtn);
    }

    right.append(topBar);
    if (entry.lyric) right.append(lyricSec);
    right.append(workSec, foot);
    spread.append(left, right);
    dialog.append(spread);
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  };

  const renderCats = () => {
    catsHost.replaceChildren();
    for (const c of CATS) {
      const count = c.id === 'all' ? BOOKSHELF_ENTRIES.length : BOOKSHELF_ENTRIES.filter(b => b.cat === c.id).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bs-cat-btn' + (c.id === savedCat ? ' is-active' : '');
      const label = document.createElement('span');
      label.textContent = uiTextTW(c.label);
      const num = document.createElement('span');
      num.className = 'bs-cat-count';
      num.textContent = String(count);
      btn.append(label, num);
      btn.onclick = () => {
        savedCat = c.id;
        renderCats();
        renderStage();
      };
      catsHost.append(btn);
    }
  };

  const syncViewButtons = () => {
    btnCards.classList.toggle('is-active', savedView === 'cards');
    btnShelf.classList.toggle('is-active', savedView === 'shelf');
  };

  const renderStage = () => {
    const list = filtered();
    stage.replaceChildren();
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'bs-empty';
      empty.textContent = uiTextTW('书架上暂未找到匹配的典故条目。');
      stage.append(empty);
      return;
    }

    if (savedView === 'cards') {
      const grid = document.createElement('div');
      grid.className = 'bs-card-grid';
      for (const b of list) {
        const card = document.createElement('article');
        card.className = 'bs-card';

        const meta = document.createElement('div');
        meta.className = 'bs-card-meta';
        const call = document.createElement('span');
        call.className = 'bs-call-no';
        call.textContent = b.no;
        const album = document.createElement('span');
        album.className = 'bs-album-tag';
        album.textContent = b.album;
        meta.append(call, album);

        const head = document.createElement('div');
        head.className = 'bs-work-head';
        const title = document.createElement('h2');
        title.className = 'bs-book-title';
        title.textContent = uiTextTW(b.book);
        const author = document.createElement('span');
        author.className = 'bs-book-author';
        author.textContent = uiTextTW(b.author);
        head.append(title, author);

        const orig = document.createElement('p');
        orig.className = 'bs-book-orig';
        orig.textContent = displaySource(b.orig);

        const echo = document.createElement('div');
        echo.className = 'bs-echo-box';
        echo.title = uiTextTW('点击翻阅封面与原著概要');
        const songLine = document.createElement('div');
        songLine.className = 'bs-echo-song';
        songLine.textContent = `${uiTextTW("♪ 对应曲目 · ")}${b.song}`;
        const lyricLine = document.createElement('p');
        lyricLine.className = 'bs-echo-lyric';
        lyricLine.textContent = b.lyric;
        echo.append(songLine);
        if (b.lyric) echo.append(lyricLine);
        echo.onclick = () => openBookSpread(b);

        const foot = document.createElement('div');
        foot.className = 'bs-card-foot';
        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'bs-play-btn';
        playBtn.textContent = `${uiTextTW("▶ 聆听《")}${b.playTitle}》`;
        playBtn.onclick = event => {
          event.stopPropagation();
          const request = bookshelfPlayback(b);
          if (request) onPlaySong(request.title, request.artist, request.album);
        };
        const readBtn = document.createElement('button');
        readBtn.type = 'button';
        readBtn.className = 'bs-read-btn';
        readBtn.textContent = uiTextTW('翻阅详情 →');
        readBtn.onclick = () => openBookSpread(b);
        if (b.playTitle) foot.append(playBtn);
        foot.append(readBtn);

        card.append(meta, head, orig, echo, foot);
        grid.append(card);
      }
      stage.append(grid);
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'bs-shelf-wrap';
      const perRow = 8;
      for (let i = 0; i < list.length; i += perRow) {
        const row = document.createElement('div');
        row.className = 'bs-shelf-row';
        for (const b of list.slice(i, i + perRow)) {
          const spine = document.createElement('button');
          spine.type = 'button';
          spine.className = 'bs-spine';
          spine.style.setProperty('--bs-spine-band', b.band);
          spine.title = `${b.book}（${b.author}） → ${b.song}`;

          const noEl = document.createElement('span');
          noEl.className = 'bs-spine-no';
          noEl.textContent = b.no.replace('LIT · ', '');
          const titleEl = document.createElement('span');
          titleEl.className = 'bs-spine-title';
          titleEl.textContent = uiTextTW(b.book.replace(/[《》]/g, '').split(' / ')[0]);
          const songEl = document.createElement('span');
          songEl.className = 'bs-spine-song';
          songEl.textContent = b.song;

          spine.append(noEl, titleEl, songEl);
          spine.onclick = () => openBookSpread(b);
          row.append(spine);
        }
        wrap.append(row);
      }
      stage.append(wrap);
    }
  };

  btnCards.onclick = () => {
    savedView = 'cards';
    syncViewButtons();
    renderStage();
  };
  btnShelf.onclick = () => {
    savedView = 'shelf';
    syncViewButtons();
    renderStage();
  };
  searchInput.addEventListener('input', () => {
    keyword = searchInput.value;
    renderStage();
  });

  syncViewButtons();
  renderCats();
  renderStage();
}
