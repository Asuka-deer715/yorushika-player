import { visualCopy as copy } from './inkflow-visual-settings.js';

type Entry = {
  label: string;
  trigger?: HTMLButtonElement;
  state?: 'aria-expanded' | 'aria-pressed';
  theme?: string;
};

/** One click advances to the next presentation allowed on the current theme. */
export function mountListeningMode(page: HTMLElement, actions?: HTMLElement): (() => void) | undefined {
  const heading = page.querySelector<HTMLElement>('.section-heading');
  if (!heading) return;
  const candidates = [
    ['.story-cue', copy('故事', '物語', 'Story'), 'aria-expanded', undefined],
    ['.train-scene-toggle', copy('窗边', '窓辺', 'Window'), 'aria-pressed', undefined],
    ['.film-scene-toggle', copy('胶片', 'フィルム', 'Film'), 'aria-pressed', undefined],
    ['.inkflow-scene-toggle', copy('原稿墨流', '原稿墨流', 'Inkflow'), 'aria-pressed', undefined],
    ['.toubou-display-toggle', copy('《盗作》', '盗作', 'Tousaku'), 'aria-pressed', 'toubou'],
    ['.tsuki-scene-toggle', copy('月步', '月歩', 'Moonwalk'), 'aria-pressed', undefined],
    ['.fire451-scene-toggle', '451', 'aria-pressed', undefined],
  ] as const;
  const entries: Entry[] = [{ label: copy('默认', '既定', 'Default') }];
  for (const [selector, label, state, theme] of candidates) {
    const trigger = page.querySelector<HTMLButtonElement>(selector);
    if (!trigger) continue;
    trigger.hidden = true;
    trigger.tabIndex = -1;
    entries.push({ label, trigger, state, theme });
  }
  if (entries.length === 1) return;

  const themeRoot = document.documentElement;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'quiet listening-mode-cycle';
  const available = (item: Entry) => (!item.theme || themeRoot.dataset.theme === item.theme)
    && (!item.trigger || (item.trigger.isConnected && !item.trigger.disabled));
  const isOpen = (item: Entry) => item.state !== undefined && item.trigger?.getAttribute(item.state) === 'true';
  function currentAndNext() {
    const order = entries.filter(available);
    const current = [...order].reverse().find(isOpen) ?? order[0];
    return { current, next: order[(order.indexOf(current) + 1) % order.length] };
  }
  function sync() {
    const { current, next } = currentAndNext();
    button.hidden = next === current;
    button.textContent = current.label;
    const label = copy('播放展示：', '再生表示：', 'Playback display: ') + current.label
      + copy('。点击切换到', '。次は ', '. Switch to ') + next.label;
    button.setAttribute('aria-label', label);
    button.title = label;
  }
  button.onclick = () => {
    const { current, next } = currentAndNext();
    if (current === next) return;
    for (const item of entries) if (item !== next && isOpen(item)) item.trigger?.click();
    if (next.trigger && !isOpen(next)) next.trigger.click();
    sync();
  };
  (actions ?? heading).append(button);
  sync();
  const observer = new MutationObserver(sync);
  for (const { trigger, state } of entries) if (trigger && state) observer.observe(trigger, { attributes: true, attributeFilter: [state, 'disabled'] });
  observer.observe(themeRoot, { attributes: true, attributeFilter: ['data-theme'] });
  page.querySelector('.story-reading-header')?.remove();
  return () => { observer.disconnect(); button.remove(); };
}
