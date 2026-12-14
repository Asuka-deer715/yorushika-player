import { t, traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type { CommunityFanartPayload } from '../../shared/community-fanart.js';

/**
 * 挂载「社区投稿画廊」区块：
 * 位于「画廊 · 同人图」顶部，提供网页直传投稿入口、邮箱备用投稿复制，
 * 并展示经维护者审核上架的社区同人作品（与用户本地同人图完全解耦）。
 */
export function mountCommunityFanart(host: HTMLElement): void {
  const wrap = document.createElement('div');
  wrap.style.marginBottom = '24px';

  const bar = document.createElement('div');
  bar.style.display = 'flex';
  bar.style.flexWrap = 'wrap';
  bar.style.alignItems = 'center';
  bar.style.gap = '10px';
  bar.style.marginBottom = '12px';

  const note = document.createElement('p');
  note.className = 'museum-room-note';
  note.style.margin = '0';
  note.textContent = uiTextTW('欢迎投稿你的夜鹿原创同人作品（审核通过后自动展示于此）：');

  const submitBtn = document.createElement('button');
  submitBtn.type = 'button';
  submitBtn.className = 'quiet';
  submitBtn.textContent = uiTextTW('投稿同人作品 ↗');
  submitBtn.onclick = () => {
    void window.communityFanart?.openSubmit();
  };

  const mailBtn = document.createElement('button');
  mailBtn.type = 'button';
  mailBtn.className = 'quiet';
  mailBtn.textContent = uiTextTW('邮箱投稿：1245613770@qq.com');
  mailBtn.onclick = async () => {
    try {
      await navigator.clipboard.writeText('1245613770@qq.com');
      mailBtn.textContent = uiTextTW('已复制：1245613770@qq.com');
      setTimeout(() => {
        mailBtn.textContent = uiTextTW('邮箱投稿：1245613770@qq.com');
      }, 2200);
    } catch {
      void window.communityFanart?.openSubmit();
    }
  };

  bar.append(note, submitBtn, mailBtn);
  const grid = document.createElement('div');
  grid.className = 'gallery-grid museum-wall gallery-curated';
  wrap.append(bar, grid);
  host.append(wrap);

  void window.communityFanart
    ?.list()
    .then((payload: CommunityFanartPayload) => {
      if (!wrap.isConnected) return;
      if (payload.submitEmail) {
        mailBtn.textContent = uiTextTW(`邮箱投稿：${payload.submitEmail}`);
      }
      if (!payload.items.length) return;
      for (const item of payload.items) {
        const card = document.createElement('article');
        card.className = 'gallery-card museum-plaque';
        const img = document.createElement('img');
        img.src = item.imageUrl;
        img.alt = item.title;
        img.loading = 'lazy';
        img.style.width = '100%';
        img.style.aspectRatio = '4 / 3';
        img.style.objectFit = 'cover';
        img.style.borderRadius = '6px';

        const caption = document.createElement('div');
        caption.style.marginTop = '8px';
        caption.style.fontSize = '13px';
        const titleEl = document.createElement('strong');
        titleEl.style.display = 'block';
        titleEl.textContent = item.title;
        const metaEl = document.createElement('small');
        metaEl.style.color = 'var(--muted)';
        metaEl.textContent = item.song ? `${t('作者')}：${item.author} · ${item.song}` : `${t('作者')}：${item.author}`;
        caption.append(titleEl, metaEl);

        if (item.sourceUrl) {
          const srcBtn = document.createElement('button');
          srcBtn.type = 'button';
          srcBtn.className = 'quiet';
          srcBtn.style.marginTop = '6px';
          srcBtn.textContent = uiTextTW('作者主页 ↗');
          srcBtn.onclick = () => {
            void window.communityFanart?.openSource(item.sourceUrl);
          };
          caption.append(srcBtn);
        }

        card.append(img, caption);
        grid.append(card);
      }
    })
    .catch(() => {});
}
