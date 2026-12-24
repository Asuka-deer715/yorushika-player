import type { Lyrics } from '../../shared/collection.js';
import type { Player } from './player.js';
import { mountInkflowVideoBackground } from './inkflow-video-background.js';
import { visualCopy as copy } from './inkflow-visual-settings.js';
import { mountRoomAfterglow } from './room-afterglow.js';
import { toubouPresentationFor } from './toubou-presentation.js';

let restoreForWindow = false;
let themeWatch: MutationObserver | undefined;
let mountedThemeChanged: (() => void) | undefined;
const toubouThemeSelected = () => document.documentElement.dataset.theme === 'toubou';

function watchTheme() {
  if (themeWatch) return;
  themeWatch = new MutationObserver(changes => {
    // An intermediate palette switch also invalidates the old session choice,
    // even if the window switches back before this observer callback.
    if (toubouThemeSelected() && changes.every(change => change.oldValue === 'toubou')) return;
    restoreForWindow = false;
    mountedThemeChanged?.();
  });
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'], attributeOldValue: true });
}

/** Standalone listening display. Owns no audio, queue, app palette, or media bindings. */
export function mountToubouDisplay(host: HTMLElement, player: Player, getLyrics: (id: string) => Lyrics | undefined): () => void {
  watchTheme();
  if (!toubouThemeSelected() || player.current?.kind !== 'audio') return () => {};
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'quiet toubou-display-toggle';
  trigger.textContent = copy('《盗作》', '盗作', 'Tousaku');
  trigger.setAttribute('aria-pressed', 'false');
  host.append(trigger);

  let closeStage: (() => void) | undefined;
  function close() {
    closeStage?.();
    closeStage = undefined;
    trigger.setAttribute('aria-pressed', 'false');
  }

  function open() {
    const item = player.current;
    if (!toubouThemeSelected() || closeStage || item?.kind !== 'audio') return;
    if (!document.querySelector('link[data-toubou-display]')) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'playback/toubou-display.css';
      css.dataset.toubouDisplay = '';
      document.head.append(css);
    }
    const life = new AbortController();
    const { signal } = life;
    const stage = document.createElement('section');
    stage.className = 'toubou-display';
    stage.setAttribute('aria-label', copy('《盗作》展示', '「盗作」の表示', 'Tousaku display'));
    host.append(stage);

    const lettering = mountRoomAfterglow(stage, toubouPresentationFor(item), getLyrics(item.id));
    let activeTrack: Player['current'] = item;
    let activeName = item.name;


    const top = document.createElement('div');
    top.className = 'inkflow-scene-top';
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'quiet inkflow-scene-close';
    dismiss.textContent = copy('返回播放页', '再生画面に戻る', 'Back to Now Playing');
    dismiss.onclick = () => {
      restoreForWindow = false;
      close();
      host.parentElement?.querySelector<HTMLButtonElement>('.listening-mode-cycle')?.focus();
    };
    const record = document.createElement('button');
    record.type = 'button';
    record.className = 'quiet';
    record.textContent = copy('录制', '録画', 'Record');
    record.dataset.toubouRecord = '';
    record.hidden = true;
    record.onclick = () => window.dispatchEvent(new CustomEvent('scene-recorder:start'));
    const background = mountInkflowVideoBackground(stage, host, player, lettering.settings, ({ ready }) => {
      record.hidden = !ready || !window.sceneRecorder;
    }, true);
    // The existing Picture popover is the only media chooser in this scene.
    if (background) top.append(background.action, record);
    top.append(dismiss);
    stage.append(lettering.layer, top);
    if (background) stage.append(background.feedback);

    const updateSource = (detail?: { id?: string; lyrics?: Lyrics }) => {
      const current = player.current;
      if (detail?.id && detail.id !== current?.id) return;
      activeTrack = current;
      activeName = current?.name ?? '';
      lettering.setLyrics(toubouPresentationFor(current), current ? detail?.lyrics ?? getLyrics(current.id) : undefined);
    };
    const syncLettering = () => {
      if (activeTrack !== player.current || activeName !== (player.current?.name ?? '')) updateSource();
      lettering.tick(player.media.currentTime || 0);
    };
    const syncSource = (event: Event) => {
      updateSource((event as CustomEvent<{ id?: string; lyrics?: Lyrics }>).detail);
      syncLettering();
    };
    player.addEventListener('play-session', syncLettering, { signal });
    window.addEventListener('playback-lyrics-ready', syncSource, { signal });
    window.addEventListener('lyric-calibration-changed', syncSource, { signal });
    // Seeking while paused must reposition the lyrics even when the window throttles animation frames.
    for (const event of ['seeking', 'seeked', 'pause']) player.audio.addEventListener(event, syncLettering, { signal });
    let frame = 0;
    const draw = () => {
      if (!stage.isConnected) return;
      background?.tick();
      syncLettering();
      frame = requestAnimationFrame(draw);
    };
    draw();
    closeStage = () => {
      cancelAnimationFrame(frame);
      life.abort();
      background?.dispose();
      lettering.dispose();
      stage.remove();
    };
    trigger.setAttribute('aria-pressed', 'true');
  }

  const onThemeChanged = () => {
    trigger.disabled = !toubouThemeSelected();
    close();
  };
  mountedThemeChanged = onThemeChanged;
  trigger.onclick = () => {
    if (!toubouThemeSelected()) { restoreForWindow = false; close(); return; }
    restoreForWindow = !closeStage;
    if (restoreForWindow) open();
    else close();
  };
  if (restoreForWindow) open();
  return () => {
    if (mountedThemeChanged === onThemeChanged) mountedThemeChanged = undefined;
    close();
    trigger.remove();
  };
}
