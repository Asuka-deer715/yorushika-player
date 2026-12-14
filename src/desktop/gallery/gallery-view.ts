import type {GalleryPlay} from './gallery-playback.js';
import { parseGalleryPlaque, previewGalleryFavorite } from './gallery-favorite.js';
import { createGalleryImage, showGalleryImage } from './gallery-placeholder.js';
import { t } from '../localization/i18n.js';
import { mountLocalGallery } from './gallery-local.js';
import { mountCommunityFanart } from './community-fanart-section.js';
import { officialGallery } from './official-gallery.js';
import { collaborations, exhibitions, type GalleryCollectionImage } from './gallery-collections.js';

export async function mountGallery(host: HTMLElement, play?: GalleryPlay) {
  const root = document.createElement('div');
  root.className = 'museum-gallery';

  // 美术馆顶部编辑式页眉
  const masthead = document.createElement('header');
  masthead.className = 'museum-masthead';
  const kicker = document.createElement('div');
  kicker.className = 'museum-kicker';
  kicker.textContent = `EXHIBITION HALL · ${t('私藏美术馆')}`;
  const titleRow = document.createElement('div');
  titleRow.className = 'museum-title-row';
  const title = document.createElement('h1');
  title.textContent = t('画廊');
  const intro = document.createElement('p');
  intro.className = 'museum-intro';
  intro.textContent = t('收藏你喜欢的画作，图片保存在这台设备上。');
  titleRow.append(title, intro);
  masthead.append(kicker, titleRow);

  // 展室编号索引条（替代圆角胶囊标签）
  const tabs = document.createElement('nav');
  tabs.className = 'museum-rooms-nav';
  tabs.setAttribute('aria-label', t('画廊分类'));

  const mine = document.createElement('section');
  const fanart = document.createElement('section');

  const covers = document.createElement('section');
  const officialNote = document.createElement('p');
  officialNote.className = 'museum-room-note';
  officialNote.textContent = t('来自夜鹿官网发行目录；首次浏览需要联网。');
  const officialGrid = document.createElement('div');
  officialGrid.className = 'gallery-grid museum-wall';
  covers.append(officialNote, officialGrid);

  const collabSection = document.createElement('section');
  const collabNote = document.createElement('p');
  collabNote.className = 'museum-room-note';
  collabNote.textContent = t('官方联动与活动图片；署名按可核实资料标注。');
  const collabGrid = document.createElement('div');
  collabGrid.className = 'gallery-grid museum-wall gallery-curated';
  collabSection.append(collabNote, collabGrid);

  const exhibitionSection = document.createElement('section');
  const exhibitionNote = document.createElement('p');
  exhibitionNote.className = 'museum-room-note';
  exhibitionNote.textContent = t('官方公开的画集与展览相关图片。');
  const exhibitionGrid = document.createElement('div');
  exhibitionGrid.className = 'gallery-grid museum-wall gallery-curated';
  exhibitionSection.append(exhibitionNote, exhibitionGrid);

  const groups: [string, string, HTMLElement][] = [
    ['01', '我的收藏', mine],
    ['02', '同人图', fanart],
    ['03', '官方作品封面', covers],
    ['04', '官方联动', collabSection],
    ['05', '画集与展览', exhibitionSection],
  ];

  groups.forEach(([no, name, section], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'museum-room-tab';
    button.innerHTML = `<span class="museum-room-no">${no}</span><span>${t(name)}</span>`;
    button.setAttribute('aria-pressed', String(index === 0));
    section.hidden = index !== 0;
    button.onclick = () => {
      for (const child of tabs.querySelectorAll('button')) {
        child.setAttribute('aria-pressed', String(child === button));
      }
      for (const [, , group] of groups) group.hidden = group !== section;
    };
    tabs.append(button);
  });

  root.append(masthead, tabs, ...groups.map(([, , section]) => section));
  host.append(root);

  const releaseMine = mountLocalGallery(mine, 'mine', play);
  mountCommunityFanart(fanart);
  const releaseFanart = mountLocalGallery(fanart, 'fanart');

  const officialObserver = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        officialObserver.unobserve(entry.target);
        const card = entry.target as HTMLElement;
        const index = Number(card.dataset.index);
        const item = officialGallery[index];
        const image = card.querySelector('img')!;
        const id = 'official-gallery-' + index;
        void window.catalogCoverCache
          .get(id)
          .then(saved => saved || window.catalogCoverCache.save(id, item.url))
          .then(async data => {
            if (!card.isConnected) return;
            await showGalleryImage(image, data, item.name);
            card.querySelector<HTMLButtonElement>('.gallery-image-button')!.onclick = () => {
              previewGalleryFavorite(data, item.name, 'favorite:official:' + index, () => {}, false, undefined, t('官方作品封面'), play);
            };
          })
          .catch(() => {
            image.title = t('封面加载失败');
          });
      }
    },
    { rootMargin: '300px' },
  );

  officialGallery.forEach((item, index) => {
    const card = document.createElement('article');
    card.className = 'gallery-card museum-artwork';
    card.dataset.index = String(index);
    const view = document.createElement('button');
    view.type = 'button';
    view.className = 'gallery-image-button museum-frame';
    view.setAttribute('aria-label', item.name);
    const image = createGalleryImage();
    view.append(image);

    const parsed = parseGalleryPlaque(item.name);
    const plaque = document.createElement('div');
    plaque.className = 'museum-plaque';
    const top = document.createElement('div');
    top.className = 'museum-plaque-top';
    const nameEl = document.createElement('strong');
    nameEl.className = 'museum-plaque-title';
    nameEl.textContent = parsed.title;
    const noEl = document.createElement('span');
    noEl.className = 'museum-plaque-no';
    noEl.textContent = `No.${String(index + 1).padStart(2, '0')}`;
    top.append(nameEl, noEl);
    plaque.append(top);
    if (parsed.sub) {
      const subEl = document.createElement('span');
      subEl.className = 'museum-plaque-sub';
      subEl.textContent = parsed.sub;
      plaque.append(subEl);
    }

    card.append(view, plaque);
    officialGrid.append(card);
    officialObserver.observe(card);
  });

  const curatedItems: GalleryCollectionImage[] = [...collaborations, ...exhibitions];
  const curatedObserver = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        curatedObserver.unobserve(entry.target);
        const card = entry.target as HTMLElement;
        const item = curatedItems[Number(card.dataset.index)];
        const image = card.querySelector('img')!;
        void window.catalogCoverCache
          .get('gallery-' + item.id)
          .then(saved => saved || window.catalogCoverCache.save('gallery-' + item.id, item.url))
          .then(async data => {
            if (!card.isConnected) return;
            await showGalleryImage(image, data, item.name);
            card.querySelector<HTMLButtonElement>('.gallery-image-button')!.onclick = () => {
              previewGalleryFavorite(data, item.name, 'favorite:curated:' + item.id, () => {}, false, undefined, t(item.credit), play);
            };
          })
          .catch(() => {
            image.title = t('图片加载失败');
          });
      }
    },
    { rootMargin: '300px' },
  );

  curatedItems.forEach((item, index) => {
    const isCollab = index < collaborations.length;
    const localNo = isCollab ? index + 1 : index - collaborations.length + 1;
    const card = document.createElement('article');
    card.className = 'gallery-card museum-artwork';
    card.dataset.index = String(index);
    const view = document.createElement('button');
    view.type = 'button';
    view.className = 'gallery-image-button museum-frame';
    view.setAttribute('aria-label', item.name);
    const image = createGalleryImage();
    view.append(image);

    const parsed = parseGalleryPlaque(item.name);
    const plaque = document.createElement('div');
    plaque.className = 'museum-plaque';
    const top = document.createElement('div');
    top.className = 'museum-plaque-top';
    const nameEl = document.createElement('strong');
    nameEl.className = 'museum-plaque-title';
    nameEl.textContent = parsed.title;
    const noEl = document.createElement('span');
    noEl.className = 'museum-plaque-no';
    noEl.textContent = `No.${String(localNo).padStart(2, '0')}`;
    top.append(nameEl, noEl);

    const credit = document.createElement('span');
    credit.className = 'museum-plaque-sub';
    credit.textContent = t(item.credit);

    const links = document.createElement('div');
    links.className = 'museum-source-links';
    const source = document.createElement('button');
    source.type = 'button';
    source.textContent = t('官方来源');
    source.onclick = () => void window.storySources.open(item.source);
    links.append(source);
    if (item.creditSource) {
      const attribution = document.createElement('button');
      attribution.type = 'button';
      attribution.textContent = t('署名资料');
      attribution.onclick = () => void window.storySources.open(item.creditSource!);
      links.append(attribution);
    }

    plaque.append(top, credit, links);
    card.append(view, plaque);
    (isCollab ? collabGrid : exhibitionGrid).append(card);
    curatedObserver.observe(card);
  });

  const observer = new MutationObserver(() => {
    if (!host.isConnected) {
      releaseMine();
      releaseFanart();
      officialObserver.disconnect();
      curatedObserver.disconnect();
      observer.disconnect();
    }
  });
  observer.observe(host.parentElement!, { childList: true });
}
