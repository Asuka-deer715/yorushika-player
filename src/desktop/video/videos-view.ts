import { t } from '../localization/i18n.js';
import { renameDialog } from '../components/rename-dialog.js';
import { removeVideoDialog } from './remove-video-dialog.js';
import { loadVideoThumbnail, peekVideoThumbnail, purgeVideoThumbnail } from './video-thumbnail-cache.js';
import type { LibraryApi, MediaRecord, VideoCategory } from '../../shared/library.js';
import { enhanceSelect } from '../components/soft-select.js';

export class VideosView {
  private category: VideoCategory = 'unclassified';
  private query = '';

  constructor(
    private api: LibraryApi,
    private play: (item: MediaRecord, queue: MediaRecord[]) => void,
    private changed: (items: MediaRecord[]) => void,
    private report: (message: string) => void,
    private importVideo: () => void
  ) {}

  mount(host: HTMLElement, records: MediaRecord[]) {
    host.replaceChildren();
    const header = document.createElement('div');
    header.className = 'section-heading';
    const title = document.createElement('h1');
    title.textContent = t('MV 与现场');
    const add = document.createElement('button');
    add.className = 'primary';
    add.textContent = t('导入视频');
    add.onclick = this.importVideo;
    header.append(title, add);
    host.append(header);

    const categories: [VideoCategory, string][] = [
      ['official', '官方 MV'],
      ['live', 'LIVE'],
      ['unclassified', '待分类'],
    ];
    const tabs = document.createElement('div');
    tabs.className = 'settings-tabs video-tabs';
    tabs.setAttribute('aria-label', t('视频分类'));
    for (const [id, label] of categories) {
      const b = document.createElement('button');
      b.textContent = t(label);
      b.setAttribute('aria-pressed', String(this.category === id));
      b.onclick = () => {
        this.category = id;
        this.mount(host, records);
      };
      tabs.append(b);
    }
    host.append(tabs);

    const search = document.createElement('input');
    search.className = 'search video-search';
    search.placeholder = t('搜索视频');
    search.setAttribute('aria-label', t('搜索视频'));
    search.value = this.query;
    host.append(search);

    const grid = document.createElement('div');
    grid.className = 'video-grid';
    host.append(grid);

    const draw = () => {
      grid.replaceChildren();
      const items = records.filter(
        item =>
          item.kind === 'mv' &&
          (item.videoCategory ?? 'unclassified') === this.category &&
          item.name.toLocaleLowerCase().includes(this.query.toLocaleLowerCase())
      );
      if (!items.length) {
        const empty = document.createElement('p');
        empty.className = 'video-empty';
        empty.textContent = this.query
          ? t('没有找到匹配的视频。')
          : this.category === 'unclassified'
            ? t('没有待分类的视频。新导入的视频会先放在这里。')
            : t('这个分类还没有视频，可在“待分类”中整理。');
        grid.append(empty);
        return;
      }

      for (const item of items) {
        const card = document.createElement('article');
        card.className = 'video-card';
        const play = document.createElement('button');
        play.className = 'video-card-play';
        play.setAttribute('aria-label', t('播放 ') + item.name);
        play.disabled = item.missing;

        const frame = document.createElement('div');
        frame.className = 'video-thumbnail';
        const fallback = document.createElement('span');
        fallback.textContent = item.missing ? t('文件不可用') : t('正在生成封面…');
        frame.append(fallback);

        if (!item.missing) {
          const img = document.createElement('img');
          img.alt = '';
          img.decoding = 'async';
          const instant = peekVideoThumbnail(item.id, item.url);
          if (instant) {
            // 命中内存缓存直接零延迟显示，不闪烁、不再唤醒视频解码器
            img.src = instant;
            img.classList.add('ready');
          } else {
            void loadVideoThumbnail(item.id, item.url).then(thumb => {
              if (!img.isConnected) return;
              if (thumb) {
                img.src = thumb;
                img.classList.add('ready');
              } else {
                fallback.textContent = t('视频预览不可用');
              }
            });
          }
          frame.append(img);
        }

        const overlay = document.createElement('span');
        overlay.className = 'video-play-overlay';
        overlay.textContent = t('播放');
        frame.append(overlay);

        const name = document.createElement('strong');
        name.textContent = item.name;
        play.append(frame, name);
        play.onclick = () => this.play(item, items.filter(row => !row.missing));
        card.append(play);

        const label = document.createElement('label');
        label.className = 'video-classify';
        label.textContent = t('分类');
        const select = document.createElement('select');
        select.setAttribute('aria-label', t('分类 ') + item.name);
        for (const [id, text] of categories) {
          const option = document.createElement('option');
          option.value = id;
          option.textContent = t(text);
          select.append(option);
        }
        select.value = item.videoCategory ?? 'unclassified';
        label.append(select);
        card.append(label);

        const menu = document.createElement('details');
        menu.className = 'video-more';
        const trigger = document.createElement('summary');
        trigger.className = 'quiet video-rename';
        trigger.textContent = '⋯';
        trigger.title = t('更多');
        trigger.setAttribute('aria-label', t('更多') + ' ' + item.name);
        const options = document.createElement('div');
        options.className = 'video-more-menu';

        const rename = document.createElement('button');
        rename.textContent = t('重命名');
        rename.onclick = () => {
          menu.open = false;
          renameDialog(t('重命名视频'), item.name, async nextName => {
            const updated = await this.api.rename(item.id, nextName);
            this.changed(updated);
          });
        };

        const remove = document.createElement('button');
        remove.textContent = t('移除视频');
        remove.onclick = () => {
          menu.open = false;
          removeVideoDialog(item.name, async () => {
            purgeVideoThumbnail(item.id);
            const updated = await this.api.removeVideo(item.id);
            this.changed(updated);
          });
        };

        options.append(rename, remove);
        menu.append(trigger, options);
        card.append(menu);

        select.onchange = async () => {
          select.disabled = true;
          try {
            const updated = await this.api.setVideoCategory(item.id, select.value as VideoCategory);
            this.changed(updated);
          } catch (error) {
            this.report((error as Error).message);
            select.disabled = false;
          }
        };
        enhanceSelect(select);
        grid.append(card);
      }
    };

    search.oninput = () => {
      this.query = search.value;
      draw();
    };
    draw();
  }
}
