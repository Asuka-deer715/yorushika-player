import type {GalleryPlay} from './gallery-playback.js';
import { parseGalleryPlaque, previewGalleryFavorite } from './gallery-favorite.js';
import { t } from '../localization/i18n.js';
import { galleryStore } from './gallery-store.js';
import { previewFanart } from './fanart-preview.js';
import { chooseGalleryImages } from './batch-image-picker.js';
import { mountFanartDisplay } from './fanart-display.js';

export function mountLocalGallery(host: HTMLElement, category: 'mine' | 'fanart', play?: GalleryPlay) {
  const add = document.createElement('button');
  add.className = 'museum-add-btn';
  add.textContent = `＋ ${t(category === 'fanart' ? '添加同人图' : '收入画作')}`;
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = 'image/png,image/jpeg,image/webp,image/gif';
  picker.multiple = true;
  picker.hidden = true;
  const status = document.createElement('p');
  status.className = 'museum-status';
  status.setAttribute('role', 'status');
  const grid = document.createElement('div');
  grid.className = category === 'fanart' ? 'gallery-grid fanart-grid' : 'gallery-grid museum-wall';

  if (category === 'fanart') {
    const bar = document.createElement('div');
    bar.className = 'museum-room-bar';
    bar.append(add, picker);
    host.append(bar);
  } else {
    const bar = document.createElement('div');
    bar.className = 'museum-room-bar';
    bar.append(add, picker);
    host.append(bar);
  }
  host.append(status, grid);

  const stopDisplay = category === 'fanart' ? mountFanartDisplay(add, grid) : () => {};
  let urls: string[] = [];
  const release = () => {
    urls.forEach(url => URL.revokeObjectURL(url));
    urls = [];
  };

  const render = async () => {
    const all = await galleryStore.list();
    if (!host.isConnected) return;
    const items = all.filter(item => (category === 'fanart' ? item.category === 'fanart' : item.category !== 'fanart'));
    release();
    grid.replaceChildren();
    status.textContent = items.length
      ? ''
      : t(category === 'fanart' ? '还没有同人图，添加图片开始收藏。' : '还没有收藏，打开画作后点击爱心或点上方「收入画作」即可收藏。');

    items.forEach((item, index) => {
      const card = document.createElement('article');
      card.className = category === 'fanart' ? 'gallery-card' : 'gallery-card museum-artwork';
      const view = document.createElement('button');
      view.type = 'button';
      view.className = category === 'fanart' ? 'gallery-image-button' : 'gallery-image-button museum-frame';
      view.setAttribute('aria-label', item.name);

      const image = document.createElement('img');
      const url = URL.createObjectURL(item.image);
      urls.push(url);
      image.src = url;
      image.alt = item.name;
      view.append(image);

      if (category === 'fanart') {
        image.onload = () => {
          const ratio = image.naturalWidth / image.naturalHeight;
          if (Number.isFinite(ratio) && ratio > 0) {
            card.style.setProperty('--fanart-ratio', String(ratio));
            card.style.setProperty('--fanart-basis', Math.max(90, Math.min(720, ratio * 200)) + 'px');
            grid.dispatchEvent(new Event('fanart-layout'));
          }
        };
      }

      view.onclick = () => {
        if (category === 'fanart') {
          previewFanart(item, url, render, message => {
            status.textContent = message;
          });
          return;
        }
        previewGalleryFavorite(
          url,
          item.name,
          item.id,
          message => {
            status.textContent = message;
          },
          true,
          item.image,
          '',
          play,
        );
      };

      if (category === 'fanart') {
        const footer = document.createElement('div');
        const name = document.createElement('span');
        name.textContent = item.name;
        name.className = 'fanart-name';
        name.hidden = localStorage.getItem('fanart-show-names') !== 'true';
        footer.append(name);
        card.append(view, footer);
      } else {
        // 美术馆装裱画框：移除按钮收进悬停右上角 ×，下方配左细线细明朝展签
        const frameWrap = document.createElement('div');
        frameWrap.className = 'museum-frame-wrap';
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'museum-remove';
        remove.textContent = '×';
        remove.title = t('移除');
        remove.setAttribute('aria-label', t('移除'));
        remove.onclick = event => {
          event.stopPropagation();
          void galleryStore
            .remove(item.id)
            .then(render)
            .catch(() => {
              status.textContent = t('移除失败，请重试');
            });
        };
        frameWrap.append(view, remove);

        const parsed = parseGalleryPlaque(item.name);
        const plaque = document.createElement('div');
        plaque.className = 'museum-plaque';
        const top = document.createElement('div');
        top.className = 'museum-plaque-top';
        const titleEl = document.createElement('strong');
        titleEl.className = 'museum-plaque-title';
        titleEl.textContent = parsed.title;
        const noEl = document.createElement('span');
        noEl.className = 'museum-plaque-no';
        noEl.textContent = `No.${String(index + 1).padStart(2, '0')}`;
        top.append(titleEl, noEl);
        plaque.append(top);
        if (parsed.sub) {
          const subEl = document.createElement('span');
          subEl.className = 'museum-plaque-sub';
          subEl.textContent = parsed.sub;
          plaque.append(subEl);
        }

        card.append(frameWrap, plaque);
      }

      grid.append(card);
    });

    if (category === 'fanart') grid.dispatchEvent(new Event('fanart-layout'));
  };

  add.onclick = () => picker.click();
  picker.onchange = () => {
    const files = Array.from(picker.files ?? []);
    picker.value = '';
    void (async () => {
      const selected = category === 'fanart' && files.length ? await chooseGalleryImages(files) : files;
      if (!selected.length) return;
      await galleryStore.addMany(
        selected.map(file => ({
          id: crypto.randomUUID(),
          name: file.name.replace(/\.[^.]+$/, ''),
          image: file,
          ...(category === 'fanart' ? { category: 'fanart' as const } : {}),
        })),
      );
      await render();
    })().catch(() => {
      status.textContent = t('保存失败，请重试');
    });
  };

  const refreshFavorites = () => {
    if (category === 'mine') void render();
  };
  window.addEventListener('gallery-favorites-changed', refreshFavorites);
  void render().catch(() => {
    status.textContent = t('无法读取画作，请重试。');
  });

  return () => {
    window.removeEventListener('gallery-favorites-changed', refreshFavorites);
    stopDisplay();
    release();
  };
}
