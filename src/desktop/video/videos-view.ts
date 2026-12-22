/**
 * 「MV 与现场」私密放映厅视图（VideosView）：
 * - 顶部：页面主标题「MV 与现场」+ 极简分类切换（官方 MV / LIVE / 待分类）+ 下划线搜索栏 + 线框「导入视频」；
 * - 中央放映厅舞台：
 *   - 帷幕暗影 + 顶置放映光束 + 左侧竖排「官方 MV 放映厅」铭牌 + 16:9 银幕（点击银幕即起播，底栏呈现片名）+ 前排座椅剪影；
 *   - 右侧复古电影票根（带上下半圆撕票缺口、虚线撕口、ADMIT ONE 竖排与 SVG 条形码），实时展示片号、片名、分类切换、起播与重命名/移除；
 * - 底部 35mm 胶片卷：上下齿孔 + 胶片边码（YORUSHIKA ▶ 1 ▶ 1A ...）+ 横向缩略图胶片帧（单击切幕、双击即播）+ 末尾「+ 导入视频」空帧。
 */

import { t } from '../localization/i18n.js';
import {mountBilibiliVideoList} from './bilibili-library-list.js';
import type {OnlineSource} from '../../shared/online-sources.js';
import { renameDialog } from '../components/rename-dialog.js';
import { removeVideoDialog } from './remove-video-dialog.js';
import { loadVideoThumbnail, peekVideoThumbnail, purgeVideoThumbnail } from './video-thumbnail-cache.js';
import { getMvPriorityPreset, MV_PRIORITY_PRESETS, setMvPriorityPreset, type MvPriorityPreset } from './mv-priority.js';
import type { CollectionApi } from '../../shared/collection.js';
import type { LibraryApi, MediaRecord, VideoCategory } from '../../shared/library.js';
import { enhanceSelect } from '../components/soft-select.js';

const CATEGORIES: ReadonlyArray<[VideoCategory, string, string]> = [
  ['official', '官方 MV', '官方 MV 放映厅'],
  ['live', 'LIVE', 'LIVE 放映厅'],
  ['unclassified', '待分类', '待分类 放映厅'],
];

/** 将视频文件名拆分为艺人名与片名，便于在电影票根上分层排印。 */
function splitVideoTitle(raw: string): { artist: string; title: string } {
  const match = raw.match(/^(.+?)\s*[-–—]\s*(.+)$/);
  if (match) return { artist: match[1].trim(), title: match[2].trim() };
  return { artist: 'ヨルシカ', title: raw.trim() };
}

/** 为电影票根副券生成极简纵向条形码 SVG。 */
function barcodeSvg(): string {
  const heights = [2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1, 2, 2, 1, 3, 1, 2];
  let y = 2;
  const rects: string[] = [];
  for (const h of heights) {
    rects.push(`<rect x="2" y="${y}" width="24" height="${h}" rx="0.4"/>`);
    y += h + 2.2;
  }
  return `<svg class="cinema-barcode" viewBox="0 0 28 ${Math.ceil(y + 2)}" fill="currentColor" aria-hidden="true">${rects.join('')}</svg>`;
}

export class VideosView {
  private category: VideoCategory | null = null;
  private query = '';
  private selectedId: string | null = null;

  constructor(
    private api: LibraryApi,
    private play: (item: MediaRecord, queue: MediaRecord[]) => void,
    private changed: (items: MediaRecord[]) => void,
    private report: (message: string) => void,
    private importVideo: () => void,
    private collection?: CollectionApi,
    private playBilibili?:(source:OnlineSource)=>void
  ) {}

  /** 首次打开时自动落到有视频的分类（优先官方 MV → LIVE → 待分类），已有选择则保持不变。 */
  private resolveCategory(records: MediaRecord[]): VideoCategory {
    if (this.category) return this.category;
    const mvs = records.filter(item => item.kind === 'mv');
    for (const [id] of CATEGORIES) {
      if (mvs.some(item => (item.videoCategory ?? 'unclassified') === id)) {
        this.category = id;
        return id;
      }
    }
    this.category = 'official';
    return this.category;
  }

  /** 将真实缩略图（内存秒显或异步离屏首帧）加载到目标 img 节点。 */
  private bindThumbnail(img: HTMLImageElement, fallback: HTMLElement | null, item: MediaRecord): void {
    if (item.missing) {
      if (fallback) fallback.textContent = t('文件不可用');
      return;
    }
    const instant = peekVideoThumbnail(item.id, item.url);
    if (instant) {
      img.src = instant;
      img.classList.add('ready');
      return;
    }
    void loadVideoThumbnail(item.id, item.url).then(thumb => {
      if (!img.isConnected) return;
      if (thumb) {
        img.src = thumb;
        img.classList.add('ready');
      } else if (fallback) {
        fallback.textContent = t('视频预览不可用');
      }
    });
  }

  mount(host: HTMLElement, records: MediaRecord[]) {
    host.replaceChildren();
    const activeCategory = this.resolveCategory(records);

    const hall = document.createElement('div');
    hall.className = 'cinema-hall';

    // 1. 顶部放映厅导航栏：主标题 + 极简居中分类 + 下划线搜索 + 线框导入按钮
    const header = document.createElement('header');
    header.className = 'cinema-header';

    const title = document.createElement('h1');
    title.className = 'cinema-title';
    title.textContent = t('MV 与现场');

    const tabs = document.createElement('nav');
    tabs.className = 'cinema-tabs';
    tabs.setAttribute('aria-label', t('视频分类'));
    CATEGORIES.forEach(([id, label], idx) => {
      if (idx > 0) {
        const sep = document.createElement('span');
        sep.className = 'cinema-tab-sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '|';
        tabs.append(sep);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cinema-tab';
      btn.setAttribute('aria-pressed', String(activeCategory === id));
      btn.innerHTML = `<span class="cinema-tab-dot" aria-hidden="true"></span><span>${t(label)}</span>`;
      btn.onclick = () => {
        this.category = id;
        this.selectedId = null;
        this.mount(host, records);
      };
      tabs.append(btn);
    });

    const rightTools = document.createElement('div');
    rightTools.className = 'cinema-tools';

    const searchWrap = document.createElement('label');
    searchWrap.className = 'cinema-search-wrap';
    searchWrap.innerHTML = '<svg class="cinema-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    const search = document.createElement('input');
    search.className = 'cinema-search';
    search.placeholder = t('搜索视频');
    search.setAttribute('aria-label', t('搜索视频'));
    search.value = this.query;
    searchWrap.append(search);

    const prioritySelect = document.createElement('select');
    prioritySelect.setAttribute('aria-label', t('默认播放优先级'));
    prioritySelect.title = t('默认播放优先级');
    for (const preset of MV_PRIORITY_PRESETS) {
      const opt = document.createElement('option');
      opt.value = preset.id;
      opt.textContent = t(preset.label);
      prioritySelect.append(opt);
    }
    prioritySelect.value = getMvPriorityPreset();
    prioritySelect.onchange = () => {
      setMvPriorityPreset(prioritySelect.value as MvPriorityPreset);
      this.report(t('已更新默认播放优先级'));
    };

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'cinema-import-btn';
    addBtn.textContent = t('导入视频');
    addBtn.onclick = this.importVideo;

    rightTools.append(prioritySelect, searchWrap, addBtn);
    enhanceSelect(prioritySelect);
    header.append(title, tabs, rightTools);
    hall.append(header);

    // 2. 放映厅舞台与胶片卷动态宿主
    const body = document.createElement('div');
    body.className = 'cinema-body';
    hall.append(body);
    host.append(hall);

    const draw = () => {
      body.replaceChildren();
      const items = records.filter(
        item =>
          item.kind === 'mv' &&
          (item.videoCategory ?? 'unclassified') === activeCategory &&
          item.name.toLocaleLowerCase().includes(this.query.toLocaleLowerCase())
      );

      let selectedIndex = items.findIndex(item => item.id === this.selectedId);
      if (selectedIndex < 0 && items.length > 0) {
        selectedIndex = 0;
        this.selectedId = items[0].id;
      }
      const selected = selectedIndex >= 0 ? items[selectedIndex] : null;
      const hallLabel = CATEGORIES.find(([id]) => id === activeCategory)?.[2] ?? '官方 MV 放映厅';
      const playableQueue = items.filter(row => !row.missing);

      // 2A. 放映厅核心舞台（帷幕 + 放映光束 + 竖排厅名 + 16:9 银幕 + 前排座椅 + 右侧电影票根）
      const stage = document.createElement('section');
      stage.className = 'cinema-stage';

      // 放映机光束与幕布暗影装饰层
      const beam = document.createElement('div');
      beam.className = 'cinema-beam';
      beam.setAttribute('aria-hidden', 'true');
      stage.append(beam);

      // 左侧竖排厅名铭牌
      const hallSign = document.createElement('div');
      hallSign.className = 'cinema-hall-sign';
      hallSign.setAttribute('aria-hidden', 'true');
      hallSign.textContent = t(hallLabel);

      // 中央 16:9 银幕与前排座椅剪影
      const screenCol = document.createElement('div');
      screenCol.className = 'cinema-screen-col';

      const screenBtn = document.createElement('button');
      screenBtn.type = 'button';
      screenBtn.className = 'cinema-screen';
      screenBtn.disabled = !selected || selected.missing;
      screenBtn.setAttribute('aria-label', selected ? (selected.missing ? t('文件不可用') : t('播放 ') + selected.name) : t('导入视频'));

      const letterboxTop = document.createElement('span');
      letterboxTop.className = 'cinema-letterbox is-top';
      letterboxTop.setAttribute('aria-hidden', 'true');

      const canvasWrap = document.createElement('div');
      canvasWrap.className = 'cinema-screen-media';

      if (selected) {
        const fallback = document.createElement('span');
        fallback.className = 'cinema-screen-fallback';
        fallback.textContent = selected.missing ? t('文件不可用') : '';
        const img = document.createElement('img');
        img.alt = '';
        img.decoding = 'async';
        this.bindThumbnail(img, fallback, selected);
        canvasWrap.append(fallback, img);

        if (!selected.missing) {
          const playOrb = document.createElement('span');
          playOrb.className = 'cinema-play-orb';
          playOrb.setAttribute('aria-hidden', 'true');
          playOrb.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.5 6.5v11l9-5.5-9-5.5Z"/></svg>';
          canvasWrap.append(playOrb);

          screenBtn.onclick = () => this.play(selected, playableQueue);
        }
      } else {
        const emptyScreen = document.createElement('div');
        emptyScreen.className = 'cinema-screen-empty';
        emptyScreen.textContent = this.query
          ? t('没有找到匹配的视频。')
          : activeCategory === 'unclassified'
            ? t('没有待分类的视频。新导入的视频会先放在这里。')
            : t('这个分类还没有视频，可在“待分类”中整理。');
        canvasWrap.append(emptyScreen);
      }

      const letterboxBottom = document.createElement('span');
      letterboxBottom.className = 'cinema-letterbox is-bottom';
      letterboxBottom.textContent = selected ? selected.name : t('等待入场放映');

      screenBtn.append(letterboxTop, canvasWrap, letterboxBottom);

      // 前排观影座椅剪影
      const seats = document.createElement('div');
      seats.className = 'cinema-seats';
      seats.setAttribute('aria-hidden', 'true');
      seats.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>';

      screenCol.append(screenBtn, seats);

      // 右侧复古电影票根（主券 + 撕票半圆缺口虚线 + ADMIT ONE 条形码副券）
      const ticket = document.createElement('aside');
      ticket.className = 'cinema-ticket';

      const ticketMain = document.createElement('div');
      ticketMain.className = 'cinema-ticket-main';

      const noText = selected ? `No.${String(selectedIndex + 1).padStart(2, '0')}` : 'No.00';
      const eyebrow = document.createElement('div');
      eyebrow.className = 'cinema-ticket-eyebrow';
      eyebrow.innerHTML = `<em>${noText}</em><span>·</span><span>${selected ? t('正在放映') : t('等待放映')}</span>`;
      if (selected?.selfMade) {
        const selfBadge = document.createElement('span');
        selfBadge.className = 'cinema-self-badge';
        selfBadge.textContent = t('自制');
        eyebrow.append(selfBadge);
      }

      const parsed = selected ? splitVideoTitle(selected.name) : { artist: 'ヨルシカ', title: t('尚未选择影片') };
      const ticketTitle = document.createElement('h2');
      ticketTitle.className = 'cinema-ticket-title';
      ticketTitle.textContent = parsed.title;

      const ticketArtist = document.createElement('p');
      ticketArtist.className = 'cinema-ticket-artist';
      ticketArtist.textContent = parsed.artist;

      ticketMain.append(eyebrow, ticketTitle, ticketArtist);

      if (selected) {
        const classifyRow = document.createElement('label');
        classifyRow.className = 'cinema-ticket-classify';
        const classifyText = document.createElement('span');
        classifyText.textContent = t('分类');
        const select = document.createElement('select');
        select.setAttribute('aria-label', t('分类 ') + selected.name);
        for (const [id, text] of CATEGORIES) {
          const option = document.createElement('option');
          option.value = id;
          option.textContent = t(text);
          select.append(option);
        }
        select.value = selected.videoCategory ?? 'unclassified';
        select.onchange = async () => {
          select.disabled = true;
          try {
            const updated = await this.api.setVideoCategory(selected.id, select.value as VideoCategory);
            this.changed(updated);
          } catch (error) {
            this.report((error as Error).message);
            select.disabled = false;
          }
        };
        classifyRow.append(classifyText, select);
        ticketMain.append(classifyRow);
        enhanceSelect(select);

        const sourceRow = document.createElement('div');
        sourceRow.className = 'cinema-ticket-source';
        const sourceTop = document.createElement('div');
        sourceTop.className = 'cinema-ticket-source-row';
        const sourceLabel = document.createElement('span');
        sourceLabel.textContent = t('来源标识');
        const selfToggle = document.createElement('button');
        selfToggle.type = 'button';
        selfToggle.className = 'cinema-self-toggle';
        const isSelfMade = selected.selfMade === true;
        selfToggle.setAttribute('aria-pressed', String(isSelfMade));
        selfToggle.textContent = isSelfMade ? t('已标记自制') : t('标记为自制');
        selfToggle.onclick = async () => {
          selfToggle.disabled = true;
          try {
            const updated = await this.api.setVideoSelfMade(selected.id, !isSelfMade);
            this.changed(updated);
          } catch (error) {
            this.report((error as Error).message);
            selfToggle.disabled = false;
          }
        };
        sourceTop.append(sourceLabel, selfToggle);
        const sourceHint = document.createElement('small');
        sourceHint.className = 'cinema-ticket-source-hint';
        sourceHint.textContent = t('仅本地标记，不修改或上传原文件。');
        sourceRow.append(sourceTop, sourceHint);
        ticketMain.append(sourceRow);

        // 放映厅内直接为当前视频关联/更换/解除本地歌曲，无需绕去播放栏
        if (this.collection && !selected.missing) {
          const linkRow = document.createElement('label');
          linkRow.className = 'cinema-ticket-classify';
          const linkText = document.createElement('span');
          linkText.textContent = t('关联歌曲');
          const linkSelect = document.createElement('select');
          linkSelect.setAttribute('aria-label', t('关联歌曲'));
          const noneOpt = document.createElement('option');
          noneOpt.value = '';
          noneOpt.textContent = t('未关联歌曲');
          linkSelect.append(noneOpt);
          const audios = records.filter(r => r.kind === 'audio' && !r.missing);
          for (const audio of audios) {
            const opt = document.createElement('option');
            opt.value = audio.id;
            opt.textContent = audio.name;
            linkSelect.append(opt);
          }
          let linkedAudioId = '';
          linkRow.append(linkText, linkSelect);
          ticketMain.append(linkRow);
          enhanceSelect(linkSelect);

          void this.collection
            .audioForVideo(selected.id)
            .then(found => {
              if (!linkSelect.isConnected || !found) return;
              linkedAudioId = found;
              linkSelect.value = found;
              linkSelect.dispatchEvent(new Event('change', { bubbles: false }));
            })
            .catch(() => {});

          linkSelect.onchange = async event => {
            if (!event.isTrusted) return;
            const nextAudioId = linkSelect.value;
            if (nextAudioId === linkedAudioId) return;
            linkSelect.disabled = true;
            try {
              if (nextAudioId) {
                await this.collection!.linkVideo(nextAudioId, selected.id);
                linkedAudioId = nextAudioId;
                this.report(t('已关联歌曲并设为默认 MV'));
              } else if (linkedAudioId) {
                await this.collection!.unlinkVideo(linkedAudioId, selected.id);
                linkedAudioId = '';
                this.report(t('已解除歌曲关联（原视频已保留）'));
              }
            } catch (error) {
              linkSelect.value = linkedAudioId;
              this.report((error as Error).message);
            } finally {
              linkSelect.disabled = false;
            }
          };
        }

        const startBtn = document.createElement('button');
        startBtn.type = 'button';
        startBtn.className = 'cinema-ticket-play';
        startBtn.disabled = selected.missing;
        startBtn.innerHTML = `<span class="cinema-ticket-play-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.5 6.5v11l9-5.5-9-5.5Z"/></svg></span><span>${selected.missing ? t('文件不可用') : t('开始放映…')}</span>`;
        if (!selected.missing) startBtn.onclick = () => this.play(selected, playableQueue);
        ticketMain.append(startBtn);

        const manageRow = document.createElement('div');
        manageRow.className = 'cinema-ticket-manage';
        const renameBtn = document.createElement('button');
        renameBtn.type = 'button';
        renameBtn.textContent = t('重命名');
        renameBtn.onclick = () => {
          renameDialog(t('重命名视频'), selected.name, async nextName => {
            const updated = await this.api.rename(selected.id, nextName);
            this.changed(updated);
          });
        };
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.textContent = t('移除视频');
        removeBtn.onclick = () => {
          removeVideoDialog(selected.name, async () => {
            purgeVideoThumbnail(selected.id);
            const updated = await this.api.removeVideo(selected.id);
            this.changed(updated);
          });
        };
        manageRow.append(renameBtn);
        if (selected.missing) {
          const relinkBtn = document.createElement('button');
          relinkBtn.type = 'button';
          relinkBtn.textContent = t('重新定位');
          relinkBtn.onclick = async () => {
            relinkBtn.disabled = true;
            try {
              const updated = await this.api.relink(selected.id);
              this.changed(updated);
            } catch (error) {
              this.report((error as Error).message);
              relinkBtn.disabled = false;
            }
          };
          manageRow.append(relinkBtn);
        }
        manageRow.append(removeBtn);
        ticketMain.append(manageRow);
      } else {
        const importTicketBtn = document.createElement('button');
        importTicketBtn.type = 'button';
        importTicketBtn.className = 'cinema-ticket-play';
        importTicketBtn.innerHTML = `<span class="cinema-ticket-play-icon" aria-hidden="true">+</span><span>${t('导入本地视频')}</span>`;
        importTicketBtn.onclick = this.importVideo;
        ticketMain.append(importTicketBtn);
      }

      const ticketStub = document.createElement('div');
      ticketStub.className = 'cinema-ticket-stub';
      ticketStub.setAttribute('aria-hidden', 'true');
      ticketStub.innerHTML = `${barcodeSvg()}<span class="cinema-admit">ADMIT ONE</span>`;

      ticket.append(ticketMain, ticketStub);
      stage.append(hallSign, screenCol, ticket);
      body.append(stage);

      // 2B. 底部 35mm 胶片卷（上下齿孔 + 胶片帧横向滚动 + 末尾「+ 导入视频」空帧 + 胶片边码）
      const filmstrip = document.createElement('section');
      filmstrip.className = 'cinema-filmstrip';
      filmstrip.setAttribute('aria-label', t('影片胶片列表'));

      const perfTop = document.createElement('div');
      perfTop.className = 'cinema-perforation';
      perfTop.setAttribute('aria-hidden', 'true');

      const track = document.createElement('div');
      track.className = 'cinema-film-track';

      items.forEach((item, idx) => {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'cinema-film-frame';
        if (item.id === selected?.id) cell.classList.add('is-active');
        cell.setAttribute('aria-current', item.id === selected?.id ? 'true' : 'false');

        const thumbBox = document.createElement('div');
        thumbBox.className = 'cinema-film-thumb';
        const fallback = document.createElement('span');
        fallback.className = 'cinema-film-fallback';
        fallback.textContent = item.missing ? t('文件不可用') : '';
        const img = document.createElement('img');
        img.alt = '';
        img.decoding = 'async';
        this.bindThumbnail(img, fallback, item);
        thumbBox.append(fallback, img);

        const caption = document.createElement('div');
        caption.className = 'cinema-film-label';
        const { title: shortTitle } = splitVideoTitle(item.name);
        caption.innerHTML = `<em>No.${String(idx + 1).padStart(2, '0')}</em><span></span>`;
        caption.querySelector('span')!.textContent = shortTitle;
        if (item.selfMade) {
          const tag = document.createElement('b');
          tag.className = 'cinema-film-self';
          tag.textContent = t('自制');
          caption.append(tag);
        }

        cell.append(thumbBox, caption);
        cell.onclick = () => {
          if (this.selectedId === item.id) {
            if (!item.missing) this.play(item, playableQueue);
          } else {
            this.selectedId = item.id;
            draw();
          }
        };
        cell.ondblclick = () => {
          if (!item.missing) this.play(item, playableQueue);
        };
        track.append(cell);
      });

      // 胶片卷末尾的「+ 导入视频」空帧
      const addFrame = document.createElement('button');
      addFrame.type = 'button';
      addFrame.className = 'cinema-film-frame is-add';
      addFrame.innerHTML = `<div class="cinema-film-thumb is-add-box"><span class="cinema-add-plus" aria-hidden="true">+</span></div><div class="cinema-film-label"><span>${t('导入视频')}</span></div>`;
      addFrame.onclick = this.importVideo;
      track.append(addFrame);

      const edgeCode = document.createElement('div');
      edgeCode.className = 'cinema-edge-code';
      edgeCode.setAttribute('aria-hidden', 'true');
      edgeCode.textContent = 'YORUSHIKA   ▶ 1   ▶ 1A   ▶ 2   ▶ 2A   ▶ 3   ▶ 3A   ▶ 4   ▶ 4A   ▶ 5   ▶ 5A';

      const perfBottom = document.createElement('div');
      perfBottom.className = 'cinema-perforation';
      perfBottom.setAttribute('aria-hidden', 'true');

      filmstrip.append(perfTop, track, edgeCode, perfBottom);
      body.append(filmstrip);
      if(this.playBilibili){const online=document.createElement('section');online.className='bili-library-section';body.append(online);void mountBilibiliVideoList(online,activeCategory,this.query,this.playBilibili);}
    };

    search.oninput = () => {
      this.query = search.value;
      draw();
    };
    draw();
  }
}
