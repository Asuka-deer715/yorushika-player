import type { MacCommand, MacDesktopApi } from '../../shared/mac-desktop.js';
import type { BilibiliVideoState, OnlineSourcesApi } from '../../shared/online-sources.js';
import { recordingName } from '../../shared/media-name.js';
import type { Player } from '../playback/player.js';

declare global {
  interface Window { macDesktop?: MacDesktopApi }
}

type VideoState = () => BilibiliVideoState | null;
type VideoControl = OnlineSourcesApi['bilibiliVideoControl'];

/** Publish only display metadata. Never pass stream URLs or private file paths to Now Playing. */
export function bindMacMedia(
  player: Player, video: VideoState, control: VideoControl,
  session = navigator.mediaSession, Metadata = globalThis.MediaMetadata,
) {
  let lastTrack = '';
  let lastName = '';
  const sync = (coverId?: string, coverUrl?: string) => {
    if (!session) return;
    const item = player.current;
    const state = video();
    const clip = state?.active ? state : null;
    const id = clip ? 'bilibili:' + clip.key : item?.id;
    if (coverId && coverId !== id) return;
    const media = player.media;
    const paused = clip ? !clip.ready || clip.paused : media.paused;
    const playback = !id ? 'none' : paused ? 'paused' : 'playing';
    if (session.playbackState !== playback) session.playbackState = playback;
    if (!id) {
      lastTrack = lastName = '';
      session.metadata = null;
      session.setPositionState?.();
      return;
    }
    const name = clip ? clip.title || 'Bilibili' : item!.name;
    if (Metadata && (id !== lastTrack || name !== lastName || coverId)) {
      const track = !clip && (item?.actualTrack ?? item?.routing);
      const info = track || recordingName(name);
      const artwork = coverUrl && /^data:image\/(png|jpeg|webp);base64,/i.test(coverUrl) ? [{src:coverUrl}] : [];
      session.metadata = new Metadata({ title: info.title || name, artist: info.artist, album: info.album, artwork });
      lastTrack = id;
      lastName = name;
    }
    const duration = clip ? clip.duration : player.displayDuration ?? media.duration;
    const position = clip ? clip.position : player.displayPosition ?? media.currentTime;
    const rate = clip ? 1 : media.playbackRate;
    if (duration && Number.isFinite(duration) && duration > 0 && Number.isFinite(position)) {
      session.setPositionState?.({duration, playbackRate: rate || 1, position: Math.max(0, Math.min(duration, position!))});
    } else {
      session.setPositionState?.();
    }
  };
  if (!session) return sync;
  const action = (key: MediaSessionAction, handler: MediaSessionActionHandler) => {
    // Older system media controllers may not expose all seek actions.
    try { session.setActionHandler(key, handler); } catch { /* unsupported action */ }
  };
  const setPlaying = (play: boolean) => {
    if (video()?.active) void control(play ? 'play' : 'pause');
    else if (player.current && player.media.paused === play) player.toggle();
  };
  const seek = (seconds: number, relative: boolean) => {
    const state = video();
    const clip = state?.active ? state : null;
    const duration = clip ? clip.duration : player.displayDuration ?? player.media.duration;
    if (!duration || duration <= 0 || !Number.isFinite(duration)) return;
    const time = seconds + (relative ? (clip ? clip.position ?? 0 : player.displayPosition ?? player.media.currentTime) : 0);
    if (!Number.isFinite(time)) return;
    const target = Math.max(0, Math.min(duration, time));
    if (clip) void control('seek', target);
    else if (player.current) player.seek(target / duration);
  };
  action('play', () => setPlaying(true));
  action('pause', () => setPlaying(false));
  action('stop', () => setPlaying(false));
  action('previoustrack', () => { if (!video()?.active) player.next(-1); });
  action('nexttrack', () => { if (!video()?.active) player.next(1); });
  action('seekto', event => seek(event.seekTime ?? NaN, false));
  action('seekbackward', event => seek(-(event.seekOffset ?? 10), true));
  action('seekforward', event => seek(event.seekOffset ?? 10, true));
  player.addEventListener('change', () => sync());
  sync();
  return sync;
}

export function isPlaybackSpace(event: KeyboardEvent) {
  return event.key === ' ' && !event.defaultPrevented && !event.repeat && !event.isComposing &&
    !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey &&
    !(event.target as Element | null)?.closest?.(
      'input, textarea, select, button, a, summary, video, [contenteditable], [tabindex], [role=button], dialog',
    );
}

export function installMacDesktop(
  player: Player, video: VideoState, search: () => void,
  importFolder: () => void, changeVolume: (delta: number) => void,
) {
  const mac = window.macDesktop;
  if (!mac) return;
  const root = document.documentElement;
  root.classList.add('macos');
  mac.onFullScreen(full => root.classList.toggle('mac-fullscreen', full));

  const click = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();
  const toggle = () => click('#toggle');
  const commands: Record<MacCommand, () => void> = {
    'play-pause': toggle,
    previous: () => click('#previous'),
    next: () => click('#next'),
    search, 'open-folder': importFolder,
    settings: () => click('#settings'),
    mini: () => click('#mini-mode'),
    lyrics: () => click('.desktop-lyrics-toggle'),
    'volume-up': () => changeVolume(5),
    'volume-down': () => changeVolume(-5),
  };
  const blocked = () => document.querySelector('dialog[open], [aria-modal="true"], .intro');
  mac.onCommand(command => {
    if (blocked() && ['settings', 'open-folder', 'search'].includes(command)) return;
    commands[command]();
  });
  document.addEventListener('keydown', event => {
    if (!isPlaybackSpace(event) || blocked()) return;
    event.preventDefault();
    toggle();
  });
  return bindMacMedia(player, video, (...args) => window.sources.bilibiliVideoControl(...args).catch(() => false));
}
