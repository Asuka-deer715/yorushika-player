import type { LyricLine } from '../../shared/collection.js';
import { t } from '../localization/i18n.js';
import { hasPlaybackFurigana } from './playback-furigana.js';

type KanaRange = {start: number; end: number; text: string};
declare global {
  interface Window {
    localKana?: {
      ready(): Promise<boolean>;
      install(): Promise<boolean>;
      annotate(lines: string[]): Promise<KanaRange[][] | null>;
    };
  }
}

const key = 'lyrics-local-kana';
const failure = '本机注音暂不可用，原歌词未改动。点此重试。';

/** Add ruby only to the display. Reparent calibrated glyph spans instead of replacing their timing references. */
export function putKana(el: HTMLElement, raw: string, ranges: KanaRange[]) {
  if (!ranges.length || el.textContent !== raw) return;
  const nodes = Array.from(el.children);
  let pos = 0, index = 0;
  const part = (end: number) => {
    if (!nodes.length) {
      const value = raw.slice(pos, end);
      pos = end;
      return value ? [document.createTextNode(value)] : [];
    }
    const result = [];
    while (index < nodes.length && pos < end) {
      const node = nodes[index++];
      pos += node.textContent?.length ?? 0;
      result.push(node);
    }
    return result;
  };
  const fragment = document.createDocumentFragment();
  for (const range of ranges) {
    fragment.append(...part(range.start));
    const ruby = document.createElement('ruby'), rt = document.createElement('rt');
    ruby.className = 'playback-furigana';
    ruby.style.rubyPosition = 'over';
    rt.style.fontSize = '.55em';
    rt.style.userSelect = 'none';
    rt.setAttribute('aria-hidden', 'true');
    rt.textContent = range.text;
    ruby.append(...part(range.end), rt);
    fragment.append(ruby);
  }
  fragment.append(...part(raw.length));
  el.replaceChildren(fragment);
}

export class LocalKana {
  private track?: LyricLine[];
  private texts: string[] = [];
  private ranges = new Map<string, KanaRange[]>();
  private revision = 0;
  private status: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private button?: HTMLButtonElement;

  bind(lines: LyricLine[]) {
    if (this.track === lines) return;
    this.track = lines;
    this.revision++;
    this.status = 'idle';
    this.ranges.clear();
    this.texts = [];
    if (!window.localKana) return;
    const words = new Set<string>();
    let size = 0;
    for (const line of lines) {
      const text = line.text;
      // A marked line is authoritative, including when its singer uses an unusual reading.
      if (!text || text.length > 512 || hasPlaybackFurigana(text) || words.has(text)) continue;
      if (size + text.length > 65536 || words.size >= 1000) break;
      words.add(text);
      size += text.length;
    }
    const texts = [...words];
    if (texts.some(line => /[ぁ-ゖァ-ヺ]/u.test(line)) && texts.some(line => /\p{Script=Han}/u.test(line))) {
      this.texts = texts;
    }
  }

  decorate(el: HTMLElement, text: string) {
    const ranges = this.ranges.get(text);
    if (ranges) putKana(el, text, ranges);
  }

  mount(tools: HTMLElement, refresh: () => void) {
    const api = window.localKana;
    if (!api || !this.texts.length) return;
    const button = this.button = document.createElement('button');
    const update = () => {
      const enabled = localStorage.getItem(key) === 'true' && this.status !== 'failed';
      button.textContent = this.status === 'loading' ? '…' : this.status === 'failed' ? t('重试') : t('注');
      button.disabled = this.status === 'loading';
      button.setAttribute('aria-pressed', String(enabled));
      button.title = this.status === 'failed' ? t(failure) : this.status === 'loading' ? t('正在准备本机注音…')
        : enabled ? t('关闭本机注音') : t('本机注音：在汉字上方显示平假名');
      button.setAttribute('aria-label', button.title);
    };
    const load = async (manual: boolean) => {
      const revision = ++this.revision;
      this.status = 'loading';
      update();
      try {
        // A normal song change only does a local lookup. Never install or repair over the network silently.
        if (manual && !await api.ready()) {
          if (revision !== this.revision || !this.button?.isConnected) return;
          if (!window.confirm(t('首次启用需下载约 5.9 MB 日文词典。歌词只在本机处理，多音词可能留空。现在下载？'))) {
            this.status = 'idle';
            localStorage.removeItem(key);
            return;
          }
          if (!await api.install()) throw Error('install');
        }
        if (revision !== this.revision) return;
        const rows = await api.annotate(this.texts);
        if (revision !== this.revision) return;
        if (!rows || rows.length !== this.texts.length) throw Error('read');
        localStorage.setItem(key, 'true');
        this.ranges = new Map(this.texts.map((line, i) => [line, rows[i]]));
        this.status = 'ready';
      } catch {
        if (revision !== this.revision) return;
        this.status = 'failed';
        this.ranges.clear();
        localStorage.removeItem(key);
      } finally {
        if (revision === this.revision && this.button?.isConnected) refresh();
      }
    };
    button.type = 'button';
    button.onclick = () => {
      if (this.status === 'ready') {
        this.revision++;
        this.ranges.clear();
        this.status = 'idle';
        localStorage.removeItem(key);
        refresh();
      } else void load(true);
    };
    tools.append(button);
    update();
    if (this.status === 'idle' && localStorage.getItem(key) === 'true') void load(false);
  }
}
