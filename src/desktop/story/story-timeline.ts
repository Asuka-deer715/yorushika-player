import {scatterStoryCards} from './story-reset-motion.js';
import {resetStoryUnlockState} from './story-unlock.js';
import { translateMarkup, t } from '../localization/i18n.js';
import { releaseCover } from '../catalog/catalog-artwork.js';
import { releases } from '../catalog/catalog-data.js';
import { animateStoryTimeline } from './story-animation.js';
import { mountStoryDetails } from './story-details.js';
import { mountStoryMaterials } from './story-materials.js';
import type { StoryGroup } from './story-material-groups.js';
import {
  KEEPSAKE_TITLES,
  loadStoryUnlockState,
  type StoryChapterKey,
} from './story-unlock.js';

type Source = { label: string; url: string };
type Chapter = { key: StoryChapterKey; label: string; title: string; text: string; note?: string; sources: Source[]; id: string };

const official = (url: string): Source => ({ label: t('官方资料'), url });
const interview = (url: string): Source => ({ label: t('创作者访谈'), url });
const amy = 'https://music.fanplus.co.jp/news/20190413321e430f7';
const elma = 'https://sp.universal-music.co.jp/yorushika/elma/';

const chapters: Chapter[] = [
  {
    key: 'prologue',
    id: '6',
    label: t('序章 · 作品背景'),
    title: t('两张专辑，一段彼此回应的故事'),
    text: t('《だから僕は音楽を辞めた》与《エルマ》围绕艾米和艾尔玛展开。前者以一位离开音乐的青年及他写给艾尔玛的歌与信为线索；后者换到艾尔玛的视角，追随他的足迹。它们更像两个人留下的记录，而不是按章节写明的小说。'),
    sources: [interview(amy), official(elma)],
  },
  {
    key: 'meeting',
    id: '6',
    label: t('第一章 · 相遇与留下的声音'),
    title: t('艾米与艾尔玛'),
    text: t('艾米与艾尔玛共同度过了一段重要的时光，音乐也成为连接两人的方式。创作者在采访中没有把他们的关系限定成某一种身份；比起急着给关系命名，可以先留意歌曲中反复出现的记忆、距离与表达。'),
    note: t('人物关系与相遇细节有不同读法；这里保留作品的开放性。'),
    sources: [interview(amy)],
  },
  {
    key: 'amy-journey',
    id: '6',
    label: t('第二章 · 艾米的旅途'),
    title: t('离开、远行与写给她的信'),
    text: t('在第一张专辑的设定中，离开音乐的青年踏上旅途，将自己的歌、歌词与信件寄给艾尔玛。那些作品把旅途中的风景与对过去的回望交织在一起，逐渐构成他留给她的声音。'),
    sources: [interview(amy), official(elma)],
  },
  {
    key: 'elma-journey',
    id: '2',
    label: t('第三章 · 艾尔玛的旅途'),
    title: t('沿着信件中的足迹前行'),
    text: t('第二张专辑将视角交给艾尔玛：她前往青年曾经到过的地方，在沿途的街景、教堂与海边重新面对两人之间的记忆。日记与歌曲共同构成她对这段旅途的记录。'),
    note: t('旅途中的地点与场景可以结合日记和歌曲阅读。'),
    sources: [official(elma)],
  },
  {
    key: 'echo',
    id: '2',
    label: t('第四章 · 回声'),
    title: t('从《エルマ》到《エイミー》'),
    text: t('两张专辑各有一首以对方名字命名的歌曲。把它们放在一起听，可以留意叙事视角如何变化：从写给某个人，到留下的人如何重新理解这段关系。'),
    note: t('“回应”和人物内心的具体解释属于听众视角，并非唯一答案。'),
    sources: [official(elma)],
  },
  {
    key: 'plagiarism',
    id: '15',
    label: '2020.07.29',
    title: '盗作',
    text: t('故事转换到另一位人物：一名盗用音乐的男子。官方介绍将专辑与一本描写其独白和与少年相遇的小说联系起来。'),
    sources: [official('https://yorushika.com/news/detail/11127')],
  },
  {
    key: 'creation',
    id: '18',
    label: '2021.01.27',
    title: '創作',
    text: t('以春为主题的 EP。创作者曾在采访中讨论“盗作”与“创作”的关系；概念上的呼应不等于可以直接认定两部作品是同一条人物剧情。'),
    sources: [official('https://sp.universal-music.co.jp/yorushika/sousaku/')],
  },
];

const storyAdditions: Record<StoryChapterKey, string> = {
  prologue: '专辑的线索从一只寄到艾尔玛手中的木箱展开：里面收有青年旅途中写下的音乐与书信。续作则以她收到信件后的旅行为视角，让两张唱片形成前后呼应。',
  meeting: '两人的相处并没有被官方解释成一段完整的传记。可以从书信、歌曲和后来留下的日记，感受音乐如何将他们的记忆连接起来。',
  'amy-journey': '青年在瑞典旅行时写下音乐与信件。专辑以艾尔玛打开木箱、开始阅读的瞬间作为叙事起点，听众也由此逐渐接触他的旅途与心绪。',
  'elma-journey': '艾尔玛受到青年书信的影响，追寻他曾到过的地方。续作收录以她为视角的歌曲，限定版中的照片与日记则补充了这段旅途的呈现方式。',
  echo: '《エルマ》延续前作的故事，也改变了观看同一段记忆的角度。两首以人物命名的歌曲可以作为对照的聆听线索；各自的含义仍留给听众理解。',
  plagiarism: '《盗作》另起一个以音乐窃贼为中心的故事，通过小说与专辑共同呈现人物的独白。它与艾米、艾尔玛的故事并非已确认的同一叙事。',
  creation: '《創作》是一张以春为主题的五曲 EP，其中包括《春泥棒》和《嘘月》。它延续了对音乐与创作的思考，但人物之间的联系没有被官方确认为同一条故事线。',
};

const ALL_KEEPSAKES: StoryGroup[] = ['march14', 'ainijou', 'august31'];

function sourceButton(source: Source, index: number, count: number) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'quiet';
  button.textContent = source.label + (count > 1 ? ' ' + (index + 1) : '');
  button.onclick = () => void window.storySources.open(source.url);
  return button;
}

let showAllChapters = false;

/** 挂载故事时间线：默认按「听歌解锁」方式逐步显影篇章与小特典，并保留全部预览入口。 */
export function mountStoryTimeline(
  host: HTMLElement,
  open: (id: string) => void,
  animate = false,
  current?: () => { id: string; name: string } | null,
  changes?: EventTarget
) {
  let activeKeepsake: StoryGroup | null = null;
  let resetting=false;

  const renderTimeline = (runEntrance: boolean) => {
    if (!host.isConnected) return;
    const unlockState = loadStoryUnlockState();
    const unlockedChapters = chapters.filter(c => Boolean(unlockState.chapters[c.key]));
    const unlockedKeepsakes = ALL_KEEPSAKES.filter(g => Boolean(unlockState.keepsakes[g]));
    const visibleChapters = showAllChapters ? chapters : unlockedChapters;

    host.innerHTML = translateMarkup(
      '<h1>故事时间线 <span class="story-beta">Beta</span></h1><p>根据官方作品资料与创作者采访，沿人物经历阅读。含剧情信息；人物关系与故事细节保留想象空间。</p><p class="story-disclaimer">免责声明：本内容为非官方粉丝整理，与ヨルシカ及相关权利方无官方关联或背书。内容可能不准确，请勿以此为标准。资料及解读仅供交流，作品、图片与文字的权利归原权利人所有。</p>'
    );

    const progressBar = document.createElement('div');
    progressBar.className = 'story-controls story-unlock-bar';
    const progressText = document.createElement('span');
    progressText.textContent = `已拾得 ${unlockedChapters.length} / ${chapters.length} 篇章 · ${unlockedKeepsakes.length} / ${ALL_KEEPSAKES.length} 份小特典`;

    const actionGroup = document.createElement('div');
    const toggleAll = document.createElement('button');
    toggleAll.type = 'button';
    toggleAll.className = 'quiet story-preview-toggle';
    toggleAll.textContent = showAllChapters ? '仅看已拾得篇章' : '预览全部篇章';
    toggleAll.onclick = () => {
      showAllChapters = !showAllChapters;
      renderTimeline(false);
    };
    const options=document.createElement('details');options.className='story-options';
    const summary=document.createElement('summary');summary.textContent='···';summary.title='故事阅读选项';summary.setAttribute('aria-label','故事阅读选项');
    options.append(summary,toggleAll);actionGroup.append(options);
    const reset=document.createElement('button');reset.type='button';reset.className='icon-button story-reset';reset.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/></svg>';reset.title='重置探索进度，让卡片随风散去';reset.setAttribute('aria-label',reset.title);
    reset.disabled=!unlockedChapters.length&&!unlockedKeepsakes.length;
    reset.onclick=async()=>{if(resetting)return;resetting=true;reset.disabled=true;try{await scatterStoryCards(host);showAllChapters=false;activeKeepsake=null;resetStoryUnlockState();}finally{resetting=false;if(host.isConnected)renderTimeline(false);}};
    actionGroup.append(reset);

    if (visibleChapters.length) {
      const focusButton = document.createElement('button');
      focusButton.type = 'button';
      focusButton.className = 'quiet';
      focusButton.dataset.storyFocus = 'true';
      focusButton.textContent = '◎';focusButton.title=t('调整阅读位置');focusButton.setAttribute('aria-label',focusButton.title);
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'quiet';
      prevBtn.dataset.direction = 'previous';
      prevBtn.setAttribute('aria-label', '向左浏览时间线');
      prevBtn.textContent = '←';
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'quiet';
      nextBtn.dataset.direction = 'next';
      nextBtn.setAttribute('aria-label', '向右浏览时间线');
      nextBtn.textContent = '→';
      actionGroup.append(focusButton, prevBtn, nextBtn);
    }
    progressBar.append(progressText, actionGroup);
    host.append(progressBar);

    // 1. 尚未解锁任何篇章且未开启全部预览时，展示静谧的留白手账空态
    if (!visibleChapters.length) {
      const emptyBox = document.createElement('section');
      emptyBox.className = 'story-unopened';
      emptyBox.innerHTML =
        '<span class="story-unopened-eyebrow">UNOPENED LETTERS</span><h2>故事藏在旋律里</h2><p>此刻这本手账仍是空白。去播放一首属于《だから僕は音楽を辞めた》《エルマ》《盗作》或《創作》的歌曲，静静听上一小段，对应的故事篇章与小特典便会在这里缓缓显影。</p>';
      const emptyActions = document.createElement('div');
      emptyActions.className = 'story-unopened-actions';
      const goListen = document.createElement('button');
      goListen.type = 'button';
      goListen.className = 'primary';
      goListen.textContent = '去专辑挑一首歌';
      goListen.onclick = () => open('6');
      const peekAll = document.createElement('button');
      peekAll.type = 'button';
      peekAll.className = 'quiet';
      peekAll.textContent = '先预览全部篇章';
      peekAll.onclick = () => {
        showAllChapters = true;
        renderTimeline(true);
      };
      emptyActions.append(goListen, peekAll);
      emptyBox.append(emptyActions);
      host.append(emptyBox);
    } else {
      // 2. 渲染已解锁（或全部预览）的横向故事时间线
      const viewport = document.createElement('div');
      viewport.className = 'story-viewport';
      viewport.tabIndex = 0;
      viewport.setAttribute('aria-label', '故事时间线，可左右滚动');
      const track = document.createElement('div');
      track.className = 'story-track';
      viewport.append(track);
      host.append(viewport);

      const focusBtn = host.querySelector<HTMLButtonElement>('[data-story-focus]');
      if (focusBtn) {
        focusBtn.onclick = () => {
          const main = host.closest('main');
          if (!main) return;
          const target =
            main.scrollTop +
            viewport.getBoundingClientRect().top -
            main.getBoundingClientRect().top -
            Math.max(12, (main.clientHeight - viewport.offsetHeight) / 2);
          main.scrollTo({
            top: Math.max(0, target),
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          });
        };
      }

      for (const [index, node] of visibleChapters.entries()) {
        const record = unlockState.chapters[node.key];
        const article = document.createElement('article');
        article.className = 'story-node ' + (index % 2 ? 'below' : 'above') + (record ? ' unlocked' : ' preview-only');
        const marker = document.createElement('span');
        marker.className = 'story-marker';
        marker.setAttribute('aria-hidden', 'true');
        const body = document.createElement('div');
        body.className = 'story-node-body';
        const label = document.createElement('span');
        label.className = 'story-label';
        label.textContent = node.label;
        const inner = document.createElement('div');
        inner.className = 'story-node-inner';
        const artwork = document.createElement('div');
        artwork.className = 'story-artwork';
        const image = document.createElement('img');
        image.draggable = false;
        image.src = '../renderer/yorushika-official-mark.svg';
        image.alt = '';
        artwork.append(image);
        const release = releases.find(item => item.id === node.id);
        if (release) {
          void releaseCover(window.collection, release).then(url => {
            if (url && image.isConnected) {
              image.src = url;
              image.classList.add('has-artwork');
            }
          });
        }

        const copy = document.createElement('div');
        copy.className = 'story-copy';
        const heading = document.createElement('h2');
        heading.textContent = node.title;
        copy.append(heading);
        if (release) {
          const released = document.createElement('p');
          released.className = 'story-release-date';
          released.textContent = t('专辑发行 ·') + ' ' + release.date;
          copy.append(released);
        }
        const paragraph = document.createElement('p');
        paragraph.textContent = node.text;
        copy.append(paragraph);
        const extra = document.createElement('p');
        extra.textContent = t(storyAdditions[node.key]);
        copy.append(extra);
        if (node.note) {
          const note = document.createElement('p');
          note.className = 'story-note';
          note.textContent = t('阅读提示：') + node.note;
          copy.append(note);
        }

        const stamp = document.createElement('p');
        stamp.className = 'story-unlock-stamp';
        stamp.textContent = record
          ? `听《${record.songTitle}》时拾得 · ${record.unlockedAt}`
          : '预览模式 · 聆听该专辑曲目即可正式点亮';
        copy.append(stamp);

        const actions = document.createElement('div');
        actions.className = 'story-actions';
        const browse = document.createElement('button');
        browse.type = 'button';
        browse.className = 'quiet';
        browse.textContent = t('浏览作品');
        browse.disabled = !release;
        browse.onclick = () => open(node.id);
        actions.append(browse);
        node.sources.forEach(source => {
          const same = node.sources.filter(item => item.label === source.label);
          actions.append(sourceButton(source, same.indexOf(source), same.length));
        });
        mountStoryDetails(actions, node.key, node.title, node.label, node.text);
        copy.append(actions);

        inner.append(artwork, copy);
        body.append(label, inner);
        article.append(marker, body);
        track.append(article);
      }

      if (runEntrance) animateStoryTimeline(viewport, track);
      viewport.addEventListener('dragstart', event => event.preventDefault());
      let pointer: number | null = null;
      let startX = 0;
      let startScroll = 0;
      let dragging = false;
      viewport.addEventListener('pointerdown', event => {
        if (event.button !== 0 || (event.target as HTMLElement).closest('button,a,input,select')) return;
        pointer = event.pointerId;
        startX = event.clientX;
        startScroll = viewport.scrollLeft;
        dragging = false;
      });
      viewport.addEventListener('pointermove', event => {
        if (pointer !== event.pointerId) return;
        const distance = event.clientX - startX;
        if (!dragging && Math.abs(distance) > 5) {
          dragging = true;
          viewport.setPointerCapture(event.pointerId);
          viewport.classList.add('dragging');
        }
        if (dragging) {
          event.preventDefault();
          viewport.scrollLeft = startScroll - distance;
        }
      });
      const finish = (event: PointerEvent) => {
        if (pointer !== event.pointerId) return;
        pointer = null;
        viewport.classList.remove('dragging');
      };
      viewport.addEventListener('pointerup', finish);
      viewport.addEventListener('pointercancel', finish);
      for (const button of host.querySelectorAll<HTMLButtonElement>('[data-direction]')) {
        button.onclick = () =>
          viewport.scrollBy({
            left: (button.dataset.direction === 'next' ? 1 : -1) * Math.max(320, viewport.clientWidth * 0.7),
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          });
      }
    }

    // 3. 拾得的小特典陈列柜（点击已拾得的特典可直接展开照片与手记）
    const keepsakeSection = document.createElement('section');
    keepsakeSection.className = 'story-keepsakes';
    const ksHeading = document.createElement('div');
    ksHeading.className = 'story-keepsakes-head';
    ksHeading.innerHTML = '<h2>拾得的小特典</h2><p>在听歌的途中偶然留下的信笺、手稿与旅途照片。</p>';
    const ksGrid = document.createElement('div');
    ksGrid.className = 'story-keepsake-grid';
    const ksReader = document.createElement('div');
    ksReader.className = 'story-keepsake-reader';

    for (const group of ALL_KEEPSAKES) {
      const meta = KEEPSAKE_TITLES[group];
      const record = unlockState.keepsakes[group];
      const unlocked = Boolean(record) || showAllChapters;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'story-keepsake-card' + (unlocked ? ' unlocked' : ' locked');
      card.setAttribute('aria-pressed', String(activeKeepsake === group));
      card.disabled = !unlocked;
      const dateSpan = document.createElement('span');
      dateSpan.className = 'story-keepsake-date';
      dateSpan.textContent = unlocked ? meta.date : '未拆封';
      const titleEl = document.createElement('strong');
      titleEl.textContent = unlocked ? meta.title : '待从旋律中拾起';
      const sub = document.createElement('small');
      sub.textContent = record
        ? `听《${record.songTitle}》时拾得 · ${record.unlockedAt}`
        : unlocked
          ? '预览模式 · 点击翻阅'
          : meta.hint;
      card.append(dateSpan, titleEl, sub);
      card.onclick = () => {
        activeKeepsake = activeKeepsake === group ? null : group;
        renderTimeline(false);
      };
      ksGrid.append(card);
    }

    if (activeKeepsake && (unlockState.keepsakes[activeKeepsake] || showAllChapters)) {
      mountStoryMaterials(ksReader, current, changes, false, activeKeepsake);
    }

    keepsakeSection.append(ksHeading, ksGrid, ksReader);
    host.append(keepsakeSection);
  };

  renderTimeline(animate);

  // 若用户停留在故事时间线页面听歌，解锁瞬间自动显影更新
  const onUnlocked = () => {
    if (!host.isConnected) {
      window.removeEventListener('story-unlock-updated', onUnlocked);
      return;
    }
    if(!resetting)renderTimeline(false);
  };
  window.addEventListener('story-unlock-updated', onUnlocked);
}
