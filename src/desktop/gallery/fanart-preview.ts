import { galleryFavorite, parseGalleryPlaque } from './gallery-favorite.js';
import { t } from '../localization/i18n.js';
import { renameDialog } from '../components/rename-dialog.js';
import { galleryStore, type GalleryImage } from './gallery-store.js';

/** 同人图暗房「凝视」大图模式：与其他展室保持 100% 统一的左原画 + 右侧展签布局，同时保留收藏/重命名/移除。 */
export function previewFanart(
  item: GalleryImage,
  url: string,
  refresh: () => Promise<void>,
  report: (message: string) => void,
) {
  const parsed = parseGalleryPlaque(item.name, t('同人图'));
  const dialog = document.createElement('dialog');
  dialog.className = 'gallery-preview gallery-favorite-preview gallery-gaze-dialog';
  dialog.setAttribute('aria-label', parsed.title);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'gallery-gaze-close';
  closeBtn.textContent = `${t('离开展厅')} (Esc)`;
  closeBtn.onclick = () => dialog.close();

  const stage = document.createElement('div');
  stage.className = 'gallery-gaze-stage';
  const image = document.createElement('img');
  image.src = url;
  image.alt = parsed.title;
  stage.append(image);

  const plaque = document.createElement('div');
  plaque.className = 'gallery-gaze-plaque';
  const kicker = document.createElement('div');
  kicker.className = 'gallery-gaze-kicker';
  kicker.textContent = 'EXHIBITION VIEW';
  const titleEl = document.createElement('h2');
  titleEl.className = 'gallery-gaze-title';
  titleEl.textContent = parsed.title;
  plaque.append(kicker, titleEl);

  if (parsed.sub) {
    const subEl = document.createElement('p');
    subEl.className = 'gallery-gaze-sub';
    subEl.textContent = parsed.sub;
    plaque.append(subEl);
  }

  const actions = document.createElement('div');
  actions.className = 'gallery-gaze-actions';
  const favorite = galleryFavorite('favorite:fanart:' + item.id, item.name, async () => item.image, report);

  const rename = document.createElement('button');
  rename.type = 'button';
  rename.className = 'gallery-gaze-btn';
  rename.textContent = t('重命名');
  rename.onclick = () => {
    dialog.close();
    renameDialog(t('重命名图片'), item.name, async name => {
      if (!name) throw Error(t('请输入名称'));
      await galleryStore.rename(item.id, name);
      await refresh();
    });
  };

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'gallery-gaze-btn is-danger';
  remove.textContent = t('移除');
  remove.onclick = () => {
    dialog.close();
    void galleryStore
      .remove(item.id)
      .then(refresh)
      .catch(() => report(t('移除失败，请重试')));
  };

  actions.append(favorite, rename, remove);
  plaque.append(actions);

  const layout = document.createElement('div');
  layout.className = 'gallery-gaze-layout';
  layout.append(stage, plaque);

  dialog.append(closeBtn, layout);
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target === layout || event.target === stage) {
      dialog.close();
    }
  });
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
