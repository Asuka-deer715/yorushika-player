import { sourceButtons } from './atlas-reading.js';
import { atlasTranslate as t } from './atlas-text.js';
import { storyText, type StoryChapterKey, type StorySourceKey } from './story-volumes.js';
import { sectionReferences } from './section-references.js';
import { accounts, sources } from './story-library.js';

export const connections: readonly { from: StoryChapterKey; to: StoryChapterKey; kind: string; note: string }[] = [
  { from: 'curtain', to: 'last-train', kind: '再度收录', note: '《透明エレジー》和《ウミユリ海底譚》在两张唱片里的位置不同。' },
  { from: 'last-train', to: 'curtain', kind: '再度收录', note: '翻回同人专辑，也能找到《ウミユリ海底譚》。' },
  { from: 'moonwalk', to: 'portrait', kind: '曲目对照', note: '《月を歩いている》取材于童话，《幻燈》的《都落ち》取材于《万叶集》。' },
  { from: 'summer', to: 'encore-rebirth', kind: '演出解读', note: 'Fanplus 在《前世》的演出评论里，把这两首歌听成了一场隔了几世的重逢。' },
  { from: 'encore-rebirth', to: 'summer-promise', kind: '曲目对照', note: '回到《言って。》里那场站台之约，再听《雲と幽霊》。' },
  { from: 'summer', to: 'portrait-wind', kind: '再度收录', note: '《靴の花火》在《幻燈》第一章里排在《又三郎》后面。' },
  { from: 'encore', to: 'second-person', kind: '创作缘起', note: '写《ヒッチコック》时想过的少年，后来有了整本书信。' },
  { from: 'encore-rebirth', to: 'plagiarism-room', kind: '再度收录', note: '两张唱片都收录了《爆弾魔》，曲序从第三首变为第四首。' },
  { from: 'prologue', to: 'elma-journey', kind: '故事续篇', note: '艾尔玛读过艾米的信，也到瑞典旅行，写下日记。' },
  { from: 'meeting', to: 'elma-journey', kind: '两种视角', note: '把《詩書きとコーヒー》和《雨とカプチーノ》放在一起听。' },
  { from: 'amy-departure', to: 'echo', kind: '编曲呼应', note: 'n-buna 说，《声》原样沿用了《パレード》的重复乐句。' },
  { from: 'amy-journey', to: 'echo', kind: '两种视角', note: '一首叫《エルマ》，一首叫《エイミー》。都是第十二首。' },
  { from: 'elma-journey', to: 'prologue', kind: '故事起点', note: '沿着日记，回到木箱刚刚送到的那天。' },
  { from: 'echo', to: 'amy-journey', kind: '两种视角', note: '在《エイミー》里，艾尔玛引用了《エルマ》的诗句。' },
  { from: 'plagiarism', to: 'creation', kind: '创作对题', note: '同一时期写下的歌，分别落进了《盗作》和《創作》。' },
  { from: 'plagiarism-room', to: 'encore-rebirth', kind: '再度收录', note: '《爆弾魔》还在两年前的迷你专辑里。' },
  { from: 'creation', to: 'plagiarism-room', kind: '创作对题', note: '《春泥棒》写的是《盗作》中男子和妻子一同赏樱的场景。' },
  { from: 'creation-sounds', to: 'plagiarism', kind: '创作对题', note: 'n-buna 把器乐曲《創作》视为对《盗作》中原创性问题的一种回答。' },
  { from: 'portrait', to: 'animals', kind: '画集下篇', note: '在画集的后半本，作曲家和画家交换了先后。' },
  { from: 'portrait-wind', to: 'summer', kind: '再度收录', note: '《靴の花火》也在第一张迷你专辑里。' },
  { from: 'animals', to: 'portrait', kind: '画集上篇', note: '回到先写音乐的那一章。' },
  { from: 'second-person', to: 'encore', kind: '创作缘起', note: '回到最早向老师发问的《ヒッチコック》。' },
];

// Keep paraphrases visibly separate from the titles, primary sources and
// editorial connections. Do not put reconstructed speech in anyone's mouth.
interface Reading {
  key: StoryChapterKey;
  source: StorySourceKey;
  label: string;
  title: string;
  text: string;
  more: string;
}

export function openInterviewReader(
  trigger: HTMLButtonElement, pages: Reading[], initial: number,
  destination: (key: StoryChapterKey) => string, jump: (key: StoryChapterKey) => void,
  select: (index: number) => void,
) {
  const host = trigger.closest<HTMLElement>('.atlas-timeline');
  const root = trigger.closest<HTMLElement>('.song-atlas');
  if (!host || !root) return;
  const scroll = root.scrollTop;
  const previous = Array.from(host.children) as HTMLElement[];
  previous.forEach(child => child.hidden = true);
  const article = document.createElement('article');
  article.className = 'story-detail-page atlas-reader';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'story-detail-back';
  back.textContent = '← ' + t('返回循歌而行');
  let at = initial;
  const close = (sync = true) => {
    article.remove();
    previous.forEach(child => child.hidden = false);
    if (!sync) return;
    select(at);
    root.scrollTop = at === initial ? scroll : 0;
    host.querySelector<HTMLButtonElement>('.atlas-interview')?.focus({ preventScroll: true });
  };
  back.onclick = () => close();
  const heading = document.createElement('h2');
  heading.tabIndex = -1;
  const folio = document.createElement('small');
  const nav = document.createElement('nav');
  nav.className = 'atlas-read-nav';
  const turn = (offset: number) => {
    if (!pages[at + offset]) return;
    at += offset;
    showPage();
  };
  const buttons = [-1, 1].map(offset => {
    const button = document.createElement('button');
    button.type = 'button';
    button.onclick = () => turn(offset);
    nav.append(button);
    return button;
  });
  nav.hidden = pages.length === 1;
  article.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    turn(event.key === 'ArrowLeft' ? -1 : 1);
  });
  const showPage = () => {
    const page = pages[at];
    article.dataset.chapter = page.key;
    folio.textContent = page.label;
    heading.textContent = page.title;
    article.replaceChildren(back, folio, heading);
    for (const text of [page.text, page.more]) {
      const p = document.createElement('p');
      p.className = 'atlas-narrative';
      p.textContent = text;
      article.append(p);
    }
    buttons.forEach((button, i) => {
      const part = pages[at + (i ? 1 : -1)];
      button.hidden = !part;
      if (part) button.textContent = i ? part.title + ' →' : '← ' + part.title;
    });
    article.append(nav);
    appendNotes(article, page, destination, key => { close(false); jump(key); });
    root.scrollTop = 0;
    heading.focus({ preventScroll: true });
  };
  host.append(article);
  showPage();
}

function appendNotes(
  article: HTMLElement, { key, source }: Reading,
  destination: (key: StoryChapterKey) => string, jump: (key: StoryChapterKey) => void,
) {
  const paragraph = document.createElement('p');
  paragraph.textContent = t(accounts[source]);
  const byline = document.createElement('small');
  byline.textContent = ['curtain', 'moonwalk', 'plagiarism-boy'].includes(source) ? t('发行资料摘记') : t('访谈摘记');
  const notes = document.createElement('div');
  notes.className = 'atlas-reading-notes';
  notes.append(byline, paragraph);
  const foot = document.createElement('div');
  foot.className = 'atlas-sources';
  sourceButtons(foot, sources[source]);
  notes.append(foot);
  // The original interview opens an offline reading sheet. Section citations
  // point to the exact external source and are marked separately.
  const originals = document.createElement('div');
  originals.className = 'atlas-evidence atlas-originals';
  const label = document.createElement('small');
  label.textContent = storyText(['本节出处', 'この節の出典', 'Sources for this section']);
  const status = document.createElement('span');
  status.role = 'status';
  originals.append(label);
  for (const ref of sectionReferences[key]) {
    // SPICE is already available in the offline notes below.
    if (ref.url === 'https://spice.eplus.jp/articles/65707') continue;
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'atlas-citation';
    link.title = ref.url;
    link.textContent = ref.label + ' ↗';
    link.onclick = async () => {
      status.textContent = '';
      try { await window.storySources.open(ref.url); }
      catch { status.textContent = t('暂时无法打开资料。'); }
    };
    originals.append(link);
  }
  originals.append(status);
  article.append(originals, notes);
  for (const relation of connections.filter(r => r.from === key)) {
    const row = document.createElement('section');
    const type = document.createElement('small');
    type.textContent = t(relation.kind);
    const note = document.createElement('p');
    note.textContent = t(relation.note);
    const target = document.createElement('button');
    target.type = 'button';
    target.textContent = destination(relation.to) + '  →';
    target.onclick = () => jump(relation.to);
    row.append(type, note, target);
    article.append(row);
  }
}
