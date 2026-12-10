import {galleryTrack,type GalleryPlay} from './gallery-playback.js';
import { cachedGalleryBlob } from './gallery-image-blob.js';
import { galleryStore } from './gallery-store.js';
import { t } from '../localization/i18n.js';

/** 将「【配信】Digital Single「…」」「【書簡型小説】二人称」等拆解为干净的美术馆展签主/副标题。 */
export function parseGalleryPlaque(rawName: string, extraSub = ''): { title: string; sub: string } {
  const cleaned = rawName.trim();
  const prefixMatch = cleaned.match(/^【([^】]+)】\s*(.*)$/);
  const tag = prefixMatch ? prefixMatch[1].trim() : '';
  const rest = prefixMatch ? prefixMatch[2].trim() : cleaned;
  const quoteMatch = rest.match(/「([^」]+)」/);
  let title = rest;
  let format = '';
  if (quoteMatch) {
    title = quoteMatch[1].trim();
    format = rest.slice(0, quoteMatch.index).trim();
  }
  const subParts = [format, tag, extraSub.trim()].filter(Boolean);
  return { title: title || cleaned, sub: subParts.join(' · ') };
}

export function galleryFavorite(
  id: string,
  name: string,
  image: () => Promise<Blob>,
  report: (message: string) => void,
  already = false,
) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'gallery-favorite';
  let saved = already;
  const sync = () => {
    button.textContent = saved ? '♥' : '♡';
    button.title = t(saved ? '取消收藏' : '收藏');
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(saved));
  };
  sync();
  button.disabled = true;
  void galleryStore
    .list()
    .then(items => {
      saved = items.some(item => item.id === id);
      sync();
      button.disabled = false;
    })
    .catch(() => report(t('无法读取收藏')));
  button.onclick = () => {
    button.disabled = true;
    void (async () => {
      if (saved) await galleryStore.remove(id);
      else await galleryStore.add({ id, name, image: await image() });
      saved = !saved;
      sync();
      window.dispatchEvent(new Event('gallery-favorites-changed'));
    })()
      .catch(() => report(t('收藏操作失败，请重试')))
      .finally(() => {
        button.disabled = false;
      });
  };
  return button;
}

/** 美术馆暗房「凝视」大图模式：深炭展厅居中原画 + 右侧细明朝完整展签与收藏按钮。 */
export function previewGalleryFavorite(
  src: string,
  name: string,
  id: string,
  report: (message: string) => void,
  already = false,
  blob?: Blob,
  credit = '',
  play?: GalleryPlay,
) {
  const parsed = parseGalleryPlaque(name, credit);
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
  image.src = src;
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
  const favorite = galleryFavorite(
    id,
    name,
    async () => {
      if (blob) return blob;
      if (src.startsWith('data:')) return cachedGalleryBlob(src);
      const response = await fetch(src);
      if (!response.ok) throw Error('image');
      return response.blob();
    },
    report,
    already,
  );
  actions.append(favorite);
  const track=galleryTrack(id,name);
  if(track&&play){
    const button=document.createElement('button');button.type='button';button.textContent='▶ '+t('播放关联曲目');
    button.title=`${track.artist} — ${track.title}${track.album?' · '+track.album:''}`;
    button.onclick=()=>{
      button.disabled=true;
      // 起播后留在凝视视图；关闭/切歌时由播放服务丢弃迟到的检索结果。
      void play(track,()=>dialog.isConnected&&dialog.open).catch(()=>report(t('关联曲目暂时无法播放，请稍后重试。'))).finally(()=>{button.disabled=false;});
    };
    actions.append(button);
  }
  plaque.append(actions);

  const layout = document.createElement('div');
  layout.className = 'gallery-gaze-layout';
  layout.append(stage, plaque);

  dialog.append(closeBtn, layout);
  dialog.onclick = event => {
    if (event.target === dialog || event.target === layout || event.target === stage) {
      dialog.close();
    }
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
