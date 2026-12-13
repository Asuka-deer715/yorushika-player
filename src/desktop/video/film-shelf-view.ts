import type { BilibiliVideoState } from '../../shared/online-sources.js';
import type { CollectionApi } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import { formatText, t } from '../localization/i18n.js';
import type { Player } from '../playback/player.js';
import { isLocalVideoRecord, resolveOnlineWindowMv } from '../playback/window-train-mv.js';
import { filmShelf, previewSession, type AlbumTrack } from './film-shelf.js';
import type { SongFilm } from './song-films.js';

function node<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '') {
  const element = document.createElement(tag);
  element.className = cls;
  element.textContent = text;
  return element;
}

const starKey = 'song-film-favorites-v1';
function favorites(): Set<string> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(starKey) ?? '[]');
    if (Array.isArray(ids)) return new Set(ids.filter(id => typeof id === 'string'));
  } catch { /* 损坏的收藏不影响本地播放。 */ }
  return new Set();
}

export function openFilmShelf(
  player: Player, api: CollectionApi, audio: MediaRecord, records: MediaRecord[], external: BilibiliVideoState | null, album?: AlbumTrack,
) {
  if (document.querySelector('.film-shelf[open]')) return;
  const dialog = node('dialog', 'film-shelf');
  dialog.setAttribute('aria-labelledby', 'film-heading');
  const header = node('header', 'film-header');
  const title = node('h2', '', album?.track ?? audio.routing?.title ?? audio.name);
  title.id = 'film-heading';
  const close = node('button', 'film-exit', '×');
  close.setAttribute('aria-label', t('关闭'));
  close.onclick = () => dialog.close();
  header.append(node('span','film-kicker',t('歌曲影像')), title, close);
  const stage = node('div', 'film-stage');
  const video = node('video', 'film-screen');
  video.controls = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.hidden = true;
  const caption = node('p', 'film-caption', t('选择一个版本开始放映'));
  const notice = node('p', 'film-message', t('正在读取本地影像…'));
  notice.setAttribute('role','status');
  stage.append(video, caption, notice);
  const body = node('div', 'film-body');
  const sidebar = node('section', 'film-list');
  const toolbar = node('div','film-filters');
  const choices = node('div','film-choices');
  const other = node('div','film-options');
  sidebar.append(toolbar, choices, other);
  body.append(stage, sidebar);
  dialog.append(header, body);
  document.body.append(dialog);
  // Esc 只关放映厅，避免同时离开正在播放页。
  dialog.addEventListener('keydown', event => event.stopPropagation());
  const session = previewSession(player, () => dialog.close());
  let generation = 0;
  let selected = '';
  let filter = 'all';
  let stars = favorites();
  const stopListening = window.sources.onBilibiliVideoState(state => {
    if (!state.active && state.key !== external?.key) return;
    external = state;
    if (state.active && !state.paused && selected) session.interrupt();
  });
  dialog.onclose = () => {
    stopListening();
    generation++;
    video.pause();
    video.removeAttribute('src');
    video.load();
    session.close();
    dialog.remove();
  };
  dialog.showModal();

  function playing(id: string) {
    selected = id;
    choices.querySelectorAll<HTMLButtonElement>('[data-video-id]').forEach(button =>
      button.setAttribute('aria-current', String(button.dataset.videoId === id)));
  }

  function preview(id: string, url: string, name: string) {
    if (external?.active && !external.paused) {
      notice.textContent = t('请先暂停正在播放的 B 站视频。');
      return;
    }
    const attempt = ++generation;
    const failed = () => {
      if (dialog.open && generation === attempt) notice.textContent = t('此版本无法播放，请检查文件或选择其他版本。');
    };
    session.begin();
    playing(id);
    notice.textContent = '';
    caption.textContent = name;
    video.hidden = false;
    video.muted = player.media.muted;
    video.volume = player.media.volume;
    video.onerror = failed;
    video.src = url;
    void video.play().catch(failed);
  }

  function versionRow(film: SongFilm) {
    const {record, category, year, performance, source} = film;
    const row = node('div', 'film-entry');
    const play = node('button', 'film-version');
    play.dataset.videoId = record.id;
    play.disabled = record.missing;
    const type = category === 'live' ? 'LIVE' : category === 'official' ? t('官方 MV') : t('本地视频');
    const origin = source === 'linked' ? t('歌曲关联') : source === 'catalog' ? t('专辑关联') : t('文件名匹配');
    const label = [type,year,origin,record.missing ? t('文件失效') : ''].filter(Boolean).join(' · ');
    play.append(node('span','film-meta',label), node('strong','',performance || record.name));
    play.title = record.name;
    play.setAttribute('aria-current',String(record.id === selected));
    play.onclick = () => preview(record.id, record.url, record.name);
    const star = node('button', 'film-star');
    star.dataset.starId = record.id;
    const sync = () => {
      const saved = stars.has(record.id);
      star.textContent = saved ? '★' : '☆';
      star.setAttribute('aria-pressed',String(saved));
      star.title = saved ? t('取消收藏') : t('收藏影像');
      star.setAttribute('aria-label',star.title + ' · ' + record.name);
    };
    sync();
    star.onclick = () => {
      const next = new Set(stars);
      if (next.has(record.id)) next.delete(record.id); else next.add(record.id);
      try { localStorage.setItem(starKey, JSON.stringify([...next])); }
      catch { notice.textContent = t('无法保存收藏，请检查本地存储。'); return; }
      stars = next;
      sync();
      if (filter === 'starred') {
        row.remove();
        if (!choices.childElementCount) choices.append(node('p','film-none',t('这首歌还没有收藏的影像。')));
        toolbar.querySelector<HTMLButtonElement>('[data-filter=starred]')?.focus();
      }
    };
    row.append(play, star);
    return row;
  }

  async function load() {
    const { films, local, track, onlineTarget } = await filmShelf(api, audio, records, album);
    if (!dialog.open) return;
    notice.textContent = '';
    if (track) title.textContent = track.track;
    const show = () => {
      toolbar.querySelectorAll<HTMLButtonElement>('button').forEach(btn =>
        btn.setAttribute('aria-pressed',String(btn.dataset.filter === filter)));
      const items = films.filter(f => filter === 'starred' ? stars.has(f.record.id)
        : filter === 'all' || filter === f.category);
      choices.replaceChildren(...items.map(versionRow));
      if (!items.length) choices.append(node('p','film-none',filter === 'starred'
        ? t('这首歌还没有收藏的影像。') : t('没有匹配的本地影像。')));
    };
    toolbar.replaceChildren();
    for (const [key,label] of [['all',t('全部')], ['official',t('官方 MV')], ['live','LIVE'], ['starred',t('已收藏')]]) {
      const button = node('button','',label);
      button.dataset.filter = key;
      button.onclick = () => { filter = key; show(); };
      toolbar.append(button);
    }
    show();
    const online = node('button','quiet', t('播放在线 MV（按音源顺位）'));
    online.onclick = async () => {
      if (!onlineTarget) return;
      const request = ++generation;
      online.disabled = true;
      notice.textContent = t('正在查找在线 MV…');
      try {
        const url = await resolveOnlineWindowMv(onlineTarget);
        if (!dialog.open || request !== generation) return;
        if (url) preview('online', url, t('在线 MV') + ' · ' + onlineTarget.name);
        else notice.textContent = t('未找到已登录平台的歌曲关联 MV');
      } catch {
        if (request === generation) notice.textContent = t('在线 MV 查找失败，请重试');
      } finally { online.disabled = false; }
    };
    other.replaceChildren();
    if (onlineTarget) other.append(online);
    const videos = records.filter(isLocalVideoRecord);
    if (!videos.length) return;
    const manual = node('details','film-manual');
    manual.append(node('summary','', t('手动选择其他本地视频')));
    const linked = new Set(films.filter(f => f.source === 'linked').map(f => f.record.id));
    // 手动操作与候选预览分离，浏览和放映都不写入关联表。
    manual.ontoggle = () => {
      if (!manual.open || manual.childElementCount > 1) return;
      for (const item of videos) {
        const row = node('div','film-entry');
        const watch = node('button','',item.name);
        watch.onclick = () => preview(item.id,item.url,item.name);
        row.append(watch);
        if (local) {
          const remove = linked.has(item.id);
          const edit = node('button','quiet',remove ? t('取消关联') : t('关联'));
          edit.setAttribute('aria-label', formatText('{1} · {2}',edit.textContent!,item.name));
          edit.onclick = async () => {
            edit.disabled = true;
            try {
              if (remove) await api.unlinkVideo(local.id,item.id);
              else await api.linkVideo(local.id,item.id);
              if (dialog.open) { filter = 'all'; await load(); }
            } catch { notice.textContent = t('无法更新关联，请重试。'); }
            finally { edit.disabled = false; }
          };
          row.append(edit);
        }
        manual.append(row);
      }
    };
    other.append(manual);
  }
  void load().catch(() => { notice.textContent = t('无法读取影像，请关闭后重试。'); });
}
