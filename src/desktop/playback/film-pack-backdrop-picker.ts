import type { FilmPackImage } from '../../shared/film-pack.js';
import { visualCopy } from './inkflow-visual-settings.js';

export function mountFilmPackBackdropPicker(host: HTMLElement, apply: (id: string) => void) {
  const api = window.filmPack;
  if (!api) return () => {};
  const card = document.createElement('details');
  card.className = 'inkflow-visual-section film-pack-backdrops';
  const title = document.createElement('summary');
  title.textContent = visualCopy('附赠图集', '同梱の写真集', 'Bonus photo pack');
  const note = document.createElement('div');
  note.className = 'inkflow-visual-hint';
  note.setAttribute('role', 'status');
  const grid = document.createElement('div');
  grid.className = 'film-pack-backdrops-grid';
  const install = document.createElement('button');
  install.type = 'button';
  install.className = 'quiet';
  install.textContent = visualCopy('安装图包', '写真パックを追加', 'Install photo pack');
  const show = (images: FilmPackImage[]) => {
    if (!card.isConnected || !card.open) return;
    grid.replaceChildren(...images.map(entry => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'quiet film-pack-backdrop';
      item.title = entry.title;
      item.setAttribute('aria-label', entry.title);
      const image = document.createElement('img');
      image.loading = 'lazy';
      image.decoding = 'async';
      image.alt = '';
      image.src = entry.url;
      item.append(image);
      item.onclick = () => apply(entry.id);
      return item;
    }));
    note.textContent = images.length
      ? visualCopy('选择一张，仅设为当前歌曲的背景。', 'この曲に使う画像を選択。', 'Choose a backdrop for this song.')
      : visualCopy('下载图包后，在这里安装。', 'ダウンロードした写真パックを追加。', 'Install a downloaded photo pack.');
  };
  const fail = () => {
    if (card.isConnected) note.textContent = visualCopy('无法读取图包。', '写真パックを読み込めません。', 'Could not read the photo pack.');
  };
  install.onclick = async () => {
    install.disabled = true;
    try { const images = await api.install(); if (images) show(images); }
    catch { fail(); }
    finally { install.disabled = false; }
  };
  card.ontoggle = () => {
    if (card.open) void api.list().then(show, fail);
    else grid.replaceChildren();
  };
  card.append(title, note, grid, install);
  host.append(card);
  return () => card.remove();
}