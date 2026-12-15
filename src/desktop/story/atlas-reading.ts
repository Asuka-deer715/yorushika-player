import { readerSources } from './notes-books.js';
import { storyText } from './story-volumes.js';
import { trackReferences } from './atlas-notes.js';
import { bilibiliRepost } from './atlas-evidence.js';
import { atlasText } from './atlas-text.js';
import { interfaceLanguage, t } from '../localization/i18n.js';
import { bookReadings } from './reading-books.js';
import { letterReadings } from './reading-letters.js';
import { recordReadings } from './reading-records.js';
import { revealAtlas } from './story-animation.js';

const pages = { ...bookReadings, ...letterReadings, ...recordReadings };
type Reference = { label: string; url: string };

export function readingFor(url: string) {
  const lang = interfaceLanguage();
  const page = Object.hasOwn(pages, url) ? pages[url] : undefined;
  return page?.map(([zh, ja, en]) => lang === 'ja' ? ja : lang === 'en' ? en : atlasText(zh));
}

function label(ref: Reference) {
  if (ref.label === '書簡型小説') return t('书信体小说');
  if (ref.label === 'Digital Album') return t('数字专辑');
  if (ref.label.includes('Discography')) return ref.label.replace('Discography', t('官方曲目表'));
  return ref.label;
}

// Reading the notes never launches a browser or relies on a network connection.
export function sourceButtons(container: HTMLElement, refs: readonly Reference[]) {
  refs.forEach((ref, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'atlas-source';
    button.dataset.atlasAction = 'source';
    button.textContent = label(ref);
    button.setAttribute('aria-haspopup', 'dialog');
    button.onclick = () => readSource(button, refs, index);
    container.append(button);
  });
}

function readSource(trigger: HTMLElement, refs: readonly Reference[], start: number) {
  const parent = trigger.closest<HTMLElement>('.song-atlas');
  if (!parent?.isConnected || parent.querySelector('.atlas-reading')) return;
  const sheet = document.createElement('dialog');
  sheet.className = 'atlas-reading';
  sheet.setAttribute('aria-labelledby', 'reading-title');
  const header = document.createElement('header');
  const category = document.createElement('span');
  category.textContent = t('资料摘记');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'atlas-close';
  close.setAttribute('aria-label', t('关闭'));
  close.textContent = '×';
  close.onclick = () => sheet.close();
  header.append(category, close);
  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', t('资料来源'));
  const body = document.createElement('article');
  const title = document.createElement('h3');
  title.id = 'reading-title';
  title.tabIndex = -1;
  title.autofocus = true;
  const foot = document.createElement('footer');
  const external = document.createElement('button');
  external.type = 'button';
  external.textContent = t('阅读原文') + ' ↗';
  const status = document.createElement('span');
  status.role = 'status';
  foot.append(external, status);
  const tabs = refs.map((ref, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label(ref);
    button.onclick = () => render(index);
    nav.append(button);
    return button;
  });
  sheet.append(header, nav, body, foot);
  // Keep the sheet outside the two replaceable views. Listening can unlock
  // the underlying chapter while the reader is midway through a paragraph.
  parent.append(sheet);
  sheet.onkeydown = event => event.stopPropagation();
  sheet.onclose = () => {
    sheet.remove();
    if (!parent.isConnected) return;
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
    else parent.querySelector<HTMLElement>('.atlas-heading [aria-pressed=true], .atlas-close')?.focus({ preventScroll: true });
  };
  let current = -1;
  function render(index: number) {
    if (index === current) return;
    current = index;
    const ref = refs[index];
    const [heading, ...paragraphs] = readingFor(ref.url) ?? [label(ref), t('暂时无法打开资料。')];
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
    title.textContent = heading;
    body.replaceChildren(title, ...paragraphs.map(text => {
      const p = document.createElement('p');
      p.textContent = text;
      return p;
    }));
    body.setAttribute('aria-live', 'polite');
    status.textContent = '';
    external.title = ref.url;
    external.onclick = async () => {
      try { await window.storySources.open(ref.url); }
      catch { if (current === index) status.textContent = t('暂时无法打开资料。'); }
    };
    sheet.scrollTop = 0;
    if (sheet.open) revealAtlas([body], 'turn');
  }
  render(start);
  sheet.showModal();
  revealAtlas([body], 'enter');
}

// Use the existing allowlisted external-link bridge, never a renderer navigation.
export function citation(label: string, url: string, status: HTMLElement, className = 'atlas-citation') {
  function external(name: string, destination: string) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.title = destination;
    button.textContent = name + ' ↗';
    button.onclick = async () => {
      status.textContent = '';
      try { await window.storySources.open(destination); }
      catch { status.textContent = t('暂时无法打开资料。'); }
    };
    return button;
  }
  const repost = bilibiliRepost(url);
  if (!repost) return external(label, url);
  const group = document.createElement('span');
  group.className = 'atlas-video-links';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', label);
  const bili = storyText(['B 站转载', 'Bilibili 転載', 'Bilibili repost']);
  group.append(label, external(bili, repost), external('YouTube', url));
  return group;
}

// Keep the song's evidence distinct from the chapter's longer reading notes.
export function trackLinks(release: string, index: number, tieOnly = false) {
  const row = document.createElement('div');
  row.className = 'atlas-evidence';
  const refs = trackReferences(release, index);
  if (!refs) return row;
  const status = document.createElement('span');
  status.role = 'status';
  function link(label: string, url: string, className = 'atlas-citation') {
    // This interview is not accessible from all regions. Keep the source
    // identifiable and its offline notes available even without the article.
    if (url === 'https://spice.eplus.jp/articles/65707') {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = className;
      button.title = url;
      button.textContent = label + ' · SPICE';
      button.setAttribute('aria-haspopup', 'dialog');
      button.onclick = () => readSource(button, [{ label: 'SPICE', url }], 0);
      row.append(button);
      return;
    }
    row.append(citation(label, url, status, className));
  }
  if (refs.tieIn) {
    const [zh, ja, en, url] = refs.tieIn;
    const lang = interfaceLanguage();
    const label = lang === 'ja' ? ja : lang === 'en' ? en : atlasText(zh, true);
    if (tieOnly || ![refs.source, refs.image, refs.live?.url].includes(url)) {
      link(label, url, 'atlas-tie-in');
    } else {
      const credit = document.createElement('span');
      credit.className = 'atlas-tie-in';
      credit.textContent = label;
      row.append(credit);
    }
  }
  if (tieOnly) {
    row.append(status);
    return row;
  }
  link(readerSources.has(refs.source)
    ? storyText(['听众笔记', 'リスナーの記録', 'Listener notes'])
    : t('本曲出处'), refs.source);
  if (refs.image) link(t('画面参考'), refs.image);
  if (refs.live) link('Live · ' + refs.live.show, refs.live.url);
  row.append(status);
  return row;
}
