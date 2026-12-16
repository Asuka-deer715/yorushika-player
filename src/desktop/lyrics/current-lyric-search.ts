import type { Lyrics } from '../../shared/collection.js';
import { formatText, t } from '../localization/i18n.js';
import { playbackLyricSearchText } from './playback-furigana.js';

const fold = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/gu, '');

/** 只查当前视图的三条本地轨道；单句偏移已处理，跳转时只叠加全局偏移。 */
export function indexCurrentLyrics(lyrics: Lyrics) {
  const entries = (['original', 'translation', 'romaji'] as const).flatMap(track =>
    lyrics.tracks[track].map(line => {
      const {base, readings} = track === 'original'
        ? playbackLyricSearchText(line.text) : {base: line.text, readings: ''};
      const stamp = line.time;
      const seconds = stamp === null ? null : stamp + lyrics.offset / 1000;
      const time = seconds !== null && Number.isFinite(seconds) ? Math.max(0, seconds) : null;
      return {stamp, time, text: base, readings, key: fold(base), kana: fold(readings)};
    })
  ).filter(row => row.key).sort((a, b) => (a.stamp ?? Infinity) - (b.stamp ?? Infinity));
  return (query: string) => {
    const key = fold(query);
    const matches: {time: number | null; text: string}[] = [];
    const seen = new Set<number>();
    if (key) for (const row of entries) {
      const base = row.key.includes(key);
      if (!base && !row.kana.includes(key)) continue;
      if (row.time !== null && row.stamp !== null) {
        if (seen.has(row.stamp)) continue;
        seen.add(row.stamp);
      }
      matches.push({time: row.time, text: base ? row.text : row.text + '　' + row.readings});
    }
    return matches;
  };
}

function timestamp(sec: number) {
  return Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
}

export function openCurrentLyricSearch(source: HTMLElement, lyrics: Lyrics, seek: (time: number) => void) {
  if (document.querySelector('.current-lyric-search')) return;
  if (!document.querySelector('link[data-lyric-search]')) {
    const css = document.createElement('link');
    css.dataset.lyricSearch = '';
    css.rel = 'stylesheet';
    css.href = 'lyrics/current-lyric-search.css';
    document.head.append(css);
  }
  const find = indexCurrentLyrics(lyrics);
  const dialog = document.createElement('dialog');
  dialog.className = 'edit-dialog current-lyric-search';
  dialog.setAttribute('aria-label', t('歌词搜索'));
  const title = document.createElement('h2');
  title.textContent = t('搜索本曲歌词');
  const input = document.createElement('input');
  input.type = 'search'; input.autocomplete = 'off'; input.spellcheck = false;
  input.maxLength = 160;
  input.placeholder = t('输入原文、译文或罗马音');
  input.setAttribute('aria-label', title.textContent);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', t('关闭搜索'));
  close.onclick = () => dialog.close();
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const list = document.createElement('ul');
  list.id = 'current-lyric-results';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', t('歌词搜索'));
  input.setAttribute('aria-controls', list.id);
  let hits = find(''), active = -1;
  function select(index: number) {
    list.children[active]?.setAttribute('aria-selected', 'false');
    active = index;
    const item = list.children[active];
    if (!item) { input.removeAttribute('aria-activedescendant'); return; }
    item.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', item.id);
    item.scrollIntoView({block: 'nearest'});
  }
  function jump(index: number) {
    const sec = hits[index]?.time;
    if (sec == null || !dialog.open) return;
    dialog.close();
    if (source.isConnected) seek(sec);
  }
  function render() {
    hits = find(input.value);
    list.replaceChildren();
    list.hidden = !hits.length;
    input.setAttribute('aria-expanded', String(!!hits.length));
    status.textContent = !fold(input.value) ? t('↑ ↓ 选句，回车跳转，Esc 关闭。')
      : hits.length ? formatText('共 {1} 句', hits.length) : t('本曲中没有匹配的歌词。');
    const fragment = document.createDocumentFragment();
    hits.forEach((hit, i) => {
      const item = document.createElement('li');
      item.id = list.id + '-' + i;
      item.setAttribute('role', 'option');
      const stamp = document.createElement('small');
      stamp.textContent = hit.time === null ? t('无时间') : timestamp(hit.time);
      item.append(stamp, document.createTextNode(hit.text));
      if (hit.time === null) item.setAttribute('aria-disabled', 'true');
      else item.onclick = () => jump(i);
      fragment.append(item);
    });
    list.append(fragment);
    select(hits.findIndex(hit => hit.time !== null));
  }
  input.oninput = render;
  dialog.onkeydown = event => {
    event.stopPropagation();
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') { event.preventDefault(); dialog.close(); return; }
    if (event.target !== input || active < 0) return;
    if (event.key === 'Enter') { event.preventDefault(); jump(active); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      let i = active;
      do { i = (i + delta + hits.length) % hits.length; } while (hits[i].time === null);
      select(i);
    }
  };
  const reset = () => dialog.close();
  window.addEventListener('playback-lyrics-ready', reset);
  dialog.onclose = () => {
    window.removeEventListener('playback-lyrics-ready', reset);
    dialog.remove();
  };
  dialog.append(title, input, close, status, list);
  document.body.append(dialog);
  render(); dialog.showModal(); input.focus();
}
