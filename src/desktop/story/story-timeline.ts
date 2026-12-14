import { songEchoes } from './song-echoes.js';
import { sunflowerBookmark } from './atlas-sunflower.js';
import { trackLinks } from './atlas-reading.js';
import { displayCatalogTitle } from '../../shared/song-aliases.js';
import { atlasNote, trackReferences } from './atlas-notes.js';
import { albumCaption, typesetTitle } from './atlas-jacket.js';
import { atlasTranslate as t } from './atlas-text.js';
import { formatText } from '../localization/i18n.js';
import { releases, type Release } from '../catalog/catalog-data.js';
import { revealAtlas } from './story-animation.js';
import { mountStoryAxis } from './story-axis.js';
import { mountStoryDetails } from './story-details.js';
import { sources } from './story-library.js';
import { openInterviewReader } from './story-interviews.js';
import { atlasArtist, atlasDate, type AtlasPage } from './atlas-editions.js';
import { canReadChapter, loadStoryUnlockState, resetStoryUnlockState, type StoryChapterKey } from './story-unlock.js';
import { sections, series, storyText } from './story-volumes.js';
import { releaseCover } from '../catalog/catalog-artwork.js';
import { describeRelease } from '../catalog/release-description.js';

const number = (n: number) => String(n).padStart(2, '0');

export const chapters = sections.map(part => {
  const album = releases.find(r => r.id === part.id)!;
  const heading = part.id === '30' ? (part.source === 'portrait' ? '夏の肖像' : '踊る動物') : album.name;
  const position = part.total > 1 ? number(part.number) + ' / ' + number(part.total) : album.date.slice(0, 4);
  return {
    key: part.key, id: part.id, source: part.source, cover: part.cover, heading,
    label: album.name + ' · ' + position,
    get title() { return storyText(part.title); },
    get text() { return storyText(part.text); },
    get more() { return storyText(part.more); },
    sources: sources[part.source],
  };
});
type Chapter = typeof chapters[number];

// Both views use the player's existing chapter assignments. A song opened from
// the record stays on the easel, even after visiting a neighbouring chapter.
export function storyStops(pages: readonly AtlasPage[], origin: AtlasPage) {
  return chapters.map(chapter => {
    const songs = pages.filter(page => page.chapterKey === chapter.key);
    const scene = songs.includes(origin) ? origin : songs.find(p => p.index + 1 === chapter.cover) ?? songs[0];
    return { chapter, songs, scene };
  });
}

// A single can be read in context without manufacturing a chapter or
// changing the progress total. Only the open edition gets a temporary place.
export function timelineEntries(pages: readonly AtlasPage[], origin: AtlasPage) {
  type Entry = {
    chapter: Chapter | { key: 'appendix'; id: string; heading: string; title: string; label: string; text: string };
    songs: AtlasPage[];
    scene: AtlasPage;
  };
  const entries: Entry[] = storyStops(pages, origin);
  if (origin.chapterKey) return entries;
  const { album } = origin;
  const next = entries.findIndex(e => e.scene.album.date > album.date);
  const artist = atlasArtist(album);
  entries.splice(next < 0 ? entries.length : next, 0, {
    chapter: {
      id: album.id, key: 'appendix', heading: album.name, label: t('单曲与合作') + ' · ' + album.date.slice(0, 4),
      title: artist, text: atlasNote(album.id, origin.index),
    },
    scene: origin, songs: pages.filter(page => page.album.id === album.id),
  });
  return entries;
}

interface TimelineActions {
  pages: readonly AtlasPage[];
  origin: AtlasPage;
  plate(page: AtlasPage, layer: 'scene' | 'stop' | 'echo'): HTMLElement;
  listen(page: AtlasPage): HTMLButtonElement;
  syncAudio(): void;
  isPreviewing(): boolean;
  turn(page: AtlasPage): void;
  openRelease(id: string): void;
  writeStory(): void;
  notify(message: string): void;
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, label?: string) {
  const el = document.createElement(tag);
  el.className = 'atlas-' + name;
  if (label) el.textContent = label;
  return el;
}

function control(name: string, label: string, action: () => void) {
  const el = node('button', name, label);
  el.type = 'button';
  el.onclick = action;
  return el;
}

type Entry = ReturnType<typeof timelineEntries>[number];

export function storyArcs(entries: Entry[]) {
  const arcs = series.map(group => ({
    albums: group.map(volume => releases.find(album => album.id === volume.id)!),
    entries: entries.filter(e => group.some(volume => volume.id === e.chapter.id)),
  }));
  // An appendix released between two linked albums must never split their story.
  const single = entries.find(e => e.chapter.key === 'appendix');
  if (single) {
    const album = single.scene.album;
    const next = arcs.findIndex(arc => arc.albums[0].date > album.date);
    arcs.splice(next < 0 ? arcs.length : next, 0, { albums: [album], entries: [single] });
  }
  return arcs;
}

// Don't cross a locked chapter to reach another unlocked page. A paired
// album, on the other hand, is a single reading sequence.
export function readingRun(entries: Entry[], at: number, state: ReturnType<typeof loadStoryUnlockState>, preview: boolean) {
  const canOpen = ({ chapter: { key } }: Entry) => key !== 'appendix' &&
    (preview || canReadChapter(state, key));
  if (!entries[at] || !canOpen(entries[at])) return;
  let start = at, end = at;
  while (start > 0 && canOpen(entries[start - 1])) start--;
  while (end + 1 < entries.length && canOpen(entries[end + 1])) end++;
  const pages = entries.slice(start, end + 1).flatMap(e => e.chapter.key === 'appendix' ? [] : [e.chapter]);
  return { start, pages };
}

function sleeves(albums: Release[]) {
  const stack = node('span', 'sleeves');
  stack.setAttribute('aria-hidden', 'true');
  for (const album of albums) {
    const jacket = node('span', 'sleeve', album.name);
    jacket.lang = 'ja';
    stack.append(jacket);
    void releaseCover(window.collection, album).then(url => {
      if (!url) return;
      const image = new Image();
      image.alt = '';
      image.onload = () => jacket.replaceChildren(image);
      image.src = url;
    }).catch(() => { /* The typeset sleeve remains available offline. */ });
  }
  return stack;
}

function introduction(albums: Release[]) {
  // n-buna discusses both pairs in the interviews for エルマ and 創作.
  if (albums[0].id === '6') return storyText([
    '艾米把旅途中的信和歌装进木箱，寄给艾尔玛。后来，艾尔玛沿着他的足迹走过瑞典，写下自己的日记。',
    'エイミーは旅の途中で書いた手紙と曲を木箱に詰め、エルマに送る。やがてエルマは彼の足跡を追ってスウェーデンを旅し、日記を綴る。',
    'Amy sends Elma a wooden box of letters and songs from his travels. Later, she follows his footsteps across Sweden and keeps a diary of her own.',
  ]);
  if (albums[0].id === '15') return storyText([
    '《盗作》里，偷音乐的男人讲起了自己的往事。听到《創作》里的《春泥棒》，又回到他和妻子一起看樱花的那天。',
    '『盗作』で、音楽を盗む男が半生を語る。『創作』の「春泥棒」では、男が妻と桜を見たあの日に戻る。',
    'In 盗作, a man who steals music tells his life story. On the EP 創作, the song 春泥棒 returns to the day he and his wife watched the cherry blossoms.',
  ]);
  return describeRelease(albums[0]);
}

function dates(albums: Release[], short = false) {
  const labels = albums.map(album => short ? album.date.slice(0, 4) : atlasDate(album));
  return [...new Set(labels)].join(' – ');
}

export function mountStoryTimeline(
  host: HTMLElement, tools: HTMLElement, key: StoryChapterKey | 'appendix', actions: TimelineActions, signal: AbortSignal,
  startAtAlbums = false,
) {
  const arcs = storyArcs(timelineEntries(actions.pages, actions.origin));
  const dialog = host.closest('dialog')!;
  const position = arcs.map(arc => Math.max(0, arc.entries.findIndex(e => e.chapter.key === key)));
  let current = Math.max(0, arcs.findIndex(arc => arc.entries.some(e => e.chapter.key === key)));
  let outer = startAtAlbums || arcs[current].entries.length === 1;
  const selected = () => arcs[current].entries[position[current]];
  const cursor = () => outer ? current : position[current];
  let railEvents: AbortController;
  let go: ReturnType<typeof mountStoryAxis>;
  let markers: HTMLButtonElement[] = [];
  let pending = false;
  const progress = node('span', 'progress');
  const options = node('details', 'options');
  const summary = node('summary', 'more', '···');
  summary.setAttribute('aria-label', t('故事阅读选项'));
  const menu = node('div', 'menu');
  const reset = control('reset', t('重置探索进度'), () => {
    options.open = false;
    if (!window.confirm(t('确定清空听歌探索进度吗？'))) return;
    resetStoryUnlockState();
  });
  menu.append(control('write', t('书写你的故事'), actions.writeStory), reset);
  options.append(summary, menu);
  const backToAlbums = control('back-albums', '← ' + storyText(['专辑时间线', 'アルバム年表', 'Albums']), overview);
  const chooser = node('select', 'chooser');
  const picker = node('label', 'picker');
  tools.replaceChildren(backToAlbums, picker, progress, options);
  chooser.onchange = () => go(chooser.selectedIndex);
  const stage = node('article', 'stage');
  stage.setAttribute('aria-live', 'polite');
  const navigation = node('nav', 'navigation');
  navigation.setAttribute('aria-label', t('按章节浏览'));
  const axis = node('div', 'axis');
  axis.setAttribute('role', 'group');
  axis.setAttribute('aria-label', t('故事时间线，可左右滚动'));
  const rail = node('div', 'rail');
  axis.append(rail);
  const prev = control('previous', '←', () => go(cursor() - 1));
  const next = control('next', '→', () => go(cursor() + 1));
  prev.setAttribute('aria-label', t('向左浏览时间线'));
  next.setAttribute('aria-label', t('向右浏览时间线'));
  const spines = node('div', 'spines');
  const threads = node('div', 'threads');
  const flower = sunflowerBookmark();
  navigation.append(spines, prev, axis, next, threads, flower);
  host.replaceChildren(stage, navigation);
  signal.addEventListener('abort', () => railEvents.abort(), { once: true });

  function overview() {
    if (stage.hidden) host.querySelector<HTMLButtonElement>('.story-detail-back')?.click();
    if (outer) return;
    outer = true;
    mountRail();
  }

  function enter() {
    if (!outer || arcs[current].entries.length < 2) return;
    outer = false;
    mountRail();
  }

  function jump(target: StoryChapterKey) {
    const dest = arcs.findIndex(arc => arc.entries.some(e => e.chapter.key === target));
    if (dest < 0) return;
    current = dest;
    position[current] = arcs[current].entries.findIndex(e => e.chapter.key === target);
    outer = arcs[current].entries.length === 1;
    pending = false;
    mountRail();
  }

  // Keep the reading position local to this dialog. In particular, following
  // an echo never plays the other recording or writes discovery progress.
  const illuminated = new Map<number, AtlasPage>();
  let followed: AtlasPage | undefined;
  function selectSong(song: AtlasPage, from?: AtlasPage) {
    const index = arcs[current].entries.findIndex(e => e.songs.includes(song));
    if (index < 0) return;
    followed = from;
    arcs[current].entries[index].scene = song;
    if (index !== position[current]) {
      go(index, true);
    } else {
      render('turn');
      stage.querySelector<HTMLElement>('.atlas-song')?.focus({ preventScroll: true });
    }
  }

  function renderThreads(pages: AtlasPage[]) {
    illuminated.clear();
    threads.replaceChildren();
    const { entries } = arcs[current];
    const scene = selected().scene;
    const links = songEchoes(scene, pages);
    for (const { target, forward, label, source } of links) {
      const dest = entries.findIndex(e => e.songs.includes(target));
      if (!outer && dest !== cursor()) illuminated.set(dest, target);
      const thread = node('div', forward ? 'thread-next' : 'thread-prev');
      const title = displayCatalogTitle(target.track);
      const turn = control('echo', '', () => selectSong(target, scene));
      turn.setAttribute('aria-label', [displayCatalogTitle(scene.track), label, title].join(' · '));
      const name = node('span', 'echo-title', title);
      name.lang = 'ja';
      turn.append(node('span', 'echo-curve'), actions.plate(target, 'echo'), name);
      const ref = control('echo-source', label + ' ↗', async () => {
        try { await window.storySources.open(source); }
        catch { actions.notify(t('暂时无法打开资料。')); }
      });
      ref.title = t('本曲出处');
      thread.append(turn, ref);
      threads.append(thread);
    }
    threads.hidden = !threads.childElementCount;
    return links.find(link => link.target === followed)?.passage;
  }

  function mountRail(initial = false) {
    followed = undefined;
    railEvents?.abort();
    railEvents = new AbortController();
    const entries = arcs[current].entries;
    const label = outer ? storyText(['专辑目录', 'アルバム一覧', 'Albums']) : t('章节目录');
    backToAlbums.hidden = outer;
    chooser.setAttribute('aria-label', label);
    navigation.setAttribute('aria-label', label);
    picker.replaceChildren(label, chooser);
    chooser.replaceChildren();
    rail.replaceChildren();
    navigation.dataset.level = outer ? 'albums' : 'chapters';
    const headings = new Set(entries.map(e => e.chapter.heading));
    spines.hidden = outer || headings.size < 2;
    spines.replaceChildren();
    if (!spines.hidden) for (const heading of headings) {
      const first = entries.findIndex(e => e.chapter.heading === heading);
      const spine = control('spine', heading, () => go(first, true));
      spine.dataset.id = entries[first].chapter.id;
      spine.dataset.heading = heading;
      spine.lang = 'ja';
      spines.append(spine);
    }
    markers = Array.from({ length: outer ? arcs.length : entries.length }, (_, i) => {
      const stop = node('button', 'stop');
      stop.type = 'button';
      const option = node('option', 'chapter-entry');
      option.value = String(i);
      if (outer) {
        const { albums } = arcs[i];
        stop.dataset.albums = albums.map(a => a.id).join(',');
        stop.append(sleeves(albums), node('span', 'tick'), node('span', 'year', dates(albums, true)));
        option.textContent = dates(albums, true) + '　' + albums.map(a => a.name).join(' / ');
      } else {
        const { chapter } = entries[i];
        stop.dataset.chapter = chapter.key;
        if (i && entries[i - 1].chapter.heading !== chapter.heading) stop.classList.add('volume-start');
        stop.append(node('span', 'tick'));
      }
      chooser.append(option);
      rail.append(stop);
      return stop;
    });
    render(initial ? 'enter' : 'turn');
    go = mountStoryAxis(axis, cursor(), index => {
      followed = illuminated.has(index) ? selected().scene : undefined;
      if (outer) current = index;
      else {
        const linked = illuminated.get(index);
        if (linked) entries[index].scene = linked;
        position[current] = index;
      }
      render('turn');
      if (navigation.getBoundingClientRect().top < dialog.getBoundingClientRect().top + 60) dialog.scrollTop = 0;
    }, railEvents.signal, outer ? enter : undefined);
    dialog.scrollTop = 0;
    if (!initial) markers[cursor()].focus({ preventScroll: true });
  }

  function render(motion?: 'enter' | 'turn') {
    const state = loadStoryUnlockState();
    const { chapter, scene, songs } = selected();
    const { entries, albums } = arcs[current];
    const chapterKey = chapter.key;
    const record = chapterKey !== 'appendix' ? state.chapters[chapterKey] : undefined;
    const preview = actions.isPreviewing();
    const readable = chapterKey === 'appendix' || preview || canReadChapter(state, chapterKey);
    const count = (outer ? chapters : entries.map(e => e.chapter))
      .filter(c => c.key !== 'appendix' && state.chapters[c.key]).length;
    progress.textContent = formatText('已拾得 {1} / {2}', String(count), String(outer ? chapters.length : entries.length));
    reset.disabled = !Object.keys(state.chapters).length && !Object.keys(state.keepsakes).length;
    flower.hidden = !outer;
    const passage = renderThreads(outer && entries.length > 1 ? [] : entries.flatMap(e => {
      const key = e.chapter.key;
      return key !== 'appendix' && (preview || canReadChapter(state, key)) ? e.songs : [];
    }));
    markers.forEach((marker, i) => {
      const parts = outer ? arcs[i].entries : [entries[i]];
      const found = parts.some(e => e.chapter.key !== 'appendix' && state.chapters[e.chapter.key]);
      marker.classList.toggle('found', found);
      if (!outer) {
        const linked = illuminated.get(i);
        const illustrated = linked ?? entries[i].scene;
        marker.classList.toggle('echo-lit', !!linked);
        if (marker.dataset.track !== illustrated.track) {
          marker.querySelector('.atlas-plate')?.remove();
          marker.prepend(actions.plate(illustrated, 'stop'));
          marker.dataset.track = illustrated.track;
        }
        const item = entries[i].chapter;
        const visible = preview || item.key === 'appendix' || canReadChapter(state, item.key);
        const name = item.id === '30' ? item.label.replace('幻燈', item.heading) : item.label;
        chooser.options[i].textContent = name + (visible && item.title !== item.heading ? '　' + item.title : '');
      }
      marker.title = (chooser.options[i].textContent ?? '') +
        (illuminated.has(i) ? ' · ' + displayCatalogTitle(illuminated.get(i)!.track) : '');
      marker.setAttribute('aria-label', marker.title);
    });
    for (const spine of spines.querySelectorAll<HTMLButtonElement>('button')) {
      spine.setAttribute('aria-pressed', String(spine.dataset.heading === chapter.heading));
    }
    chooser.selectedIndex = cursor();
    prev.disabled = cursor() === 0;
    next.disabled = cursor() === markers.length - 1;
    dialog.dataset.album = outer ? albums[0].id : chapter.id;
    actions.notify('');
    if (outer && entries.length > 1) {
      delete stage.dataset.chapter;
      const art = node('div', 'illustration');
      const jacket = control('open-volume', '', enter);
      const action = storyText(['阅读故事', '物語を読む', 'Read the story']);
      jacket.setAttribute('aria-label', action + ' · ' + albums.map(a => a.name).join(' / '));
      jacket.append(sleeves(albums));
      art.append(jacket);
      const copy = node('section', 'copy');
      const heading = node('h3', 'album-title');
      heading.lang = 'ja';
      heading.append(...albums.map(a => node('span', 'volume-title', a.name)));
      copy.append(node('span', 'label', atlasArtist(albums[0]) + '　' + dates(albums)), heading,
        node('p', 'excerpt', introduction(albums)),
        control('read-volume', action + '　→', enter));
      stage.replaceChildren(art, copy);
      if (motion) revealAtlas(motion === 'enter' ? [art, copy, navigation] : [art, copy], motion);
      return;
    }
    stage.dataset.chapter = chapter.key;
    const art = node('div', 'illustration');
    const album = releases.find(r => r.id === chapter.id)!;
    const openAlbum = () => actions.openRelease(chapter.id);
    const openPrint = () => actions.turn(scene);
    const print = control('print', '', openPrint);
    const title = displayCatalogTitle(scene.track);
    print.setAttribute('aria-label', formatText('前往《{1}》', title));
    print.append(actions.plate(scene, 'scene'));
    const caption = node('div', 'caption');
    const page = control('song', '', openPrint);
    typesetTitle(page, title);
    caption.append(page, actions.listen(scene));
    art.append(print);

    const copy = node('section', 'copy');
    copy.append(node('span', 'label', chapter.label));
    copy.append(node('h3', 'chapter', readable ? chapter.title : t('故事藏在旋律里')));
    const hint = t('听一会儿这首歌，就能读到这一页。');
    copy.append(node('p', 'excerpt', readable ? chapter.text : hint));
    if (passage) copy.append(node('p', 'echo-note', passage));
    if (chapterKey === 'appendix') copy.append(trackLinks(album.id, scene.index));
    if (readable && chapter.key !== 'appendix') {
      if (trackReferences(album.id, scene.index)?.tieIn) copy.append(trackLinks(album.id, scene.index, true));
      const links = node('div', 'references');
      const interview = control('interview', storyText(['故事与出处', '物語と出典', 'Story and sources']) + '  →', () => {
        const at = position[current];
        const run = readingRun(entries, at, loadStoryUnlockState(), actions.isPreviewing());
        if (!run) return;
        openInterviewReader(interview, run.pages, at - run.start,
          target => chapters.find(c => c.key === target)!.label,
          jump, index => go(run.start + index));
      });
      links.append(interview);
      mountStoryDetails(links, chapter.source, chapter.title, chapter.label, chapter.text);
      copy.append(links);
      if (record) copy.append(node('p', 'stamp', formatText('听《{1}》时拾得 · {2}', displayCatalogTitle(record.songTitle), record.unlockedAt)));
    }
    if (songs.length > 1) {
      const row = node('div', 'songs');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', t('同章曲目'));
      for (const song of songs) {
        const link = control('relative', displayCatalogTitle(song.track), () =>
          song === scene || chapterKey === 'appendix' ? actions.turn(song) : selectSong(song));
        link.lang = 'ja';
        if (song === scene) link.setAttribute('aria-current', 'true');
        row.append(link);
      }
      if (songs.length > 7) {
        const list = node('details', 'tracklist');
        list.append(node('summary', 'subtitle', formatText('曲目（{1}）', songs.length)), row);
        copy.append(list);
      } else copy.append(row);
    }
    const release = control('edition', displayCatalogTitle(album.name) + '  ·  ' + atlasDate(album), openAlbum);
    release.title = t('进入专辑');
    art.append(albumCaption(album, caption, release));
    stage.replaceChildren(art, copy);
    actions.syncAudio();
    if (motion) revealAtlas(motion === 'enter' ? [art, copy, navigation] : [art, copy], motion);
  }

  mountRail(true);
  dialog.addEventListener('click', event => {
    if (!options.contains(event.target as Node)) options.open = false;
  }, { signal });
  host.addEventListener('click', event => {
    if (pending && (event.target as Element).closest('.story-detail-back')) {
      pending = false;
      render();
      axis.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
    }
  }, { signal });
  window.addEventListener('story-unlock-updated', () => {
    if (stage.hidden && !actions.isPreviewing()) {
      const active = selected().chapter.key;
      if (active !== 'appendix' && !canReadChapter(loadStoryUnlockState(), active)) {
        host.querySelector<HTMLButtonElement>('.story-detail-back')?.click();
      }
    }
    if (stage.hidden) pending = true;
    else render();
  }, { signal });
  return {
    overview,
    scene() {
      const key = host.querySelector<HTMLElement>('.atlas-reader')?.dataset.chapter;
      return arcs[current].entries.find(e => e.chapter.key === key)?.scene ?? selected().scene;
    },
    refreshPreview: () => render('turn'),
    keydown(event: KeyboardEvent) {
      if (event.target === chooser && event.key !== 'Escape') return;
      const back = host.querySelector<HTMLButtonElement>('.story-detail-back');
      if (event.key === 'Escape' && (back || options.open)) {
        event.preventDefault();
        if (back) back.click();
        else { options.open = false; summary.focus(); }
      } else if (event.key === 'Escape' && !outer) {
        event.preventDefault();
        overview();
      } else if (!back && !event.altKey && !event.ctrlKey && !event.metaKey &&
          (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault();
        go(cursor() + (event.key === 'ArrowLeft' ? -1 : 1), true);
      }
    },
  };
}
