import type { SongVideoBackground } from '../../shared/song-video-background.js';
import { inkflowVisualSettings, visualCopy as copy, type VideoFitMode } from './inkflow-visual-settings.js';
import type { Player } from './player.js';
import { mountFilmPackBackdropPicker } from './film-pack-backdrop-picker.js';
import { backgroundVideoClock, compositionWidth, validSongVideoUrl } from './inkflow-video-clock.js';

let fitModeForThisWindow: VideoFitMode = 'ambient';

const incompatible = () => copy('无法预览这个背景。请重新选择，或恢复原有背景。', 'この背景は表示できません。選び直すか、元の背景に戻してください。', 'This background cannot be previewed. Choose another file or restore the default.');

export function mountInkflowVideoBackground(scene: HTMLElement, host: HTMLElement, player: Player,
  subtitleControls: HTMLElement, onStatus: (status: { ready: boolean; waiting: boolean }) => void, offerFilmPack = false) {
  const api = window.songVideoBackground;
  if (!document.querySelector('link[data-song-video-background]')) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'playback/inkflow-video-background.css';
    css.dataset.songVideoBackground = '';
    document.head.append(css);
  }
  if (!api) return null;

  const lifetime = new AbortController();
  const { signal } = lifetime;
  const video = document.createElement('video');
  video.className = 'inkflow-song-video';
  video.hidden = true;
  video.defaultMuted = video.muted = video.playsInline = true;
  video.volume = 0;
  video.preload = 'auto';
  video.disablePictureInPicture = true;
  video.setAttribute('aria-hidden', 'true');
  video.tabIndex = -1;
  // 低分辨率同源柔焦氛围延展层（160×90，极低开销消除非 16:9 素材的生硬黑边）
  const ambient = document.createElement('canvas');
  ambient.className = 'inkflow-song-ambient';
  ambient.width = 160;
  ambient.height = 90;
  ambient.setAttribute('aria-hidden', 'true');
  ambient.hidden = true;
  const ambientCtx = ambient.getContext('2d');
  let lastAmbientDraw = 0;
  // The host can be wider than the centered 16:9 stage. Fill only that
  // exposed surround using the same frame, preblurred at a tiny resolution.
  const matte = document.createElement('canvas');
  matte.className = 'inkflow-song-matte';
  matte.width = 80;
  matte.height = 45;
  matte.setAttribute('aria-hidden', 'true');
  matte.hidden = true;
  const matteCtx = matte.getContext('2d');
  if (matteCtx) matteCtx.filter = 'blur(3px) brightness(.78) saturate(.84)';
  host.append(matte);

  const picture = document.createElement('canvas');
  picture.className = 'inkflow-song-video inkflow-song-picture';
  picture.setAttribute('aria-hidden', 'true');
  picture.hidden = true;
  scene.prepend(ambient, video, picture);
  let fitMode: VideoFitMode = fitModeForThisWindow;
  scene.dataset.videoFit = fitMode;
  const setFitMode = (nextMode: VideoFitMode) => {
    fitMode = fitModeForThisWindow = nextMode;
    scene.dataset.videoFit = nextMode;
    ambient.hidden = nextMode === 'cover' || (video.hidden && picture.hidden);
    paint();
  };
  const settings = inkflowVisualSettings(scene, subtitleControls, mode => void change(mode), setFitMode);
  if (offerFilmPack) mountFilmPackBackdropPicker(settings.panel, id => void change('pack', id));
  const feedback = document.createElement('span');
  feedback.className = 'inkflow-video-feedback';
  feedback.setAttribute('role', 'status');
  feedback.hidden = true;
  let song = '';
  let loadedUrl = '';
  let entry: SongVideoBackground | null = null;
  let revision = 0;
  let mediaRevision = 0;
  let pending = false;
  let songWaiting = false;
  let failure = '';
  let attempting = '';
  let waitTimer: ReturnType<typeof setTimeout> | undefined;
  let feedbackTimer: ReturnType<typeof setTimeout> | undefined;
  let closeOnReady = false;

  function announce(message: string, time = 0) {
    clearTimeout(feedbackTimer);
    feedback.textContent = message;
    feedback.hidden = !message;
    if (time) feedbackTimer = setTimeout(() => { feedback.hidden = true; feedback.textContent = ''; }, time);
  }
  function paint() {
    const ready = !video.hidden || !picture.hidden;
    const waiting = pending || (!!loadedUrl && !ready);
    settings.update({ ready, waiting, name: entry?.name ?? '', failure, fitMode });
    onStatus({ ready, waiting });
  }
  function drawAmbient(source: CanvasImageSource) {
    if (!ambientCtx) return;
    try {
      ambientCtx.drawImage(source, 0, 0, ambient.width, ambient.height);
      drawMatte();
    } catch { /* ignore cross-origin or unready frames */ }
  }

  function drawMatte() {
    if (!matte.hidden) matteCtx?.drawImage(ambient, -10, -10, matte.width + 20, matte.height + 20);
  }

  function size() {
    const hostWidth = host.clientWidth, hostHeight = host.clientHeight;
    const width = compositionWidth(hostWidth, hostHeight);
    if (width !== null) scene.style.setProperty('--inkflow-video-width', width + 'px');
    const wasHidden = matte.hidden;
    matte.hidden = width === null || !scene.classList.contains('has-song-video-background') ||
      (hostWidth - width <= 2 && hostHeight - (width * 9 / 16) <= 2);
    if (wasHidden && !matte.hidden) drawMatte();
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(size) : undefined;
  observer?.observe(host);
  function visible(next: boolean) {
    video.hidden = !next || entry?.kind === 'image';
    picture.hidden = !next || entry?.kind !== 'image';
    ambient.hidden = !next || fitMode === 'cover';
    scene.classList.toggle('has-song-video-background', next);
    if (next) size();
    else matte.hidden = true;
  }

  function stop() {
    ++mediaRevision;
    closeOnReady = false;
    clearTimeout(waitTimer);
    loadedUrl = attempting = '';
    visible(false);
    video.pause();
    video.removeAttribute('src');
    video.load();
    picture.width = picture.height = 0;
    delete picture.dataset.naturalWidth;
    delete picture.dataset.naturalHeight;
    ambientCtx?.clearRect(0, 0, ambient.width, ambient.height);
    matteCtx?.clearRect(0, 0, matte.width, matte.height);
    lastAmbientDraw = 0;
  }
  function failed() {
    if (!loadedUrl || signal.aborted) return;
    stop();
    failure = incompatible();
    paint();
    announce(failure);
  }

  function sync(force = false) {
    if (!loadedUrl || signal.aborted || entry?.kind === 'image' || video.currentSrc !== loadedUrl || video.readyState < 1) return;
    const soundtrack = player.audio;
    const state = backgroundVideoClock(soundtrack.currentTime, video.duration,
      !soundtrack.paused && !soundtrack.ended && !soundtrack.seeking && !songWaiting && soundtrack.readyState >= 2);
    if (!state) return;
    const drift = Math.abs(video.currentTime - state.time);
    if ((force && drift > .015) || (!video.seeking && drift > (state.running ? .25 : .025))) {
      try { video.currentTime = state.time; } catch { failed(); return; }
    }
    if (!state.running) { video.pause(); return; }
    if (soundtrack.playbackRate > 0 && video.playbackRate !== soundtrack.playbackRate) {
      try { video.playbackRate = soundtrack.playbackRate; } catch { /* Unsupported rates use time-based correction. */ }
    }
    if (video.paused && !video.seeking && !attempting) {
      const target = loadedUrl, token = mediaRevision;
      attempting = target;
      void video.play().catch(error => {
        if (mediaRevision === token && !signal.aborted && error?.name !== 'AbortError') failed();
      }).finally(() => { if (mediaRevision === token) attempting = ''; });
    }
  }

  function load(found: SongVideoBackground | null, chosen = false) {
    stop();
    announce('');
    closeOnReady = chosen;
    entry = found;
    failure = '';
    if (found) {
      if (found.missing) failure = copy('找不到背景原文件，请重新选择。', '元のファイルが見つかりません。選び直してください。', 'The original background file is unavailable. Choose it again.');
      else if (validSongVideoUrl(found.url)) {
        loadedUrl = found.url;
        const token = mediaRevision;
        waitTimer = setTimeout(() => { if (token === mediaRevision) failed(); }, 10000);
        if (found.kind !== 'image') {
          video.src = loadedUrl;
          video.load();
        } else {
          const image = new Image();
          image.src = loadedUrl;
          void image.decode().then(() => {
            if (signal.aborted || token !== mediaRevision) return;
            const w = image.naturalWidth, h = image.naturalHeight;
            if (!w || !h || w * h > 40_000_000) { failed(); return; }
            picture.dataset.naturalWidth = String(w);
            picture.dataset.naturalHeight = String(h);
            const scale = Math.min(1, 1920 / Math.max(w,h));
            picture.width = Math.max(1, Math.round(w * scale));
            picture.height = Math.max(1, Math.round(h * scale));
            const context = picture.getContext('2d');
            if (!context) { failed(); return; }
            context.drawImage(image, 0, 0, picture.width, picture.height);
            drawAmbient(image);
            clearTimeout(waitTimer);
            visible(true);
            if (closeOnReady) {
              closeOnReady = false;
              settings.close();
              announce(copy('已设为图片背景。','背景画像を設定しました。','Image background set.'), 7000);
            }
            paint();
          }).catch(() => { if (!signal.aborted && token === mediaRevision) failed(); });
        }
      } else failure = incompatible();
    }
    paint();
    if (failure) announce(failure);
  }

  function updateSong() {
    const current = player.current?.kind === 'audio' ? player.current.id : '';
    if (current === song) return;
    song = current;
    pending = !!current;
    songWaiting = false;
    settings.action.hidden = !current;
    if (!current) settings.close();
    const ticket = ++revision;
    load(null);
    if (!current) return;
    void api!.get(current).then(found => {
      if (signal.aborted || ticket !== revision) return;
      pending = false;
      load(found);
    }).catch(() => {
      if (signal.aborted || ticket !== revision) return;
      pending = false;
      failure = copy('未能读取这首歌的背景。', '背景を読み込めませんでした。', 'Could not read this song’s background.');
      paint();
    });
  }

  async function change(mode: 'pick' | 'clear' | 'pack', imageId?: string) {
    if (!song || pending || signal.aborted) return;
    const id = song, ticket = ++revision;
    pending = true;
    const note = failure;
    failure = '';
    paint();
    try {
      const selected = mode === 'pick' ? await api!.pick(id)
        : mode === 'pack' ? await window.filmPack?.apply(id, imageId!)
        : await api!.clear(id).then(() => null);
      if (signal.aborted || ticket !== revision) return;
      pending = false;
      if (mode === 'clear') {
        load(null);
        announce(copy('已移除素材，恢复《盗作》默认画面。','素材を外し、「盗作」の既定画面に戻しました。','Media removed. Restored the Tousaku backdrop.'), 4500);
      } else if (selected) load(selected, true);
      else { failure = note; paint(); }
    } catch {
      if (signal.aborted || ticket !== revision) return;
      pending = false;
      failure = copy('操作没有完成，请重试。', '操作できませんでした。もう一度お試しください。', 'Could not finish. Try again.');
      paint();
      announce(failure);
    }
  }


  player.addEventListener('play-session', updateSong, { signal });
  player.addEventListener('change', updateSong, { signal });
  for (const event of ['play','playing','canplay','seeked','ratechange','timeupdate','pause','ended','seeking','waiting']) {
    player.audio.addEventListener(event, () => {
      if (['playing','canplay','seeked'].includes(event)) songWaiting = false;
      else if (event === 'waiting') songWaiting = true;
      updateSong();
      sync(['seeked','seeking','pause'].includes(event));
    }, { signal });
  }

  video.addEventListener('loadedmetadata', () => sync(true), { signal });
  const showDecodedFrame = () => {
    if (!loadedUrl || entry?.kind === 'image' || video.currentSrc !== loadedUrl || video.readyState < 2 || video.seeking) return;
    if (!video.videoWidth || !video.videoHeight) { failed(); return; }
    clearTimeout(waitTimer);
    drawAmbient(video);
    lastAmbientDraw = performance.now();
    if (video.hidden) visible(true);
    if (closeOnReady) {
      closeOnReady = false;
      settings.close();
      announce(player.audio.paused
        ? copy('已设为视频背景。播放歌曲后，视频会同步播放。','背景動画を設定しました。曲を再生すると動画も同期します。','Video background set. It will move when the song plays.')
        : copy('已设为视频背景。','背景動画を設定しました。','Video background set.'), 7000);
    }
    paint();
    sync();
  };
  video.addEventListener('loadeddata', showDecodedFrame, { signal });
  video.addEventListener('canplay', showDecodedFrame, { signal });
  video.addEventListener('seeked', showDecodedFrame, { signal });
  video.addEventListener('error', () => { if (video.currentSrc === loadedUrl) failed(); }, { signal });
  updateSong();

  return { action: settings.action, feedback, choose: () => void change('pick'), tick: () => {
    updateSong();
    sync();
    if (video.hidden) showDecodedFrame();
    else if ((fitMode === 'ambient' || !matte.hidden) && video.readyState >= 2) {
      const now = performance.now();
      if (now - lastAmbientDraw >= 220) {
        lastAmbientDraw = now;
        drawAmbient(video);
      }
    }
  }, dispose() {
    lifetime.abort();
    clearTimeout(feedbackTimer);
    observer?.disconnect();
    ambient.remove();
    matte.remove();
    settings.dispose();
    stop();
    video.remove();
    picture.remove();
  } };
}
