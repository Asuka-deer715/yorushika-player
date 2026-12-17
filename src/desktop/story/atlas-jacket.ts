import type { Release } from '../catalog/catalog-data.js';
import { formatText, t } from '../localization/i18n.js';
import { displayCatalogTitle } from '../../shared/song-aliases.js';

export function enlargeArt(label: string, art: HTMLElement) {
  const viewer = document.createElement('dialog');
  viewer.className = 'atlas-enlarged';
  viewer.setAttribute('aria-label', label);
  const back = document.createElement('button');
  back.type = 'button';
  back.setAttribute('aria-label', t('关闭'));
  back.append(art);
  viewer.append(back);
  viewer.onclick = () => viewer.close();
  viewer.onkeydown = event => event.stopPropagation();
  viewer.onclose = () => viewer.remove();
  document.body.append(viewer);
  viewer.showModal();
}

// Keep the complete title accessible, with the edition set as a smaller second line.
export function typesetTitle(element: HTMLElement, title: string) {
  element.lang = 'ja';
  const parts = /^(.+?) (\(.+\))$/.exec(title);
  const name = parts?.[1] ?? title;
  element.classList.toggle('is-long', name.length >= 12);
  element.textContent = name;
  if (parts) {
    const edition = document.createElement('span');
    edition.className = 'atlas-version';
    edition.textContent = parts[2];
    element.append(' ', edition);
  }
}

// The catalogue owns the artwork. A late load can only update its original
// binding, never the next page, even when the titles on both records match.
export function albumCaption(album: Release, title: HTMLElement, release: HTMLButtonElement) {
  const group = document.createElement('div');
  group.className = 'atlas-credit';
  group.dataset.release = album.id;
  const jacket = document.createElement('button');
  jacket.type = 'button';
  jacket.className = 'atlas-jacket';
  jacket.hidden = true;
  const artwork = ['collab-n-unravel', 'collab-n-star-night-snow', 'collab-n-natsu-no-kyokai', 'collab-n-gunjou'].includes(album.id);
  jacket.title = formatText(artwork ? '放大《{1}》作品图' : '放大《{1}》封面', displayCatalogTitle(album.name));
  jacket.setAttribute('aria-label', jacket.title);
  jacket.setAttribute('aria-haspopup', 'dialog');
  const lines = document.createElement('div');
  lines.className = 'atlas-track-info';
  lines.append(title, release);
  group.append(jacket, lines);
  // Turning a page must not query music services. If uncached, keep the local illustration.
  void window.catalogCoverCache.get(album.id).then(url => {
    if (!url || !/^data:image\/(png|jpeg|webp);base64,/i.test(url) || !group.isConnected) return;
    const cover = new Image();
    cover.alt = '';
    cover.draggable = false;
    cover.onload = () => {
      if (!group.isConnected) return;
      jacket.append(cover);
      jacket.hidden = false;
      jacket.onclick = () => enlargeArt(jacket.title, cover.cloneNode() as HTMLImageElement);
    };
    cover.src = url;
  }).catch(() => { /* The title remains a working link if no jacket is available. */ });
  return group;
}
