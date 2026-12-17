export interface SceneCropRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface NativeSourceSize {
  width: number;
  height: number;
}

export interface NativeRecordingSize extends NativeSourceSize {
  scaled: boolean;
}

export const NATIVE_SCENE_MAX_SIDE = 4096;
export const NATIVE_SCENE_MAX_PIXELS = 4096 * 2304;
const STOP_STRIP = 44;

function validSize(size: NativeSourceSize): boolean {
  return Number.isSafeInteger(size.width) && size.width > 0 &&
    Number.isSafeInteger(size.height) && size.height > 0;
}

/** The dimensions come from the source media, never from the 16:9 preview. */
export function nativeRecordingSize(size: NativeSourceSize): NativeRecordingSize | null {
  if (!validSize(size) || size.width < 2 || size.height < 2) return null;
  const scale = Math.min(1, NATIVE_SCENE_MAX_SIDE / size.width, NATIVE_SCENE_MAX_SIDE / size.height,
    Math.sqrt(NATIVE_SCENE_MAX_PIXELS / (size.width * size.height)));
  if (scale === 1) return { width: size.width, height: size.height, scaled: false };
  const even = (value: number) => Math.max(2, Math.floor(value / 2) * 2);
  return { width: even(size.width * scale), height: even(size.height * scale), scaled: true };
}

/** Place the preview where the window can capture all of it. The stop strip is
 * part of the app UI only and never intersects the source rectangle. */
export function nativeRecordingFrame(host: SceneCropRect, viewport: NativeSourceSize, source: NativeSourceSize) {
  if (!validSize(source) || !validSize(viewport)) return null;
  const left = Math.ceil(Math.max(0, host.left));
  const top = Math.ceil(Math.max(0, host.top));
  const right = Math.floor(Math.min(viewport.width, host.left + host.width));
  const bottom = Math.floor(Math.min(viewport.height, host.top + host.height));
  const roomWidth = right - left, roomHeight = bottom - top - STOP_STRIP;
  if (roomWidth < 90 || roomHeight < 70) return null;
  const factor = Math.min(roomWidth / source.width, roomHeight / source.height);
  const width = source.width * factor, height = source.height * factor;
  if (width < 8 || height < 8) return null;
  return {
    crop: { left: left + (roomWidth - width) / 2, top: top + (roomHeight - height) / 2, width, height },
    stopX: left + roomWidth / 2,
    stopY: bottom - STOP_STRIP,
  };
}

type SourceNode = HTMLVideoElement | HTMLCanvasElement;
type NativeMedia = { element: SourceNode; size: NativeSourceSize };

export function findNativeRecordingStage(): HTMLElement | undefined {
  return Array.from(document.querySelectorAll<HTMLElement>('.listening > .toubou-display'))
    .find(stage => stage.offsetWidth > 0 && stage.offsetHeight > 0);
}

export function recordingSource(stage: HTMLElement): NativeMedia | null {
  if (!stage.classList.contains('has-song-video-background')) return null;
  const element = stage.querySelector<SourceNode>(':scope > .inkflow-song-video:not([hidden])');
  if (!element) return null;
  const size = element instanceof HTMLVideoElement
    ? { width: element.videoWidth, height: element.videoHeight }
    : { width: Number(element.dataset.naturalWidth || element.width), height: Number(element.dataset.naturalHeight || element.height) };
  return validSize(size) ? { element, size } : null;
}

const stageVars = ['--native-rec-left', '--native-rec-top', '--native-rec-width', '--native-rec-height'] as const;

export function beginNativeCapture(stage: HTMLElement, source: NativeMedia, requestStop: () => void) {
  const host = stage.parentElement;
  if (!host) return null;
  const getViewport = () => ({ width: window.innerWidth, height: window.innerHeight });
  const bounds = host.getBoundingClientRect();
  const viewport = getViewport();
  const frame = nativeRecordingFrame(bounds, viewport, source.size);
  const output = nativeRecordingSize(source.size);
  if (!frame || !output) return null;

  const originX = bounds.left + host.clientLeft;
  const originY = bounds.top + host.clientTop;
  const hadFit = stage.getAttribute('data-video-fit');
  // For the duration of recording, the actual source fills its own exact
  // aspect-ratio rectangle, even if the normal preview was set to cover.
  // The existing lyrics layer tracks this layout; the saved fit is untouched.
  stage.dataset.nativeRecording = '';
  stage.dataset.videoFit = 'ambient';
  const values = [frame.crop.left - originX, frame.crop.top - originY, frame.crop.width, frame.crop.height];
  for (let i = 0; i < stageVars.length; i++) stage.style.setProperty(stageVars[i], values[i] + 'px');

  const life = new AbortController();
  const signal = life.signal;
  const stillSource = () => stage.isConnected && source.element.isConnected && !source.element.hidden &&
      stage.classList.contains('has-song-video-background');
  const unchanged = () => {
    if (!stillSource()) return false;
    const latest = getViewport();
    if (latest.width !== viewport.width || latest.height !== viewport.height) return false;
    const now = host.getBoundingClientRect();
    return Math.abs(now.left - bounds.left) <= 1 && Math.abs(now.top - bounds.top) <= 1 &&
      Math.abs(now.width - bounds.width) <= 1 && Math.abs(now.height - bounds.height) <= 1;
  };
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    requestStop();
  }, { capture: true, signal });
  document.addEventListener('scroll', () => { if (!unchanged()) requestStop(); }, { capture: true, signal });
  window.addEventListener('resize', () => { if (!unchanged()) requestStop(); }, { signal });
  const observer = new MutationObserver(() => { if (!unchanged()) requestStop(); });
  observer.observe(host, { childList: true });
  observer.observe(stage, { attributes: true, attributeFilter: ['class'] });

  return {
    output,
    crop: frame.crop,
    valid: stillSource,
    unchanged,
    placeStop(button: HTMLElement) {
      button.classList.add('scene-recorder-status--native');
      button.style.setProperty('--native-rec-stop-x', (frame.stopX - originX) + 'px');
      button.style.setProperty('--native-rec-stop-y', (frame.stopY - originY) + 'px');
      host.append(button);
    },
    dispose() {
      life.abort();
      observer.disconnect();
      delete stage.dataset.nativeRecording;
      if (hadFit === null) stage.removeAttribute('data-video-fit');
      else stage.setAttribute('data-video-fit', hadFit);
      for (const variable of stageVars) stage.style.removeProperty(variable);
    },
  };
}
