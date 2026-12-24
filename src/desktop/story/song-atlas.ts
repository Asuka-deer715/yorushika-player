import { citation, trackLinks } from './atlas-reading.js';
import { albumCaption, enlargeArt, typesetTitle } from './atlas-jacket.js';
import { catalogEntry } from '../search/catalog-index.js';
import { icon } from '../components/icons.js';
import type { Player } from '../playback/player.js';
import type { RecoverySources } from '../online/source-recovery.js';
import { atlasSourcePage, resolveAtlasAudio } from './atlas-playback.js';
import { revealAtlas } from './story-animation.js';
import { printMarkup, type PrintLayer } from './atlas-prints.js';
import type { MediaRecord } from '../../shared/library.js';
import type { CatalogAssignment } from '../../shared/collection.js';
import { displayCatalogTitle } from '../../shared/song-aliases.js';
import { catalogExcluded } from '../catalog/catalog-exclusions.js';
import { catalogAudioRequest } from '../catalog/album-queue.js';
import { atlasArtist, atlasDate, catalogPages, exhibition, findPage, isOnlineAudio, recordingCredit, listeningEdition, localTaggedEdition, type AtlasPage as Page } from './atlas-editions.js';
import { mountDirectory } from './atlas-directory.js';
import { recordPrint, recordInscription } from './atlas-records.js';
import { soloPrint, soloInscription } from './atlas-solo.js';
import { bookPrint, bookInscription } from './atlas-books.js';
import { postmarkFile, postmarkPrint } from './atlas-postmarks.js';
import { atlasNote } from './atlas-notes.js';
export type { AtlasPage } from './atlas-editions.js';
import { releases, type Release } from '../catalog/catalog-data.js';
import { formatText, t } from '../localization/i18n.js';
import { chapters, chapterPage, readableEchoes } from './atlas-chapters.js';
import { chapterNotes } from './story-interviews.js';
import { storyText } from './story-volumes.js';
import { sunflowerBookmark } from './atlas-sunflower.js';
import { canReadChapter, loadStoryUnlockState, type StoryChapterKey, type StoryLocation } from './story-unlock.js';

export interface AtlasActions {
  player: Player;
  records: MediaRecord[];
  sources: RecoverySources;
  openRelease(id: string): void;
  mountStory(host: HTMLElement, signal: AbortSignal): void;
  mountWriting(host: HTMLElement): void;
  showFilms(releaseId: string, track: string): void;
}

let lastPage: Page | undefined;

export function hasSongAtlas(releaseId: string, track: string): boolean {
  return Boolean(findPage(releaseId, track));
}

// A manual placement allows browsing even when a file has been renamed.
// Only a consistent recording can play from the page or unlock its chapter.
function matchRecording(item: MediaRecord, assignments: CatalogAssignment[]) {
  if (item.kind !== 'audio' || item.missing) return;
  const assigned = isOnlineAudio(item) ? undefined : assignments.find(row => row.mediaId === item.id);
  const matched = !isOnlineAudio(item) && item.sourcePath && item.catalogTags
    ? localTaggedEdition(item.catalogTags, assigned?.releaseId)
    : listeningEdition(recordingCredit(item), assigned?.releaseId);
  const page = assigned ? findPage(assigned.releaseId, assigned.track) : matched;
  if (page && !catalogExcluded(item.id, page.album.id, page.track)) return { page, verified: page === matched };
}

export function playingAtlas(item: MediaRecord, assignments: CatalogAssignment[]) {
  return matchRecording(item, assignments)?.page;
}

export function listeningPage(item: MediaRecord, assignments: CatalogAssignment[]) {
  const match = matchRecording(item, assignments);
  if (match?.verified) return match.page;
}

export async function mountPlayingAtlas(host: HTMLElement, item: MediaRecord, show: (id: string, track: string) => void) {
  if (item.kind !== 'audio') return;
  try {
    const page = playingAtlas(item, await window.collection.catalogAssignments());
    if (!page || !host.isConnected) return;
    const entry = button('open', t('作品图录'), () => show(page.album.id, page.track));
    entry.className = 'quiet now-atlas';
    entry.setAttribute('aria-haspopup', 'dialog');
    host.prepend(entry);
  } catch {
    // If local assignments or exclusions cannot be read, use the explicit album entry only.
  }
}

export function atlasSpread(releaseId: string, track: string, preview = false) {
  const page = findPage(releaseId, track);
  if (!page) return null;
  const pair = releaseId === '6' ? '2' : releaseId === '2' ? '6' : undefined;
  const facing = pair ? exhibition().find(other => other.album.id === pair && other.index === page.index) : undefined;
  const state = loadStoryUnlockState();
  const unlocked = page.chapterKey ? state.chapters[page.chapterKey] : undefined;
  const chapter = preview || (page.chapterKey && canReadChapter(state, page.chapterKey)) ? chapters.find(item => item.key === page.chapterKey) : undefined;
  const related = chapter ? exhibition().filter(other => other !== page && other.chapterKey === chapter.key) : [];
  const liner = chapter ? atlasNote(releaseId, page.index) : undefined;
  const echoes = readableEchoes(page, exhibition(), state, preview);
  return { page, facing, chapter, related, unlocked, liner, echoes };
}

// Keep the reading position only while this window is open. Browsing never changes playback.
export function atlasStart(current: MediaRecord | null, assignments: CatalogAssignment[]) {
  return (current && playingAtlas(current, assignments)) || lastPage || findPage('6', '8/31')!;
}

// A local shortcut must be unambiguous. Never start an online search or pick one of two takes.
export function atlasAudio(records: MediaRecord[], assignments: CatalogAssignment[]) {
  const found = new Map<Page, MediaRecord | null>();
  for (const item of records) {
    if (item.kind !== 'audio' || item.missing || item.url !== 'local-media://library/' + item.id) continue;
    const match = matchRecording(item, assignments);
    if (match) found.set(match.page, match.verified && !found.has(match.page) ? item : null);
  }
  return found;
}

// Only a click creates a request. Browsing never probes accounts or starts a search.
export function atlasRequest(page: Page) {
  const { album, track, index } = page;
  const name = album.album ?? album.name;
  const item = catalogAudioRequest(album.id, name, atlasArtist(album), track, index);
  const exactAlbum = catalogPages().some(other => other.artist === page.artist && other.track === track &&
    (other.album.album ?? other.album.name) !== name);
  item.atlas = { releaseId: album.id, exactAlbum };
  return item;
}

export function atlasPlayback(page: Page, current: MediaRecord | null, local: ReadonlyMap<Page, MediaRecord | null>,
  assignments: CatalogAssignment[] = []) {
  if (current?.kind === 'audio' && !current.missing) {
    // A service may supply a single. Keep its controls on the requesting page,
    // while chapter unlocks still depend on the recording's actual credits.
    const online = isOnlineAudio(current);
    if (online && current.atlas?.releaseId === page.album.id && current.routing?.title === page.track) return current;
    if ((online || current.url === 'local-media://library/' + current.id) && listeningPage(current, assignments) === page) return current;
  }
  return local.get(page);
}

export function listenInAtlas(player: Player, item: MediaRecord) {
  if (player.current?.id === item.id && !player.media?.error) {
    player.toggle();
    return;
  }
  const queue = [...player.queue];
  const index = queue.findIndex(row => row.id === item.id);
  if (index >= 0) queue[index] = item;
  else queue.splice(queue.findIndex(row => row.id === player.current?.id) + 1, 0, item);
  return player.play(item, queue);
}

const number = (n: number) => String(n).padStart(2, '0');
function element<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, label?: string) {
  const el = document.createElement(tag);
  el.className = 'atlas-' + name;
  if (label) el.textContent = label;
  return el;
}

function button(name: string, label: string, action: () => void) {
  const el = element('button', name, label);
  el.type = 'button';
  el.dataset.atlasAction = name;
  el.onclick = action;
  return el;
}

const inscriptions = [
  ['8/31', 'i²', 'Tokyo', 'Coffee', '7/13', 'Guitar', 'June', 'May', 'Sunset', '5/6', 'Parade', 'Elma', '4/10', 'Piano'],
  ['Lund', 'You', 'Tokyo', 'Cappuccino', 'Vättern', 'Piano', 'June', '歩く', '夕暮れ', 'Gotland', 'Voice', 'Amy', 'Moonlight', 'Nautilus'],
];

export function atlasPlate(album: Release, position?: number, layer: PrintLayer = 'page') {
  const scene = element('div', 'plate');
  scene.setAttribute('aria-hidden', 'true');
  const diary = album.id === '2';
  const paired = diary || album.id === '6';
  const index = position ?? (diary ? 9 : paired ? 1 : 0);
  const id = album.id;
  const uid = 'atlas-' + releases.indexOf(album) + '-' + index + '-' + (position === undefined ? 'cover' : layer);
  let captionText: string;
  if (paired) {
    scene.innerHTML = printMarkup(index + 1, diary, position === undefined, layer);
    captionText = inscriptions[diary ? 1 : 0][index];
  } else if (['8','7','15','18'].includes(id)) {
    scene.innerHTML = recordPrint(id, index, uid);
    captionText = recordInscription(id, index);
  } else if (['30','70'].includes(id)) {
    scene.innerHTML = bookPrint(id, index, uid);
    captionText = bookInscription(id, index);
  } else if (['9','10','11'].includes(id)) {
    scene.innerHTML = soloPrint(id, index, uid);
    captionText = soloInscription(id, index);
  } else {
    scene.innerHTML = postmarkPrint(id, index, uid);
    captionText = album.date.slice(0,4);
  }
  const file = id === '70' && album.tracks[index] === '晴る' ? 'haru.webp' : postmarkFile(id, index);
  if (file) {
    // Keep the local vector and its caption intact if an image is unavailable.
    const art = document.createElement('img');
    art.alt = '';
    art.draggable = false;
    art.onload = () => scene.querySelector('svg')?.replaceWith(art);
    art.src = 'story/art/' + file;
  }
  if (position !== undefined && layer === 'page') {
    const credit = paired ? (diary ? 'エルマの日記' : 'エイミーの手紙') : atlasArtist(album);
    const margin = element('span', 'margin');
    margin.append(element('span', 'signature', credit));
    margin.lang = 'ja';
    const caption = element('i', 'pencil', captionText);
    if (diary && index === 11) caption.classList.add('own-hand');
    margin.append(caption);
    scene.append(margin);
  }
  return scene;
}

export function openSongAtlas(releaseId: string, track: string, actions: AtlasActions, location?: StoryLocation): void {
  if (!hasSongAtlas(releaseId, track) || document.querySelector('dialog.song-atlas[open]')) return;
  const dialog = document.createElement('dialog');
  const events = new AbortController();
  dialog.addEventListener('close', () => {
    events.abort();
    dialog.remove();
  }, { once: true });
  document.body.append(dialog);
  mountAtlas(dialog, releaseId, track, actions, events.signal, location);
}

// The sidebar owns a regular document section. Album and player shortcuts
// share the same reader but retain native modal focus and return behavior.
export async function mountAtlasPage(host: HTMLElement, actions: AtlasActions, signal: AbortSignal,
  followPlayer: boolean, location?: StoryLocation) {
  const assignments = await window.collection.catalogAssignments().catch(() => []);
  if (signal.aborted || !host.isConnected) return;
  const page = atlasStart(followPlayer ? actions.player.current : null, assignments);
  const section = element('section', 'page');
  host.replaceChildren(section);
  mountAtlas(section, page.album.id, page.track, actions, signal, location, assignments);
}

function mountAtlas(root: HTMLElement, releaseId: string, track: string, actions: AtlasActions, signal: AbortSignal,
  location?: StoryLocation, assignments?: CatalogAssignment[]) {
  const modal = root instanceof HTMLDialogElement ? root : null;
  root.classList.add('song-atlas');
  root.setAttribute('aria-label', t('作品图录'));
  const header = element('div', 'header');
  const book = element('div', 'book');
  const title = element('div', 'heading');
  const songsTab = button('songs-tab', t('作品图录'), () => switchView('songs'));
  const storyTab = button('story-tab', t('故事时间线'), () => switchView('story'));
  const classic = element('section', 'classic');
  const writing = element('section', 'writing');
  classic.id = 'story-page';
  writing.id = 'personal-story';
  const write = button('write', t('书写你的故事'), () => switchView(writing.hidden ? 'writing' : 'story'));
  const flower = sunflowerBookmark();
  if (modal) title.textContent = t('作品图录');
  else title.append(songsTab, storyTab);

  // Keep both the open song and the original reader alive across tab switches.
  const offsets = { songs: 0, story: 0, writing: 0 };
  let active: keyof typeof offsets = 'songs';
  function switchView(view: keyof typeof offsets) {
    cancelLookup();
    offsets[active] = root.scrollTop;
    active = view;
    contents.open = false;
    notice.textContent = '';
    contents.hidden = flower.hidden = preview.hidden = book.hidden = view !== 'songs';
    classic.hidden = view !== 'story';
    writing.hidden = view !== 'writing';
    write.hidden = view === 'songs';
    write.textContent = writing.hidden ? t('书写你的故事') : '← ' + t('返回故事时间线');
    songsTab.setAttribute('aria-pressed', String(!book.hidden));
    storyTab.setAttribute('aria-pressed', String(book.hidden));
    if (!classic.hidden) {
      if (!classic.hasChildNodes()) actions.mountStory(classic, signal);
      else classic.dispatchEvent(new Event('story-visible'));
    }
    if (!writing.hidden && !writing.hasChildNodes()) actions.mountWriting(writing);
    root.scrollTop = offsets[view];
  }
  const contents = element('details', 'contents');
  const summary = element('summary', 'summary', t('曲目目录'));
  const titles = element('div', 'titles');
  contents.append(summary, titles);
  const selectPage = mountDirectory(contents, titles, exhibition(), turn);
  // Preview is local to this reader and never advances listening progress.
  let previewAll = false;
  const preview = button('preview', t('预览全部'), () => {
    setPreview(!previewAll);
    render('turn');
    root.scrollTop = 0;
  });
  function setPreview(enabled: boolean) {
    previewAll = enabled;
    preview.setAttribute('aria-pressed', String(enabled));
    preview.textContent = enabled ? t('结束预览') : t('预览全部');
  }
  setPreview(false);
  header.append(title, contents, flower, preview);
  if (!modal) header.append(write);
  if (modal) {
    const close = button('close', '×', () => modal.close());
    close.setAttribute('aria-label', t('关闭'));
    close.autofocus = true;
    header.append(close);
  }
  const notice = element('div', 'notice');
  notice.setAttribute('role', 'status');
  root.append(header, notice, book);
  if (!modal) root.append(classic, writing);

  const { player } = actions;
  let local = new Map<Page, MediaRecord | null>();

  const listening = new WeakMap<HTMLButtonElement, Page>();
  let lookup: AbortController | undefined;
  function cancelLookup() {
    if (lookup) {
      lookup.abort();
      lookup = undefined;
      notice.textContent = '';
    }
  }
  signal.addEventListener('abort', cancelLookup, { once: true });
  player.addEventListener('play-request', cancelLookup, { signal });
  player.addEventListener('transport-intent', cancelLookup, { signal });
  player.addEventListener('source-unavailable', event => {
    const item=(event as CustomEvent<MediaRecord>).detail;
    if (!book.hidden && item===player.current && atlasSourcePage(item)===findPage(releaseId,track)) {
      notice.textContent=t('关联曲目暂时无法播放，请稍后重试。');
      syncAudio();
    }
  }, {signal});

  function listenButton(page: Page) {
    const listen = button('listen', '', async () => {
      if (lookup || signal.aborted || !listen.isConnected) return;
      function blocked() {
        if (document.querySelector('#listen-together-toggle[data-active="true"]')) return t('一起听时请使用播放栏。');
        if (document.body.classList.contains('bilibili-playing')) return t('请先关闭 B 站视频。');
        return '';
      }
      notice.textContent = blocked();
      if (notice.textContent) return;
      const current = atlasPlayback(page, player.current, local, assignments);
      if (current && current.id === player.current?.id) { listenInAtlas(player, current); return; }

      const job = lookup = new AbortController();
      listen.setAttribute('aria-busy', 'true');
      job.signal.addEventListener('abort', () => listen.removeAttribute('aria-busy'), { once: true });
      const missing = storyText(['未找到这个版本的可用音源。请在专辑中关联本地文件，或连接音乐账号。',
        'この版の音源がありません。アルバムでファイルを関連付けるか、音楽サービスに接続してください。',
        'No playable recording for this edition. Link a local file in Albums or connect a music account.']);
      notice.textContent = storyText(['正在查找这个版本的音源…', 'この版の音源を確認中…', 'Checking this edition…']);
      const deadline = setTimeout(() => {
        if (job !== lookup) return;
        cancelLookup();
        notice.textContent = missing;
      }, 18000);
      try {
        await ready;
        if (job.signal.aborted) return;
        const item = await resolveAtlasAudio(page, local.get(page), actions.sources, job.signal);
        if (job.signal.aborted || !listen.isConnected || book.hidden || (modal && !modal.open)) return;
        notice.textContent = blocked() || (item ? '' : missing);
        if (item && !notice.textContent) listenInAtlas(player, item);
      } catch {
        if (!job.signal.aborted) notice.textContent = missing;
      } finally {
        clearTimeout(deadline);
        if (lookup === job) {
          listen.removeAttribute('aria-busy');
          lookup = undefined;
        }
      }
    });
    listening.set(listen, page);
    return listen;
  }

  function syncAudio() {
    for (const control of root.querySelectorAll<HTMLButtonElement>('.atlas-listen')) {
      const page = listening.get(control)!;
      const item = atlasPlayback(page, player.current, local, assignments);
      const playing = Boolean(item && item.id === player.current?.id && !player.media.paused);
      const label = playing ? t('暂停') : storyText(['播放此曲', 'この曲を再生', 'Play this song']);
      if (control.textContent !== label) {
        control.textContent = label;
        control.classList.toggle('is-playing', playing);
        control.setAttribute('aria-label', [label, displayCatalogTitle(page.track), displayCatalogTitle(page.album.name)].join(' · '));
      }
    }
  }

  function useAssignments(rows: CatalogAssignment[]) {
    if (signal.aborted) return;
    assignments = rows;
    local = atlasAudio(actions.records, rows);
    syncAudio();
  }
  const ready = assignments ? useAssignments(assignments) :
    window.collection.catalogAssignments().then(useAssignments).catch(() => { /* No guessing local assignments. */ });

  function turn(page: Page) {
    releaseId = page.album.id;
    track = page.track;
    contents.open = false;
    render('turn');
    root.scrollTop = 0;
    book.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
  }

  function link(page: Page, name: string, label: string) {
    const row = button(name, label, () => turn(page));
    row.dataset.atlasTrack = page.track;
    return row;
  }

  function render(motion?: 'enter' | 'turn') {
    cancelLookup();
    const current = atlasSpread(releaseId, track, previewAll)!;
    const { page, chapter, related, facing, unlocked, echoes } = current;
    const { album, index } = page;
    lastPage = page;
    selectPage(page);
    notice.textContent = '';
    const diary = album.id === '2';
    root.dataset.album = album.id;
    const left = element('section', 'left');
    const meta = element('div', 'meta', atlasDate(album));
    if (album.tracks.length > 1) {
      meta.append(element('span', 'number', number(index + 1) + ' / ' + number(album.tracks.length)));
    }
    const heading = element('h3', 'track');
    heading.tabIndex = -1;
    const entry = catalogEntry(page);
    typesetTitle(heading, entry.title);
    const release = button('release', album.name === page.track ? t('进入专辑') : displayCatalogTitle(album.name), () => {
      modal?.close();
      actions.openRelease(album.id);
    });
    release.title = t('进入专辑');
    const actionsRow = element('div', 'actions');
    actionsRow.append(listenButton(page));
    const films = button('films', t('MV 与现场'), () => actions.showFilms(album.id, page.track));
    films.insertAdjacentHTML('afterbegin', icon('video'));
    films.setAttribute('aria-haspopup', 'dialog');
    actionsRow.append(films);
    const zoomLabel = formatText('放大《{1}》插画', entry.title);
    const illustration = button('artwork', '', () => enlargeArt(zoomLabel, atlasPlate(album, index, 'zoom')));
    illustration.setAttribute('aria-label', zoomLabel);
    illustration.setAttribute('aria-haspopup', 'dialog');
    illustration.append(atlasPlate(album, index));
    left.append(meta, illustration, albumCaption(album, heading, release), actionsRow);

    const right = element('section', 'right');
    right.classList.toggle('is-sealed', !!page.chapterKey && !chapter);
    if (chapter) {
      right.append(element('span', 'label', chapter.label), element('h4', 'chapter', current.liner || chapter.title));
      right.append(trackLinks(album.id, index));
      const details = element('details', 'notes');
      const label = storyText(['故事与出处', '物語と出典', 'Story and sources']);
      const opener = element('summary', 'interview', label);
      opener.append(element('span', 'note-title', ' · ' + chapter.title));
      const target = (key: StoryChapterKey) => {
        const next = chapterPage(key, exhibition());
        return next && (previewAll || canReadChapter(loadStoryUnlockState(), key)) ? next : undefined;
      };
      details.append(opener, chapterNotes(chapter, key => {
        const next = target(key);
        return next && displayCatalogTitle(next.track);
      }, key => {
        const next = target(key);
        if (!next) return;
        turn(next);
        const notes = book.querySelector('details.atlas-notes');
        if (notes instanceof HTMLDetailsElement) {
          notes.open = true;
          notes.querySelector('summary')?.focus();
        }
      }));
      right.append(details);
      if (unlocked?.songTitle && unlocked.unlockedAt) {
        right.append(element('p', 'stamp', formatText('听《{1}》时拾得 · {2}', displayCatalogTitle(unlocked.songTitle), unlocked.unlockedAt)));
      }
    } else if (!page.chapterKey) {
      right.append(element('span', 'label', t('单曲与合作') + ' · ' + entry.credit),
        element('h4', 'chapter', atlasNote(album.id, index)), trackLinks(album.id, index));
    } else {
      const envelope = album.id === '6' || album.id === '70';
      const letter = element('div', envelope ? 'letter' : 'diary');
      letter.setAttribute('aria-hidden', 'true');
      const inscription = album.id === '6' ? 'To Elma' : diary ? 'Elma' : album.id === '70' ? '二人称' : album.date.slice(0,4);
      letter.append(element('span', 'inscription', inscription));
      if (envelope) letter.append(element('span', 'postmark', number(index + 1)));
      const sealed = envelope ? t('未拆的信') : diary ? t('空白的日记') : t('这一页尚未翻开');
      right.append(letter, element('h4', 'chapter', sealed),
        element('p', 'excerpt', t('听一会儿这首歌，就能读到这一页。')));
    }
    if (echoes.length) {
      const group = element('section', 'echoes');
      group.append(element('h5', 'echo-heading', t('循歌而行')));
      for (const { target, label, passage, source } of echoes) {
        const row = element('div', 'echo-row');
        const next = link(target, 'echo', '');
        next.append(atlasPlate(target.album, target.index, 'echo'),
          element('span', 'echo-title', displayCatalogTitle(target.track) + ' →'));
        next.title = target.album.name;
        const status = element('span', 'echo-status');
        status.setAttribute('role', 'status');
        row.append(next, citation(label, source, status, 'atlas-echo-source'),
          element('p', 'echo-note', passage), status);
        group.append(row);
      }
      right.append(group);
    }
    const siblings = related.filter(item => !echoes.some(echo => echo.target === item));
    if (siblings.length) {
      const links = element('div', 'related');
      for (const item of siblings) links.append(link(item, 'sibling', displayCatalogTitle(item.track)));
      const more = element('details', 'tracklist');
      more.append(element('summary', 'subtitle', t('同章曲目') + ' · ' + siblings.length), links);
      right.append(more);
    }
    for (const other of exhibition().filter(p => p !== page && p.track === page.track && p.artist === page.artist)) {
      if (echoes.some(echo => echo.target === other)) continue;
      const same = link(other, 'facing', t('同名曲目') + ' · ' + other.album.date.slice(0, 4));
      same.append(element('strong', 'peer', other.album.name));
      right.append(same);
    }
    if (facing && !echoes.some(echo => echo.target === facing)) {
      const next = link(facing, 'facing', (diary ? t('翻到艾米的信') : t('翻到艾尔玛的日记')) + ' · ' + number(index + 1));
      next.title = facing.album.name;
      next.append(element('strong', 'peer', displayCatalogTitle(facing.track)));
      right.append(next);
    }

    const side = element('div', 'disc');
    side.hidden = album.tracks.length === 1;
    side.style.setProperty('--songs', String(album.tracks.length));
    side.setAttribute('role', 'group');
    side.setAttribute('aria-label', t('按曲序翻页'));
    for (const item of exhibition().filter(p => p.album === album)) {
      const entry = link(item, 'index', number(item.index + 1));
      entry.title = displayCatalogTitle(item.track);
      entry.setAttribute('aria-label', entry.textContent + ' ' + entry.title);
      if (item === page) entry.setAttribute('aria-current', 'page');
      side.append(entry);
    }
    const mat = element('div', 'mat');
    mat.append(left);
    book.replaceChildren(mat, right, side);
    syncAudio();
    if (motion) revealAtlas(motion === 'enter' ? [illustration, right, side] : [illustration, right], motion);
  }

  contents.addEventListener('focusout', event => {
    if (event.relatedTarget instanceof Element && !event.relatedTarget.closest('.atlas-sunflower') &&
        !contents.contains(event.relatedTarget)) contents.open = false;
  });
  root.addEventListener('click', event => {
    if (event.target instanceof Element && !event.target.closest('.atlas-sunflower') &&
        !contents.contains(event.target)) contents.open = false;
  });
  root.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.defaultPrevented) return;
    if (book.hidden) return;
    if (!contents.open && !event.altKey && !event.ctrlKey && !event.metaKey &&
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      const { album, index } = findPage(releaseId, track)!;
      const next = album.tracks[index + (event.key === 'ArrowLeft' ? -1 : 1)];
      if (next) turn(findPage(releaseId, next)!);
    }
    if (event.key === 'Escape' && contents.open) {
      event.preventDefault();
      contents.open = false;
      summary.focus();
    }
  });
  function syncChapter(event: Event) {
    // Keep the keyboard on the same control when an echo becomes readable.
    if (event instanceof CustomEvent && !event.detail?.newChapters?.length) return;
    const focus = document.activeElement;
    const focused = focus instanceof HTMLElement && book.contains(focus) ? focus : null;
    const expanded = Array.from(book.querySelectorAll('details[open]'), d => d.className);
    const offset = root.scrollTop;
    render();
    for (const detail of book.querySelectorAll('details')) detail.open = expanded.includes(detail.className);
    root.scrollTop = offset;
    if (focused) {
      const match = Array.from(book.querySelectorAll<HTMLElement>('button, summary'))
        .find(el => el.className === focused.className && el.textContent === focused.textContent);
      (match ?? book.querySelector<HTMLElement>('h3'))?.focus({ preventScroll: true });
    }
  }
  window.addEventListener('story-reset', () => setPreview(false), { signal });
  for (const name of ['play', 'pause']) player.audio.addEventListener(name, () => { cancelLookup(); syncAudio(); }, { signal });
  player.addEventListener('play-session', syncAudio, { signal });
  window.addEventListener('story-unlock-updated', syncChapter, { signal });
  switchView('songs');
  modal?.showModal();
  const discovered = location && chapterPage(location.chapter, exhibition(), location.songTitle);
  if (discovered) turn(discovered);
  else render('enter');
}
