import type { MediaRecord } from '../../shared/library.js';
import type { CatalogAssignment } from '../../shared/collection.js';
import { releases, type Release } from '../catalog/catalog-data.js';
import { releaseArtist } from '../catalog/catalog-match-keys.js';
import { formatText, t } from '../localization/i18n.js';
import { featuredReleases, localHomeCover } from './home-cover-art.js';
import type { HomeViewDeps } from './home-view.js';
import { currentExhibit, exhibitFor, exhibitReleases, requestedExhibit } from './tousaku-collection.js';
import { createExhibitFlights } from './tousaku-exhibit-motion.js';
import { createTurntableDrive } from './tousaku-turntable-drive.js';
import { verifiedReleaseCovers } from '../catalog/verified-release-covers.js';
import { mountTousakuHomeLyrics } from './tousaku-home-lyrics.js';

export interface ExhibitionContext { release?: Release; track?: string; }

const art = './assets/home-covers/tousaku/';
const exhibits = new Map([
  ['natsukusa', '花束'], ['makeinu', '白纸与钢笔'], ['dakara', '照片与木盒'], ['elma', '牛皮日记本'],
  ['tousaku', '卡带'], ['sousaku', '空碟片壳'], ['gentou', '画集'], ['nininsyou', '信件'],
]);
const closedStyles = new Set(['makeinu','dakara','elma','sousaku']);
const fullStyles = new Set([...closedStyles, 'natsukusa', 'tousaku', 'gentou', 'nininsyou']);
const overheadArt = (style: string) => fullStyles.has(style) ? art + style + '-deck-top.webp' : undefined;
let previewReleaseId: string | undefined;
let selectionSourceId: string | undefined;
let parkedTrackId: string | undefined;


function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) {
  const el = document.createElement(tag);
  el.className = 'tb-' + cls;
  if (text) el.textContent = text;
  return el;
}

function image(cls: string, src?: string, lazy = false) {
  const img = make('img', cls);
  img.alt = '';
  img.draggable = false;
  img.decoding = 'async';
  if (lazy) img.loading = 'lazy';
  if (src) img.src = src;
  return img;
}

function action(cls: string, label: string, onClick: () => void) {
  const el = make('button', cls, label);
  el.type = 'button';
  el.onclick = onClick;
  return el;
}

function bundledJacket(id: string) {
  const cover = featuredReleases.find(item => item.id === id);
  if (cover) return localHomeCover(cover.galleryId);
  const local = ({'9':'moon-cover','10':'train-cover','11':'curtain-cover','collab-n-hello':'hello-cover','collab-s-tomoshiboshi':'tomoshiboshi-cover'} as Record<string,string>)[id];
  return local ? art + local + '.webp' : '';
}

function shelfLabel(id: string): string | undefined {
  // Full original release names remain in the detail header and accessibly on the button.
  return ({'8':'夏草','7':'負け犬','6':'音楽を辞めた'} as Record<string,string>)[id];
}

export function mountTousakuExhibit(
  root: HTMLElement, deps: HomeViewDeps, signal: AbortSignal,
  onContext: (context: ExhibitionContext) => void,
  onAlbumSelected: (release: Release) => void,
  onSelectionCleared: () => void,
) {
  const lineup = exhibitReleases();
  const find = (id?: string) => releases.find(item => item.id === id);
  const flights = createExhibitFlights(signal);
  // Pre-decode local platter renders so even the first keyboard selection
  // can blend into its real physical pose before touching the rotating platform.
  const poses = new Map<string, HTMLImageElement>();
  for (const style of fullStyles) {
    const src = overheadArt(style)!;
    const pose = image('object-image', src);
    pose.fetchPriority = 'low';
    poses.set(src, pose);
    void pose.decode().catch(() => {});
  }
  const header = make('header', 'archive-head');
  header.append(make('p', 'archive-name', t('陈列室 · 盗作')));
  const page = action('archive-link', t('全部专辑') + ' ↗', () => deps.onOpenRoute('catalog'));
  header.append(page);

  const scene = make('section', 'exhibition');
  const info = make('div', 'on-display');
  const eyebrow = make('p', 'edition');
  const title = make('h1', 'exhibit-title');
  title.lang = 'ja';
  const motif = make('p', 'object-caption');
  let recordRelease: Release | undefined;
  const openRelease = () => {
    if (recordRelease) deps.onOpenRelease(recordRelease.id);
    else deps.onOpenRoute('catalog');
  };
  const viewRelease = action('exhibit-link', t('打开专辑主页') + ' ↗', openRelease);
  const reset = action('exhibit-reset', t('归还展品'), returnExhibit);
  const details = make('div', 'exhibit-actions');
  details.append(viewRelease, reset);
  const exhibitText = make('div', 'exhibit-text');
  exhibitText.append(eyebrow, title, motif);
  const lyricSheet = make('section', 'hero-lyrics');
  lyricSheet.hidden = true;
  info.append(exhibitText, lyricSheet, details);

  const deck = action('deck', '', openRelease);
  deck.dataset.deck = 'idle';
  const base = image('deck-body', art + 'deck-rig-base.webp');
  base.fetchPriority = 'high';

  const position = make('span', 'deck-object');
  const prop = make('span', 'deck-prop');
  const objectArt = image('object-image');
  prop.append(objectArt);
  const vinyl = make('span', 'playing-vinyl');
  const spin = make('span', 'vinyl-rotor');
  spin.append(image('vinyl-texture', art + 'lp-rotation.webp'));
  const label = make('span', 'vinyl-label');
  const coverArt = image('cover-art');
  coverArt.addEventListener('error', () => {
    coverArt.removeAttribute('src');
    deck.dataset.cover = 'missing';
    paintMotif();
  }, { signal });
  label.append(coverArt);
  spin.append(label);
  vinyl.append(spin);
  const spindle = image('deck-body tb-deck-spindle', art + 'spindle-rig.webp');
  const arm = image('deck-body tb-deck-arm', art + 'arm-rig.webp');
  deck.append(base, vinyl, spindle, position, arm);
  position.append(prop);
  const drive = createTurntableDrive(deck, {object: prop, vinyl: spin}, signal);
  scene.append(info, deck);
  const plate = make('section', 'archive-shelf');
  plate.setAttribute('aria-label', t('专辑陈列'));
  const shelf = make('div', 'exhibits');
  plate.append(shelf);

  let current: MediaRecord | null | undefined;
  let identityKey = '';
  let objectTicket = 0;
  let objectKey = '';
  let activeKey = '';
  let displayId: string | undefined;
  let exhibitStyle = '';
  let motionActive = false;
  let returningId: string | undefined;
  let spinning = false;
  let wantsPhoto = false;
  const pictureFor = (id: string | undefined) => id ? tiles.find(tile => tile.dataset.releaseId === id)
    ?.querySelector<HTMLElement>('.tb-exhibit-image') ?? undefined : undefined;
  let assignment = new Map<string, CatalogAssignment>();
  const covers = new Map<string, Promise<string>>();

  const cachedCover = (release: Release) => {
    if (bundledJacket(release.id)) return Promise.resolve(bundledJacket(release.id));
    let work = covers.get(release.id);
    if (!work) {
      work = Promise.resolve().then(() => window.catalogCoverCache.get(release.id)).catch(() => '');
      covers.set(release.id, work);
    }
    return work;
  };

  const tiles = lineup.map(release => {
    const style = exhibitFor(release.id);
    const tile = action('exhibit', '', () => {
      previewReleaseId = release.id;
      selectionSourceId = deps.playback?.current?.id;
      parkedTrackId = undefined;
      render(true, true);
      onAlbumSelected(release);
    });
    tile.dataset.releaseId = release.id;
    tile.title = release.name;
    tile.setAttribute('aria-label', release.name);
    const thumb = make('span', 'exhibit-image');
    const shelfPose = closedStyles.has(style) && style !== 'elma' ? style + '-closed' : style;
    thumb.append(image('object-image', art + shelfPose + '.webp', true));
    const caption = make('span', 'exhibit-caption', shelfLabel(release.id) ?? release.name);
    caption.lang = 'ja';
    const kind = make('small', 'exhibit-kind', t(exhibits.get(style) ?? '唱片封套'));
    tile.append(thumb, caption, kind);
    shelf.append(tile);
    return tile;
  });

  const prev = action('shelf-step', '‹', () => shelf.scrollBy({ left: -Math.max(210, shelf.clientWidth * .57), behavior: scrollBehavior() }));
  prev.setAttribute('aria-label', t('上一组专辑'));
  const next = action('shelf-step', '›', () => shelf.scrollBy({ left: Math.max(210, shelf.clientWidth * .57), behavior: scrollBehavior() }));
  next.setAttribute('aria-label', t('下一组专辑'));
  function scrollBehavior(): ScrollBehavior {
    return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  }
  const sheet = make('div', 'shelf-controls');
  sheet.append(prev, next);
  header.append(sheet);
  const edges = () => {
    prev.disabled = shelf.scrollLeft < 2;
    next.disabled = Math.ceil(shelf.scrollLeft + shelf.clientWidth) >= shelf.scrollWidth - 1;
    sheet.hidden = prev.disabled && next.disabled;
  };
  const resize = new ResizeObserver(edges);
  resize.observe(shelf);
  shelf.addEventListener('scroll', edges, { passive: true, signal });
  signal.addEventListener('abort', () => resize.disconnect(), { once: true });

  function paintMotif() {
    if (!activeKey) { motif.textContent = t('选择一张专辑，把展品放到唱片台上'); return; }
    const kind = t(exhibits.get(exhibitStyle) ?? '唱片封套');
    const unavailable = deck.dataset.cover === 'missing';
    motif.textContent = wantsPhoto ? t(unavailable ? '暂无已确认的封面' : '专辑封面唱片') : kind;
  }

  function returnExhibit() {
    const item = deps.playback?.current;
    parkedTrackId = item?.kind === 'audio' ? item.id : undefined;
    previewReleaseId = undefined;
    selectionSourceId = undefined;
    onSelectionCleared();
    render(true, true);
  }

  function showObject(rec: MediaRecord | null, release: Release | undefined) {
    const key = activeKey + (rec && !release ? ':' + rec.id : '');
    if (key === objectKey) return;
    objectKey = key;
    const ticket = ++objectTicket;
    coverArt.removeAttribute('src');
    deck.dataset.cover = 'missing';
    if (!activeKey) return;
    if (!wantsPhoto) {
      objectArt.src = overheadArt(exhibitStyle)!;
      return;
    }
    const show = (src: string) => {
      if (ticket !== objectTicket || signal.aborted) return;
      deck.dataset.cover = src ? 'ready' : 'missing';
      if (src) coverArt.src = src;
      paintMotif();
    };
    if (release) {
      const local = bundledJacket(release.id);
      if (local) { show(local); return; }
      void cachedCover(release).then(async cover => {
        if (cover) { show(cover); return; }
        // No ambiguous provider or track-title fallback for a chosen known release.
        const official = verifiedReleaseCovers[release.id];
        if (!official || ticket !== objectTicket || signal.aborted) { show(''); return; }
        try {
          const saved = await window.catalogCoverCache.save(release.id, official);
          if (saved) covers.set(release.id, Promise.resolve(saved));
          show(saved);
        } catch { show(''); }
      });
    } else if (rec) {
      // Actual user-supplied cover for an uncatalogued track; never use unrelated art.
      void deps.collection.cover(rec.id).then(show).catch(() => show(''));
    }
  }

  function paintDeck() {
    const mode = motionActive ? 'moving' : !activeKey ? 'idle' : wantsPhoto ? 'vinyl' : 'object';
    const running = !motionActive && !!activeKey && spinning;
    deck.dataset.deck = mode;
    deck.dataset.spin = String(running);
    drive(mode === 'moving' ? 'idle' : mode, running);
    for (const tile of tiles) {
      const id = tile.dataset.releaseId;
      tile.setAttribute('aria-pressed', String(id === displayId));
      tile.toggleAttribute('data-lifted', id === displayId || id === returningId);
    }
  }

  function render(force = false, fly = false) {
    const playback = deps.playback;
    const item = document.body.classList.contains('bilibili-playing') ? null : playback?.current;
    const active = item?.kind === 'audio' ? item : null;
    const media = playback?.media;
    const hasPaused = !media || media.paused || media.ended;
    const playing = !hasPaused && !!media && media.readyState >= 3;
    const playbackText = hasPaused ? '已暂停 · {1}' : playing ? '正在播放 · {1}' : '准备播放 · {1}';
    const key = active
      ? JSON.stringify([active.id, active.name, active.actualTrack, active.routing, active.catalogTags, playbackText])
      : '';
    // timeupdate must not cancel a visual transition or replace an image every tick.
    if (!force && current === active && key === identityKey) return;
    current = active;
    identityKey = key;
    const match = currentExhibit(active, active ? assignment.get(active.id) : undefined);
    const release = find(match?.releaseId);
    const request = requestedExhibit(active);
    const selectedMatch = match?.releaseId === previewReleaseId ? match
      : request?.releaseId === previewReleaseId ? request : undefined;
    // A formal single may be the song requested from this album, not a new selection.
    if (previewReleaseId && active && active.id !== selectionSourceId && !selectedMatch) {
      previewReleaseId = undefined;
      selectionSourceId = undefined;
    }
    const preview = find(previewReleaseId);
    if (active && parkedTrackId && active.id !== parkedTrackId) parkedTrackId = undefined;
    const follows = !!active && active.id !== parkedTrackId;
    const previous = activeKey;
    const leaving = displayId;
    const leavingPose = !wantsPhoto && previous ? overheadArt(exhibitStyle) : undefined;
    const leavingRect = previous && position.isConnected ? position.getBoundingClientRect() : undefined;
    recordRelease = preview ?? (follows ? release : undefined);
    activeKey = recordRelease ? 'release:' + recordRelease.id : !follows ? '' : 'media:' + active.id;
    displayId = recordRelease?.id;
    exhibitStyle = exhibitFor(displayId);
    wantsPhoto = !!activeKey && !fullStyles.has(exhibitStyle);
    spinning = follows && playing && (!preview || !!selectedMatch);
    position.dataset.object = exhibitStyle;
    const currentTitle = active ? deps.displayName(active.name) : '';
    title.textContent = recordRelease?.name ?? (follows ? currentTitle : t('唱片台'));
    eyebrow.textContent = recordRelease
      ? [releaseArtist(recordRelease), recordRelease.date.slice(0, 4)].filter(Boolean).join('  /  ')
      : 'T–33';
    exhibitText.hidden = !!active;
    // Show the selected album immediately, without highlighting an unrelated track.
    onContext(preview
      ? { release: preview, track: selectedMatch?.track }
      : active ? { release, track: match?.track } : { release: recordRelease });
    viewRelease.textContent = t(recordRelease ? '打开专辑主页' : '全部专辑') + ' ↗';
    viewRelease.title = recordRelease ? formatText('打开专辑：{1}', recordRelease.name) : t('全部专辑');
    reset.hidden = !activeKey;
    deck.title = recordRelease ? formatText('打开专辑：{1}', recordRelease.name) : t('全部专辑');
    deck.setAttribute('aria-label', deck.title);
    showObject(active, recordRelease);
    paintMotif();
    for (const tile of tiles) tile.classList.toggle('tb-in-play', Boolean(active && tile.dataset.releaseId === release?.id));
    if (previous !== activeKey) {
      const settle = (phase: 'moving' | 'done', returning: boolean) => {
        motionActive = phase === 'moving';
        returningId = returning ? leaving : undefined;
        paintDeck();
      };
      if (fly) {
        const landingPose = wantsPhoto ? undefined : overheadArt(exhibitStyle);
        flights.move(pictureFor(leaving), pictureFor(displayId), position, settle, {
          oldBox: leavingRect,
          departing: leavingPose ? poses.get(leavingPose) : undefined,
          landing: landingPose ? poses.get(landingPose) : undefined,
        });
      }
      else { flights.stop(); settle('done', false); }
    } else paintDeck();
  }

  deps.playback?.addEventListener('change', () => render(), { signal });
  void deps.collection.catalogAssignments().then(rows => {
    if (signal.aborted) return;
    assignment = new Map(rows.map(item => [item.mediaId, item]));
    render(true);
  }).catch(() => {});
  window.addEventListener('cover-changed', () => { objectKey = ''; render(true); }, { signal });
  root.append(header, scene, plate);
  render(true);
  mountTousakuHomeLyrics(lyricSheet, deps, signal);
}
