// 图录仅展示专辑曲目下手动加入的影像，不按文件名补全、不写入歌曲关联。
import type { CatalogVideo } from '../../shared/collection.js';
import { displayCatalogTitle } from '../../shared/song-aliases.js';
import type { MediaRecord } from '../../shared/library.js';
import { t } from '../localization/i18n.js';
import type { Player } from '../playback/player.js';

export function atlasVideos(records: MediaRecord[], links: CatalogVideo[], releaseId: string, track: string) {
  const ids = new Set(links.filter(link => link.releaseId === releaseId && link.track === track)
    .map(link => link.videoId));
  return records.filter(record => ids.has(record.id) && record.kind === 'mv' && !record.missing &&
    record.url === 'local-media://library/' + record.id);
}

// 只在第一次点选影像时借用暂停。媒体键、切歌及其他播放器接管后，放弃续播。
export function pauseForAtlas(player: Pick<Player, 'media' | 'addEventListener'>, dismiss: () => void) {
  const origin = player.media;
  const resume = !origin.paused;
  const controls = new AbortController();
  const { signal } = controls;
  const interrupt = () => {
    if (signal.aborted) return;
    controls.abort();
    dismiss();
  };
  player.addEventListener('play-request', interrupt, { signal });
  player.addEventListener('play-session', interrupt, { signal });
  origin.addEventListener('play', interrupt, { signal });
  if (resume) origin.pause();
  return {
    interrupt,
    close() {
      if (signal.aborted) return;
      controls.abort();
      if (resume && player.media === origin && origin.paused && !origin.ended) {
        void origin.play().catch(() => { /* 系统阻止续播时留给用户手动恢复。 */ });
      }
    },
  };
}

export function openAtlasScreen(player: Player, records: MediaRecord[], releaseId: string, track: string): void {
  if (document.querySelector('dialog.atlas-screen[open]')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'atlas-screen';
  const header = document.createElement('header');
  const title = document.createElement('h2');
  title.textContent = displayCatalogTitle(track);
  title.id = 'atlas-screen-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const close = document.createElement('button');
  close.className = 'quiet';
  close.textContent = t('关闭');
  close.onclick = () => dialog.close();
  header.append(title, close);
  const notice = document.createElement('p');
  notice.setAttribute('role', 'status');
  notice.textContent = t('正在读取本地影像…');
  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.hidden = true;
  const list = document.createElement('div');
  list.className = 'atlas-screen-list';
  dialog.append(header, notice, video, list);
  document.body.append(dialog);
  dialog.onkeydown = event => event.stopPropagation();
  dialog.showModal();

  let session: ReturnType<typeof pauseForAtlas> | undefined;
  const stopListening = window.sources.onBilibiliVideoState(state => {
    if (state.active) session?.interrupt();
  });
  // Pausing the shared player would also pause the other listener's music.
  const leaveRoomEvents = window.listenTogether.onRoomEvent(event => {
    if (event.type === 'state' && event.state.status !== 'idle') session?.interrupt();
  });
  dialog.onclose = () => {
    leaveRoomEvents();
    stopListening();
    video.pause();
    video.removeAttribute('src');
    video.load();
    session?.close();
    dialog.remove();
  };

  let attempt = 0;
  function preview(item: MediaRecord) {
    if (!dialog.open) return;
    if (document.querySelector('#listen-together-toggle[data-active="true"]')) {
      notice.textContent = t('一起听时无法单独预览影像。');
      return;
    }
    if (document.body.classList.contains('bilibili-playing')) {
      notice.textContent = t('请先关闭 B 站视频。');
      return;
    }
    session ??= pauseForAtlas(player, () => dialog.close());
    const current = ++attempt;
    const failed = () => {
      if (dialog.open && current === attempt) notice.textContent = t('影像无法播放，请检查文件或选择其他版本。');
    };
    list.querySelectorAll('button').forEach(button =>
      button.setAttribute('aria-current', String(button.dataset.videoId === item.id)));
    notice.textContent = '';
    video.hidden = false;
    video.volume = player.media.volume;
    video.muted = player.media.muted;
    video.onerror = failed;
    video.src = item.url;
    void video.play().catch(failed);
  }

  void window.collection.catalogVideos().then(links => {
    if (!dialog.open) return;
    const files = atlasVideos(records, links, releaseId, track);
    notice.textContent = files.length ? '' : t('暂无可用影像。可在专辑曲目的「更多」中加入自定义 MV。');
    for (const item of files) {
      const button = document.createElement('button');
      button.className = 'quiet';
      button.dataset.videoId = item.id;
      button.textContent = item.name;
      button.setAttribute('aria-current', 'false');
      button.onclick = () => preview(item);
      list.append(button);
    }
  }).catch(() => {
    if (dialog.open) notice.textContent = t('无法读取关联影像，请重试。');
  });
}
