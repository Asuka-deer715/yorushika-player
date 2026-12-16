const permitted = /^local-media:\/\/song-video-background\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export function validSongVideoUrl(url: unknown): url is string {
  return typeof url === 'string' && permitted.test(url);
}

/** Drive the background from song time, wrapping short clips without touching the audio. */
export function backgroundVideoClock(time: number, duration: number, playing: boolean) {
  if (!Number.isFinite(time) || !Number.isFinite(duration) || duration <= 0) return null;
  const last = Math.max(0, duration - Math.min(.04, duration / 2));
  const withinClip = Math.max(0, time) % duration;
  return { time: Math.min(withinClip, last), running: playing && withinClip < last };
}

export function compositionWidth(width: number, height: number): number | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  return Math.min(width, height * 16 / 9);
}
