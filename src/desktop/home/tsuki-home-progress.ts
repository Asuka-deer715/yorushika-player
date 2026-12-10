import type {MediaRecord} from '../../shared/library.js';
import {bookmarks, type Bookmark} from '../lyrics/bookmarks.js';

/** 首页依赖最小播放能力，不创建第二个播放器或另一套播放状态。 */
export interface HomePlayback extends EventTarget {
  readonly current: MediaRecord | null;
  readonly media: HTMLMediaElement;
  seek(fraction: number): void;
}
export function progressFraction(time: number, duration: number): number {
  return Number.isFinite(time) && Number.isFinite(duration) && duration > 0
    ? Math.max(0, Math.min(1, time / duration)) : 0;
}
/** 人物朝左，时间从右向左推进；两端预留半个人物宽度，脚底仍在原基准线上。 */
export function horizonX(fraction: number, width: number, girlWidth: number): number {
  return Math.max(0, width - girlWidth) * (1 - progressFraction(fraction, 1));
}
export function pointerFraction(x: number, width: number, girlWidth: number): number {
  if (width <= girlWidth) return 0;
  return 1 - progressFraction(x - girlWidth / 2, width - girlWidth);
}
export function bookmarkOnTrack(item: Bookmark, id?: string): boolean {
  return !!id && (item.id === id || item.audioId === id);
}

/** 只在可见且播放时刷新 transform；离开首页即注销订阅，拖动只在松手时真正 seek。 */
export function mountTsukiProgress(
  root: HTMLElement, rail: HTMLElement, girl: HTMLElement, nodes: HTMLElement,
  player: HomePlayback | undefined, select: (item: Bookmark) => void, bookmarksChanged?: () => void,
): {jump: (item: Bookmark) => void} {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, dragging: number | null = null, fraction = 0, trackId = '', duration = 0;
  let disposed = false, initialized = false, lastTime = 0, smoothUntil = 0;
  let railWidth = rail.getBoundingClientRect().width, silhouetteWidth = girl.getBoundingClientRect().width;
  const abort = new AbortController();
  const options = {signal: abort.signal};
  // 几何尺寸只在挂载/缩放时读取，播放的逐帧更新不反复测量布局。
  const width = () => railWidth;
  const girlWidth = () => silhouetteWidth;
  const available = () => !!player?.current && Number.isFinite(player.media.duration) && player.media.duration > 0;
  const paint = (value: number) => {
    fraction = progressFraction(value, 1);
    girl.style.transform = `translateX(${horizonX(fraction, width(), girlWidth())}px)`;
    rail.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));
    rail.setAttribute('aria-valuetext', available() ? `${Math.floor(fraction * player!.media.duration)} / ${Math.floor(player!.media.duration)} 秒` : '播放歌曲后可调节进度');
  };
  const glide = (value: number) => {
    smoothUntil = performance.now() + (motion.matches ? 0 : 750);
    girl.style.transition = motion.matches ? 'none' : 'transform 750ms cubic-bezier(.22,1,.36,1)';
    paint(value);
  };
  const jump = (item: Bookmark) => {
    // 其他歌曲不能借用上一首的时长来伪造进度；真实起播/元信息就绪后自动跟随。
    if (!available() || !bookmarkOnTrack(item, player?.current?.id) || item.time == null || !Number.isFinite(item.time) || item.time < 0) return;
    const value = progressFraction(item.time, player!.media.duration);
    glide(value); player!.seek(value);
  };
  const rebuildNodes = () => {
    nodes.replaceChildren();
    if (!available()) return;
    for (const item of bookmarks().filter(b => bookmarkOnTrack(b, player?.current?.id) && b.time != null && b.time >= 0 && b.time <= duration)) {
      const node = document.createElement('button'); node.type = 'button'; node.className = 'tsuki-horizon-node';
      const value = progressFraction(item.time!, duration);
      node.style.left = `${girlWidth() / 2 + horizonX(value, width(), girlWidth())}px`;
      node.title = `${Math.floor(item.time! / 60)}:${String(Math.floor(item.time! % 60)).padStart(2, '0')} · ${item.text}`;
      node.setAttribute('aria-label', `从此句起播：${node.title}`);
      node.addEventListener('pointerdown', event => event.stopPropagation());
      node.onclick = () => {select(item); jump(item);}; nodes.append(node);
    }
  };
  const dispose = () => {
    disposed = true; cancelAnimationFrame(frame); abort.abort(); resize.disconnect(); removal.disconnect();
    player?.removeEventListener('change', change);
  };
  const tick = (now: number) => {
    frame = 0;
    if (!root.isConnected) {dispose(); return;}
    if (!document.hidden && dragging == null && player && available() && now >= smoothUntil) {
      girl.style.transition = 'none'; paint(progressFraction(player.media.currentTime, player.media.duration));
    }
    if (player && !player.media.paused && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const change = () => {
    if (disposed) return;
    if (!root.isConnected) {dispose(); return;}
    const nextDuration = Number.isFinite(player?.media.duration) ? player!.media.duration : 0;
    const nextId = player?.current?.id ?? '';
    const trackChanged = trackId !== nextId;
    const changed = trackChanged || duration !== nextDuration;
    trackId = nextId; duration = nextDuration;
    rail.setAttribute('aria-disabled', String(!available()));
    if (changed) {
      smoothUntil = 0; dragging = null; rebuildNodes();
      if (trackChanged) {const item = bookmarks().find(b => bookmarkOnTrack(b, trackId)); if (item) select(item);}
    }
    if (dragging == null && player && performance.now() >= smoothUntil) {
      const time = player.media.currentTime;
      // 普通播放无缓动追尾；外部跳转与换歌才使用 750ms 的水平过渡。
      if (!initialized) {girl.style.transition = 'none'; paint(progressFraction(time, duration));}
      else if (changed || Math.abs(time - lastTime) > 1.5) glide(progressFraction(time, duration));
      else if (player.media.paused) paint(progressFraction(time, duration));
      lastTime = time;
    }
    initialized = true;
    if (!frame && player && !player.media.paused && !document.hidden) frame = requestAnimationFrame(tick);
  };
  const fromPointer = (event: PointerEvent) => paint(pointerFraction(event.clientX - rail.getBoundingClientRect().left, width(), girlWidth()));
  rail.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !available() || dragging != null) return;
    event.preventDefault(); dragging = event.pointerId; smoothUntil = 0;
    // 结束入场的位移动画，以当前指针作为唯一坐标来源，不改人物纵坐标。
    girl.getAnimations().forEach(a => a.cancel()); girl.style.transition = 'none';
    rail.setPointerCapture(event.pointerId); fromPointer(event);
  }, options);
  rail.addEventListener('pointermove', event => {if (dragging === event.pointerId) fromPointer(event);}, options);
  const finish = (event: PointerEvent) => {
    if (dragging !== event.pointerId) return;
    const commit = event.type === 'pointerup';
    if (commit) fromPointer(event);
    dragging = null;
    if (rail.hasPointerCapture(event.pointerId)) rail.releasePointerCapture(event.pointerId);
    if (commit && available()) {glide(fraction); player!.seek(fraction);} else {smoothUntil = 0; change();}
  };
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) rail.addEventListener(name, finish, options);
  rail.addEventListener('keydown', event => {
    if (!available()) return;
    const value = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : event.key === 'ArrowRight' ? fraction + 5 / duration : event.key === 'ArrowLeft' ? fraction - 5 / duration : null;
    if (value == null) return; event.preventDefault(); glide(value); player!.seek(fraction);
  }, options);
  // 窗口缩放直接重算像素坐标，不能从旧宽度缓动，否则短暂越界。
  const resize = new ResizeObserver(() => {
    railWidth = rail.getBoundingClientRect().width; silhouetteWidth = girl.getBoundingClientRect().width;
    girl.style.transition = 'none'; paint(fraction); rebuildNodes();
  }); resize.observe(rail);
  const removal = new MutationObserver(() => {if (!root.isConnected) dispose();});
  removal.observe(root.parentElement!, {childList: true});
  window.addEventListener('bookmarks-changed', () => {bookmarksChanged?.(); rebuildNodes();}, options);
  document.addEventListener('visibilitychange', change, options);
  motion.addEventListener('change', () => {girl.getAnimations().forEach(a => a.cancel()); smoothUntil = 0; change();}, options);
  player?.addEventListener('change', change); change();
  return {jump};
}
