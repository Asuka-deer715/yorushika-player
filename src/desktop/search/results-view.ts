import { recordingName } from '../../shared/media-name.js';
import { releaseCover } from '../catalog/catalog-artwork.js';
import { featuredReleases, localHomeCover } from '../home/home-cover-art.js';
import { icon } from '../components/icons.js';
import { formatText, t } from '../localization/i18n.js';
import { matchesSunflower, openSunflower } from '../story/atlas-sunflower.js';
import {
  SOURCE_NAMES, saveOnlineSongButton, searchOnlineByPriority,
  type OnlineResults, type UnifiedOnlineTrack, type UnifiedSearchOptions,
} from '../shell/unified-search.js';
import { artistReleases, searchArtist, searchCatalog, searchLocalSongs } from './catalog-index.js';
import { catalogAlbumArtwork, onlineAlbumArtwork } from './result-artwork.js';
import { OnlineArtistWorks } from './online-artist-works.js';
import { creditedArtistCandidates, creditedArtistHint } from './credited-artist-hint.js';

const tabs = { all: '全部', local: '本地歌曲', catalog: '专辑与作品', online: '在线歌曲' };
type Tab = keyof typeof tabs;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function action(label: string, callback: () => void, style = 'result-action') {
  const button = el('button', style, label);
  button.type = 'button';
  button.onclick = callback;
  return button;
}

function entry(title: string, detail: string, select: () => void, album = false) {
  const row = el('div', 'result-entry');
  const main = action('', select, 'result-main');
  const art = el('span', 'result-row-art');
  art.innerHTML = icon(album ? 'disc' : 'play');
  main.append(art, el('span', 'result-name', title), el('small', 'result-meta', detail));
  main.title = [title, detail].filter(Boolean).join(' · ');
  if (!album) main.setAttribute('aria-label', t('播放') + ' ' + main.title);
  row.append(main);
  return { row, main, art };
}

function albumThumbnail(art: HTMLElement, url: string) {
  if (!url) return;
  const image = el('img', '');
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.onload = () => art.classList.add('has-album-art');
  image.onerror = () => image.remove();
  image.src = url;
  art.append(image);
}

// A provider may repeat the last page. Do not present duplicates as new results.
export function mergeOnlinePage(previous: UnifiedOnlineTrack[], incoming: UnifiedOnlineTrack[]) {
  const ids = new Set(previous.map(item => item.id));
  const fresh = incoming.filter(item => {
    if (ids.has(item.id)) return false;
    ids.add(item.id);
    return true;
  });
  return { tracks: previous.concat(fresh), more: fresh.length > 0 && incoming.length >= 20 };
}

/** One instance per submitted query. An older request can only update its own detached section. */
export class SearchResultsView {
  private readonly root = el('div', 'search-view');
  private readonly online = el('section', 'result-section');
  private readonly externalWorks?:OnlineArtistWorks;
  private tab: Tab = 'all';
  private tracks: UnifiedOnlineTrack[] = [];
  private page = 0;
  private busy = false;
  private failed = false;
  private more = false;

  constructor(
    private readonly query: string,
    private readonly options: UnifiedSearchOptions,
    private readonly back: () => void,
    preview?: Promise<OnlineResults>,
  ) {
    this.online.dataset.section = 'online';
    if(!searchArtist(this.query))this.externalWorks=new OnlineArtistWorks(this.query,window.platformAccounts,()=>{if(this.tab!=='catalog')this.switchTo('catalog');},(provider,rows,i)=>this.options.onPlayOnline(provider,rows,i));
    void this.load(preview);
  }

  mount(page: HTMLElement) {
    this.draw();
    page.replaceChildren(this.root);
  }

  private switchTo(tab: Tab) {
    this.tab = tab;
    this.draw();
    this.root.closest('main')?.scrollTo(0, 0);
    this.root.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus({ preventScroll: true });
  }

  private heading(tab: Exclude<Tab, 'all'>, count: number, more: boolean) {
    const header = el('div', 'result-heading');
    const title = el('h2', '', t(tabs[tab]));
    header.append(title);
    if (tab === 'online') {
      const platform = this.tracks[0]?.platform;
      if (platform) header.append(el('small', '', SOURCE_NAMES[platform] + ' · ' + formatText('已加载 {1} 首', count)));
    } else {
      header.append(el('small', '', String(count)));
    }
    if (this.tab === 'all' && more && tab !== 'online') header.append(action(t('查看全部') + ' ›', () => this.switchTo(tab)));
    return header;
  }

  private artistStrip(artist: NonNullable<ReturnType<typeof searchArtist>>) {
    const items = artistReleases(artist);
    const section = el('section', 'result-section');
    section.dataset.section = 'catalog';
    const header = el('div', 'result-heading');
    const label = items[0]?.tracks.length > 1 ? t('专辑') : t('单曲');
    header.append(el('h2', '', label), el('small', '', String(items.length)),
      action(t('全部作品') + ' ›', () => this.switchTo('catalog')));
    const strip = el('div', 'result-covers');
    for (const release of items.slice(0, 4)) {
      const button = action('', () => this.options.onOpenRelease(release.id), 'result-cover');
      button.title = release.name;
      const art = el('span', 'result-art');
      art.innerHTML = icon('disc');
      const cover = el('img', '');
      cover.alt = '';
      cover.onload = () => art.replaceChildren(cover);
      const featured = featuredReleases.find(item => item.id === release.id);
      if (featured) cover.src = localHomeCover(featured.galleryId);
      else void releaseCover(this.options.collection, release).then(url => {
        if (url && button.isConnected) cover.src = url;
      });
      button.append(art, el('span', 'result-album', release.name), el('small', '', release.date.slice(0, 4)));
      strip.append(button);
    }
    section.append(header, strip);
    return section;
  }

  private draw() {
    const records = this.options.getRecords();
    const local = searchLocalSongs(records, this.query);
    const catalog = searchCatalog(this.query);
    const sunflower = matchesSunflower(this.query);
    const count = catalog.length + Number(sunflower);
    const header = el('header', 'result-bar');
    const artist = this.tab === 'all' ? searchArtist(this.query) : undefined;
    if (artist) {
      const match = action('', () => this.options.onOpenArtist(artist.key), 'result-artist');
      const alternate = this.query.normalize('NFKC').toLowerCase() === artist.name.toLowerCase() ? artist.alias : this.query;
      const credit = el('span', 'result-artist-credit');
      credit.append(el('span', 'result-artist-alias', alternate), el('small', '', t('歌手')));
      match.append(el('span', 'result-artist-name', artist.name), credit,
        el('span', 'result-artist-link', t('浏览作品') + ' ›'));
      const title = el('h1', 'result-artist-title');
      title.append(match);
      header.append(title);
    } else {
      header.append(el('h1', '', this.query));
    }
    header.append(action('‹  ' + t('返回上一页'), this.back));
    const filters = el('div', 'result-filters');
    for (const key of Object.keys(tabs) as Tab[]) {
      const button = action(t(tabs[key]), () => this.switchTo(key), 'result-tab');
      button.setAttribute('aria-pressed', String(this.tab === key));
      button.dataset.tab = key;
      filters.append(button);
    }
    this.root.replaceChildren(header, filters);
    if (artist) this.root.append(this.artistStrip(artist));
    if(this.externalWorks){this.root.append(this.externalWorks.element);this.externalWorks.show(this.tab==='all'||this.tab==='catalog'?this.tab:'hidden',!count);}
    const songs = artist && local.length ? el('div', 'result-songs') : this.root;
    if (songs !== this.root) this.root.append(songs);
    const limit = this.tab === 'all' ? 4 : undefined;
    if (this.tab === 'all' && (!artist || local.length) || this.tab === 'local') {
      const section = el('section', 'result-section');
      section.dataset.section = 'local';
      section.append(this.heading('local', local.length, local.length > 4));
      if (!local.length) section.append(el('p', '', t('本地暂无匹配歌曲')));
      for (const item of local.slice(0, limit)) {
        const name = recordingName(item.name);
        const detail = item.missing ? t('文件不可用') : [item.catalogTags?.artist || name.artist, item.catalogTags?.album].filter(Boolean).join(' · ');
        const { row, main } = entry(name.artist ? name.title : item.name, detail, () => {
          this.options.onPlayLocal(item, this.options.getRecords().filter(record => record.kind === 'audio' && !record.missing));
        });
        main.disabled = item.missing;
        section.append(row);
      }
      songs.append(section);
    }
    if (!artist && (this.tab === 'all' || this.tab === 'catalog') && (count || !this.externalWorks)) {
      const section = el('section', 'result-section');
      section.dataset.section = 'catalog';
      section.append(this.heading('catalog', count, count > 4));
      if (!count) section.append(el('p', '', t('没有匹配的专辑或作品')));
      for (const { page, heading, detail } of catalog.slice(0, limit)) {
        const { row, art } = entry(heading, detail, () => this.options.onOpenRelease(page.album.id), true);
        section.append(row);
        void catalogAlbumArtwork(page.album.id).then(url => {
          if (art.isConnected) albumThumbnail(art, url);
        });
      }
      if (sunflower && (!limit || catalog.length < limit)) {
        const { row, main } = entry('向日葵', 'n-buna', () => openSunflower(main), true);
        section.append(row);
      }
      this.root.append(section);
    }
    if (this.tab === 'all' || this.tab === 'online') {
      this.drawOnline();
      songs.append(this.online);
    }
  }

  private drawOnline() {
    const section = this.online;
    section.replaceChildren(this.heading('online', this.tracks.length, false));
    for (const track of this.tracks) {
      const { row, art } = entry(track.title, [track.artist, track.album].filter(Boolean).join(' · '),
        () => this.options.onPlayOnline(track.platform, [track], 0));
      albumThumbnail(art, onlineAlbumArtwork(track));
      if (track.platform === 'netease') row.append(saveOnlineSongButton(track, this.options));
      section.append(row);
    }
    const status = el('div', 'result-status');
    status.setAttribute('role', 'status');
    if (this.busy) status.textContent = t('按顺位查找在线歌曲…');
    else if (this.failed) {
      status.textContent = t('在线检索失败，请检查网络或登录状态。');
      status.append(action(t('重试'), () => void this.load()));
    } else if (!this.tracks.length) status.textContent = t('没有找到匹配的在线歌曲，可尝试换个关键词。');
    else if (this.more) status.append(action(t('加载更多'), () => void this.load()));
    if (status.hasChildNodes()) section.append(status);
  }

  private async load(preview?: Promise<OnlineResults>) {
    if (this.busy) return;
    this.busy = true;
    this.failed = false;
    this.drawOnline();
    try {
      // Only page the selected source, never append another platform on a later miss.
      const platform = this.tracks[0]?.platform;
      const result = await (preview ?? searchOnlineByPriority(
        this.query, this.options.collection, platform ? [platform] : undefined, this.page + 1,
      ));
      if (result.unavailable) {
        this.failed = true;
        return;
      }
      const next = mergeOnlinePage(this.tracks, result.tracks);
      this.tracks = next.tracks;
      const artist=creditedArtistHint(this.query,this.tracks);
      this.externalWorks?.suggestArtists(creditedArtistCandidates(this.tracks),artist);
      this.more = next.more;
      this.page++;
    } catch {
      this.failed = true;
    } finally {
      this.busy = false;
      this.drawOnline();
    }
  }
}
