import type { MediaRecord } from '../../shared/library.js';
import { buildAlbumQueue } from '../catalog/album-queue.js';
import type { Release } from '../catalog/catalog-data.js';
import { releaseArtist } from '../catalog/catalog-match-keys.js';
import { catalogExcluded } from '../catalog/catalog-exclusions.js';
import { resolveCatalogAudio } from '../catalog/catalog-matching.js';
import { icon } from '../components/icons.js';
import { t } from '../localization/i18n.js';
import { bookmarks } from '../lyrics/bookmarks.js';
import { likedSourceLabel, savedTrackLabel } from '../playlists/liked-tracks.js';
import type { HomeViewDeps } from './home-view.js';
import { mountTousakuExhibit, type ExhibitionContext } from './tousaku-exhibit.js';

let showLiked = false;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) {
  const el = document.createElement(tag);
  el.className = 'tb-' + cls;
  if (text) el.textContent = text;
  return el;
}

function button(cls: string, label: string, action: () => void) {
  const el = element('button', cls, label);
  el.type = 'button';
  el.onclick = action;
  return el;
}

const number = (n: number) => String(n).padStart(2, '0');
const cleanListTitle = (raw: string) => raw.trim()
  .replace(/^(?:ヨルシカ(?:\s*[（(]Yorushika[)）])?|Yorushika|夜鹿)\s*[-—–－/／]\s*/iu, '')
  .trim() || raw.trim();
const normalizeArtistName = (raw: string) => /^(?:ヨルシカ(?:\s*[（(]Yorushika[)）])?|Yorushika|夜鹿)$/iu.test(raw.trim()) ? 'ヨルシカ' : raw.trim();

// Keep catalog overrides and original numbering. No platform request until a
// user chooses a song and the real playback engine needs to resolve its source.
async function albumQueue(deps: HomeViewDeps, release: Release) {
  const records = deps.records.filter(r => r.kind === 'audio' && !r.missing);
  const byTitle = new Map<string, MediaRecord[]>();
  if (records.length) {
    const assigned = new Map((await deps.collection.catalogAssignments()).map(a => [a.mediaId, a]));
    for (const record of records) {
      const target = assigned.get(record.id) ?? resolveCatalogAudio(record);
      if (target?.releaseId !== release.id || catalogExcluded(record.id, release.id, target.track)) continue;
      const group = byTitle.get(target.track) ?? [];
      group.push(record);
      byTitle.set(target.track, group);
    }
  }
  return buildAlbumQueue(release.id, release.name, releaseArtist(release), release.tracks, track => byTitle.get(track) ?? []);
}

export function mountToubouHomeView(host: HTMLElement, deps: HomeViewDeps) {
  const root = element('div', 'home');
  const controller = new AbortController();
  const { signal } = controller;
  const playback = deps.playback;
  const library = deps.records.filter(r => r.kind === 'audio' && !r.missing);
  const latest = deps.recent.length ? deps.recent : library;
  const section = element('section', 'tracks');
  const head = element('div', 'head');
  const recent = button('tab', t(!deps.recent.length && library.length ? '本地歌曲' : '最近播放'), () => {
    showLiked = false; drawList();
  });
  const liked = button('tab', t('我喜欢'), () => {
    showLiked = true; drawList();
  });
  const more = button('link tb-bookmarks-link', '', () => deps.onOpenRoute('bookmarks'));
  more.append(element('span', 'bookmark-icon'), element('span', 'bookmark-label', t('歌词书签')));
  more.firstElementChild!.innerHTML = icon('book');
  const bookmarkCount = element('small', 'bookmark-count');
  more.append(bookmarkCount);
  const refreshBookmarks = () => {
    const count = bookmarks().length;
    bookmarkCount.textContent = String(count);
    bookmarkCount.hidden = !count;
  };
  head.append(recent, liked, more);
  const list = element('div', 'list');
  section.append(head, list);

  const passage = element('section', 'passage');
  passage.setAttribute('aria-label', t('专辑顺序'));
  const passageHead = element('div', 'head tb-passage-head');
  const caption = element('h2', 'heading', t('专辑顺序'));
  const releaseName = element('span', 'passage-title');
  const releaseLink = button('link', t('打开专辑主页') + ' ↗', () => {
    if (context.release) deps.onOpenRelease(context.release.id);
    else deps.onOpenRoute('catalog');
  });
  passageHead.append(caption, releaseName, releaseLink);
  const chapterList = element('div', 'chapter-list');
  passage.append(passageHead, chapterList);
  const bottom = element('div', 'lower');
  bottom.append(section, passage);

  let context: ExhibitionContext = {};
  let request = 0;
  const cancelRequest = () => { request++; };
  const playFromAlbum = async (release: Release, track?: string) => {
    const ticket = ++request;
    try {
      const queue = await albumQueue(deps, release);
      if (ticket !== request || signal.aborted || !root.isConnected) return;
      // Prefer the first verified local recording, retaining the original album order in the queue.
      const item = track === undefined ? (queue.find(entry => !entry.missing) ?? queue[0]) : queue[release.tracks.indexOf(track)];
      if (item) deps.onPlayTrack(item, queue);
    } catch {
      if (ticket === request && !signal.aborted && root.isConnected) deps.onNotify?.(t('暂未能选出可播放曲目，请重试或手动选曲。'));
    }
  };
  function drawAlbum(next: ExhibitionContext) {
    const changed = context.release?.id !== next.release?.id || context.track !== next.track;
    context = next;
    if (!changed && chapterList.childElementCount) return;
    const release = next.release;
    releaseName.textContent = release?.name ?? '';
    releaseName.title = release?.name ?? '';
    releaseLink.textContent = t(release ? '打开专辑主页' : '全部专辑') + ' ↗';
    chapterList.replaceChildren();
    if (!release || !release.tracks.length) {
      chapterList.append(element('p', 'empty', t('暂无对应的专辑曲目')));
      return;
    }
    for (const [index, track] of release.tracks.entries()) {
      const display = deps.displayName(track);
      const row = button('chapter', '', () => {
        if (context.release?.id === release.id && context.track === track &&
            playback?.toggle && !document.body.classList.contains('bilibili-playing')) playback.toggle();
        else void playFromAlbum(release, track);
      });
      row.title = display;
      row.dataset.albumTrack = track;
      const action = element('span', 'row-action');
      row.append(element('span', 'no', number(index + 1)), action, element('span', 'name', display));
      chapterList.append(row);
    }
    sync(true);
    const activeIndex = next.track === undefined ? -1 : release.tracks.indexOf(next.track);
    const firstRow = chapterList.firstElementChild?.getBoundingClientRect().height ?? 0;
    chapterList.scrollTop = activeIndex >= 4 ? (activeIndex - 1) * firstRow : 0;
  }

  let lastTrack: MediaRecord | null | undefined;
  let lastPaused: boolean | undefined;
  function syncProgress() {
    if (!root.isConnected) return;
    const current = document.body.classList.contains('bilibili-playing') ? null : playback?.current;
    const media = playback?.media;
    const dur = media && Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 0;
    const progress = current && media && dur > 0 ? Math.max(0, Math.min(1, (media.currentTime || 0) / dur)) : 0;
    chapterList.querySelector<HTMLElement>('.tb-active')?.style.setProperty('--tb-progress', progress.toFixed(4));
  }
  function sync(force = false) {
    const current = document.body.classList.contains('bilibili-playing') ? null : playback?.current;
    const paused = !current || playback!.media.paused || playback!.media.ended;
    if (force || current !== lastTrack || paused !== lastPaused) {
      lastTrack = current;
      lastPaused = paused;
      for (const row of root.querySelectorAll<HTMLButtonElement>('.tb-song, .tb-chapter')) {
        const active = !!current && (row.classList.contains('tb-song')
          ? row.dataset.id === current.id : row.dataset.albumTrack === context.track);
        row.classList.toggle('tb-active', active);
        if (active) row.setAttribute('aria-current', 'true'); else row.removeAttribute('aria-current');
        const actionKey = active && !paused && playback?.toggle ? 'pause' : 'play';
        row.querySelector('.tb-row-action')!.innerHTML = icon(actionKey);
        row.setAttribute('aria-label', t(actionKey === 'pause' ? '暂停' : '播放') + ' ' + row.title);
      }
    }
    syncProgress();
  }

  let favorites: MediaRecord[] = [];
  let loadId = 0;
  function drawList() {
    recent.setAttribute('aria-pressed', String(!showLiked));
    liked.setAttribute('aria-pressed', String(showLiked));
    list.replaceChildren();
    const queue = showLiked ? favorites : latest;
    const label = savedTrackLabel(queue);
    if (showLiked && !queue.length) {
      list.append(element('p', 'empty', t('还没有点亮喜欢的歌曲。')), element('small', 'hint', t('播放任意曲目时，点击底部播放栏歌名旁的爱心即可收进这里。')));
    }
    if (!showLiked && !queue.length) {
      const empty = element('div', 'start');
      const actions = element('div', 'start-actions');
      actions.append(
        button('import', t('导入本地音乐'), () => deps.onOpenRoute('imports', true)),
        button('online', t('在线链接'), () => deps.onOpenRoute('online')),
      );
      empty.append(element('p', 'empty', t('还没有最近播放')), actions);
      list.append(empty);
    }
    const rows = showLiked ? queue : queue.slice(0, 4);
    for (const [i, song] of rows.entries()) {
      const name = cleanListTitle(label(song, deps.displayName(song.name)));
      const wrap = element('div', 'row');
      const row = button('song', '', () => {
        if (song.id === playback?.current?.id && playback?.toggle && !document.body.classList.contains('bilibili-playing')) playback.toggle();
        else deps.onPlayTrack(song, queue);
      });
      row.dataset.id = song.id;
      row.title = name;
      const rawArtist = song.missing ? t('文件不可用') : song.actualTrack?.artist || song.catalogTags?.artist || song.routing?.artist || t(likedSourceLabel(song.id));
      const subtitle = song.missing ? rawArtist : normalizeArtistName(rawArtist);
      row.append(element('span', 'no', number(i + 1)), element('span', 'row-action'),
        element('span', 'name', name), element('small', 'meta', subtitle));
      wrap.append(row);
      if (showLiked && deps.collection.setLikedTrack) {
        const unlike = button('unlike', '♥', async () => {
          unlike.disabled = true;
          try {
            await deps.collection.setLikedTrack!(song, false);
            window.dispatchEvent(new Event('liked-tracks-changed'));
          } catch (error) {
            unlike.disabled = false;
            deps.onNotify?.((error as Error).message);
          }
        });
        unlike.title = t('取消喜欢');
        unlike.setAttribute('aria-label', unlike.title + ' ' + name);
        wrap.append(unlike);
      }
      list.append(wrap);
    }
    sync(true);
  }
  const loadLiked = async () => {
    const ticket = ++loadId;
    try {
      const saved = await deps.collection.likedTracks?.() ?? [];
      if (!root.isConnected || ticket !== loadId) return;
      const local = new Map(deps.records.map(r => [r.id, r]));
      favorites = saved.map(item => local.get(item.id) ?? item);
      if (showLiked) drawList();
    } catch {
      if (root.isConnected && showLiked && ticket === loadId) deps.onNotify?.(t('无法读取我喜欢，请稍后重试。'));
    }
  };
  mountTousakuExhibit(root, deps, signal, drawAlbum, release => void playFromAlbum(release), cancelRequest);
  root.append(bottom);
  host.replaceChildren(root);
  drawList();
  refreshBookmarks();
  void loadLiked();
  window.addEventListener('bookmarks-changed', refreshBookmarks, { signal });
  window.addEventListener('liked-tracks-changed', loadLiked, { signal });
  playback?.addEventListener('play-request', cancelRequest, { signal });
  playback?.addEventListener('change', () => sync(), { signal });
  playback?.media.addEventListener('timeupdate', syncProgress, { signal });
  playback?.media.addEventListener('seeked', syncProgress, { signal });
  const observer = new MutationObserver(() => {
    if (root.isConnected) return;
    observer.disconnect();
    controller.abort();
  });
  observer.observe(host, { childList: true });
}