import { openMultiPlatformPlaylistImport } from './multi-playlist-import.js';
import { OFFICIAL_MARK_DATA_URL, isOfficialMarkSrc } from '../shell/official-mark.js';
import {mountLikedTracks, savedTrackLabel} from './liked-tracks.js';
import { playlistSort, setPlaylistSort, type PlaylistSort } from './playlist-sort.js';
import { previewPlaylistCover } from './playlist-cover-preview.js';
import { editPlaylistDescription } from './playlist-description-dialog.js';
import { formatText, interfaceLanguage, t } from '../localization/i18n.js';
import { choosePlaylistSongs } from './playlist-add-dialog.js';
import { playlistSongMenu } from './playlist-song-menu.js';
import { enhanceSelect } from '../components/soft-select.js';
import { renameDialog } from '../components/rename-dialog.js';
import { choosePlaylistCover } from './playlist-cover-editor.js';
import type { CollectionApi, Playlist } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';

type PlaylistViewMode = 'books' | 'spines';

const VIEW_MODE_KEY = 'playlists-view-mode';
const SHELF_ORDER_KEY = 'playlists-shelf-order';
const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

/** 将曲目数量格式化为更具书册气质的表述；英语与日语模式下使用阿拉伯数字。 */
function formatBookCount(count: number): string {
  if (count <= 0) return t('尚未收录');
  if (interfaceLanguage().startsWith('en') || interfaceLanguage().startsWith('ja')) {
    return formatText('{1} 首', count);
  }
  if (count <= 10) return `${CN_DIGITS[count]}${t('首')}`;
  return formatText('{1} 首', count);
}

/** 仅在存在真实创建时间戳时格式化为 YYYY/MM/DD，缺失时返回空串不占位。 */
function formatColophonDate(createdAt?: number | string | null): string {
  if (!createdAt) return '';
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

/** 确保文档中存在水彩墨迹 SVG 滤镜，供空白原稿墨点与新建落墨动画复用。 */
function ensurePlaylistInkFilter(): void {
  if (typeof document === 'undefined' || document.getElementById('playlist-ink-bleed-filter')) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'playlist-ink-bleed-filter';
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none;overflow:hidden';
  svg.innerHTML =
    '<defs><filter id="playlist-ink-bleed" x="-25%" y="-25%" width="150%" height="150%"><feTurbulence type="fractalNoise" baseFrequency="0.065" numOctaves="3" seed="7" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
  document.body.append(svg);
}

/** 读取用户在书架中手动拖拽保存的歌单陈列顺序。 */
function readShelfOrder(): string[] {
  try {
    const raw = localStorage.getItem(SHELF_ORDER_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

/** 保存书架手动拖拽顺序。 */
function writeShelfOrder(ids: string[]): void {
  try {
    localStorage.setItem(SHELF_ORDER_KEY, JSON.stringify(ids));
  } catch {
    // 忽略受限环境存储异常
  }
}

/** 清洗曲目显示名（去掉常见歌手前缀与扩展名，适合书签预览与手抄目录）。 */
function shortTrackTitle(raw: string): string {
  const split = raw.indexOf(' - ');
  const base = split > 0 ? raw.slice(split + 3) : raw;
  return base.replace(/\.[^.]+$/, '').trim() || raw;
}

export class PlaylistsView {
  private playlists: Playlist[] = [];
  private active = '';
  private editing = false;
  private viewMode: PlaylistViewMode = 'books';
  private searchQuery = '';
  private creating = false;
  private selectedSpineId = '';
  private justCreatedId = '';
  private dragSourceId = '';
  /** 缓存首曲异步拉取到的封面图，避免重复请求并支持书腰动态切换。 */
  private inferredCovers = new Map<string, string>();
  /** 监听外部（如播放栏/曲目菜单）加入歌单后的实时刷新句柄，避免重复绑定或泄漏。 */
  private cleanupPlaylistSync?: () => void;

  constructor(
    private api: CollectionApi,
    private report: (message: string) => void,
    private play: (item: MediaRecord, queue: MediaRecord[]) => void,
  ) {
    try {
      const saved = localStorage.getItem(VIEW_MODE_KEY);
      if (saved === 'books' || saved === 'spines') this.viewMode = saved;
    } catch {
      // 忽略存储读取失败
    }
  }

  async mount(container: HTMLElement, records: MediaRecord[]) {
    this.cleanupPlaylistSync?.();
    const onChanged = () => {
      if (!container.isConnected) {
        this.cleanupPlaylistSync?.();
        return;
      }
      void this.api
        .playlists()
        .then(lists => {
          this.playlists = lists;
          if (container.isConnected) this.render(container, records);
        })
        .catch(() => {});
    };
    window.addEventListener('playlists-changed', onChanged);
    this.cleanupPlaylistSync = () => {
      window.removeEventListener('playlists-changed', onChanged);
      this.cleanupPlaylistSync = undefined;
    };
    try {
      this.playlists = await this.api.playlists();
      if (container.isConnected) this.render(container, records);
    } catch (error) {
      this.report((error as Error).message);
    }
  }

  /** 按本地手动摆书顺序排列歌单列表，新创建的书自动排在末尾。 */
  private orderedPlaylists(): Playlist[] {
    const order = readShelfOrder();
    if (!order.length) return [...this.playlists];
    const rank = new Map(order.map((id, i) => [id, i]));
    return [...this.playlists].sort((a, b) => {
      const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }

  /** 按当前检索词过滤歌单（支持按书册名称或收录曲目名检索）。 */
  private filteredPlaylists(records: MediaRecord[]): Playlist[] {
    const ordered = this.orderedPlaylists();
    const q = this.searchQuery.trim().toLowerCase();
    if (!q) return ordered;
    const recordMap = new Map(records.map(r => [r.id, r]));
    return ordered.filter(pl => {
      if (pl.name.toLowerCase().includes(q)) return true;
      if (pl.description?.toLowerCase().includes(q)) return true;
      const online = new Map((pl.onlineTracks ?? []).map(r => [r.id, r]));
      return pl.mediaIds.some(id => (recordMap.get(id)?.name ?? online.get(id)?.name ?? '').toLowerCase().includes(q));
    });
  }

  /** 解析歌单中实际存在的曲目记录列表。 */
  private playlistTracks(playlist: Playlist, records: MediaRecord[]): MediaRecord[] {
    const map = new Map([...records, ...(playlist.onlineTracks ?? [])].map(r => [r.id, r]));
    return playlist.mediaIds.map(id => map.get(id)).filter((r): r is MediaRecord => Boolean(r));
  }

  /** 获取歌单当前可用的封面 URL（优先用户自设封面，其次首曲封面缓存）。 */
  private resolveCover(playlist: Playlist): string {
    return playlist.cover || this.inferredCovers.get(playlist.id) || '';
  }

  private render(container: HTMLElement, records: MediaRecord[]) {
    ensurePlaylistInkFilter();
    container.replaceChildren();
    const current = this.playlists.find(p => p.id === this.active);

    if (!current) {
      this.active = '';
      this.renderShelf(container, records);
      return;
    }

    this.renderDetail(container, current, records);
  }

  /** 渲染文学书册歌单列表页（含「书册陈列」与「书脊书架」双视图）。 */
  private renderShelf(container: HTMLElement, records: MediaRecord[]) {
    const root = document.createElement('div');
    root.className = 'pl-anthology';

    // 顶部编辑式页眉：克制留白、底线搜索、直角视图切换，不再堆叠表单条
    const masthead = document.createElement('header');
    masthead.className = 'pl-masthead';

    const left = document.createElement('div');
    left.className = 'pl-masthead-left';
    const kicker = document.createElement('div');
    kicker.className = 'pl-kicker';
    kicker.textContent = `PERSONAL ANTHOLOGY · ${t('私藏选集')}`;
    const titleRow = document.createElement('div');
    titleRow.className = 'pl-title-row';
    const heading = document.createElement('h1');
    heading.textContent = t('我的歌单');
    const totalCount = document.createElement('span');
    totalCount.className = 'pl-total-count';
    const useCnDigits = !interfaceLanguage().startsWith('en') && !interfaceLanguage().startsWith('ja');
    totalCount.textContent = this.playlists.length
      ? `${t('共')} ${useCnDigits && this.playlists.length <= 10 ? CN_DIGITS[this.playlists.length] : this.playlists.length} ${t('册')}`
      : t('尚未编册');
    titleRow.append(heading, totalCount);
    left.append(kicker, titleRow);

    const tools = document.createElement('div');
    tools.className = 'pl-masthead-tools';

    const searchWrap = document.createElement('div');
    searchWrap.className = 'pl-search-field';
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.value = this.searchQuery;
    searchInput.placeholder = t('检索书册或收录曲目…');
    searchInput.setAttribute('aria-label', t('检索歌单'));
    searchWrap.append(searchInput);

    const segmented = document.createElement('div');
    segmented.className = 'pl-view-switch';
    segmented.setAttribute('role', 'group');
    segmented.setAttribute('aria-label', t('歌单展示视图'));

    const booksBtn = document.createElement('button');
    booksBtn.type = 'button';
    booksBtn.textContent = t('书册');
    booksBtn.setAttribute('aria-pressed', String(this.viewMode === 'books'));

    const spinesBtn = document.createElement('button');
    spinesBtn.type = 'button';
    spinesBtn.textContent = t('书脊');
    spinesBtn.setAttribute('aria-pressed', String(this.viewMode === 'spines'));

    segmented.append(booksBtn, spinesBtn);
    const importLink = document.createElement('button');
    importLink.type = 'button';
    importLink.className = 'quiet';
    importLink.textContent = t('导入歌单链接');
    importLink.onclick = () =>
      openMultiPlatformPlaylistImport({
        api: this.api,
        records,
        notify: this.report,
        onImported: async () => {
          this.playlists = await this.api.playlists();
          this.render(container, records);
        },
      });
    tools.append(searchWrap, segmented, importLink);
    masthead.append(left, tools);
    root.append(masthead);
    mountLikedTracks(root, this.api, records, this.play, this.report);

    const stage = document.createElement('div');
    stage.className = 'pl-stage';
    root.append(stage);

    const repaintStage = () => {
      stage.replaceChildren();
      const filtered = this.filteredPlaylists(records);
      booksBtn.setAttribute('aria-pressed', String(this.viewMode === 'books'));
      spinesBtn.setAttribute('aria-pressed', String(this.viewMode === 'spines'));
      if (this.viewMode === 'books') {
        this.renderBooksGrid(stage, filtered, container, records, repaintStage);
      } else {
        this.renderSpinesStage(stage, filtered, container, records, repaintStage);
      }
    };

    searchInput.oninput = () => {
      this.searchQuery = searchInput.value;
      repaintStage();
    };
    booksBtn.onclick = () => {
      if (this.viewMode === 'books') return;
      this.viewMode = 'books';
      try { localStorage.setItem(VIEW_MODE_KEY, 'books'); } catch {}
      repaintStage();
    };
    spinesBtn.onclick = () => {
      if (this.viewMode === 'spines') return;
      this.viewMode = 'spines';
      this.creating = false;
      try { localStorage.setItem(VIEW_MODE_KEY, 'spines'); } catch {}
      repaintStage();
    };

    repaintStage();
    container.append(root);
  }

  /** 渲染「书册陈列」网格：有封面安日式书腰（印用户命名），无封面呈现原稿文库本。 */
  private renderBooksGrid(
    stage: HTMLElement,
    list: Playlist[],
    container: HTMLElement,
    records: MediaRecord[],
    repaintStage: () => void,
  ) {
    const grid = document.createElement('div');
    grid.className = 'pl-books-grid';

    list.forEach((playlist, index) => {
      const tracks = this.playlistTracks(playlist, records);
      const coverUrl = this.resolveCover(playlist);
      const book = document.createElement('article');
      book.className = 'pl-book-item' + (playlist.id === this.justCreatedId ? ' is-just-created' : '');
      book.tabIndex = 0;
      book.draggable = !this.searchQuery.trim();
      book.dataset.playlistId = playlist.id;

      const coverEl = document.createElement('div');
      coverEl.className = 'pl-book-cover' + (coverUrl ? ' has-cover' : ' is-manuscript');

      const no = document.createElement('span');
      no.className = 'pl-book-no';
      no.textContent = `No.${String(index + 1).padStart(2, '0')}`;

      const mountCoverContent = (url: string) => {
        coverEl.replaceChildren();
        coverEl.classList.toggle('has-cover', Boolean(url));
        coverEl.classList.toggle('is-manuscript', !url);

        if (url) {
          // 有封面的书：素面精装书壳 + 中央小方格装帧画框（不铺满整本）+ 右上角竖排题签 + 底部日式书腰
          const frame = document.createElement('div');
          frame.className = 'pl-book-inset-frame';
          const img = document.createElement('img');
          img.className = 'pl-book-art';
          img.src = url;
          img.alt = playlist.name;
          const veil = document.createElement('div');
          veil.className = 'pl-book-veil';
          frame.append(img, veil);
          coverEl.append(frame, no);

          const trimmedName = playlist.name.trim();
          const trimmedDesc = (playlist.description || '').trim();
          // 右上角竖排题签（延续图 2 风格）
          if (trimmedName) {
            const slip = document.createElement('div');
            slip.className = 'pl-book-slip';
            const slipTitle = document.createElement('span');
            slipTitle.className = 'pl-book-slip-title';
            slipTitle.textContent = trimmedName;
            slip.append(slipTitle);
            coverEl.append(slip);
          }
          // 底部日式书腰：印用户命名与简介（无简介则只印命名，无命名则不写）
          if (trimmedName) {
            const obi = document.createElement('div');
            obi.className = 'pl-book-obi';
            const obiTitle = document.createElement('strong');
            obiTitle.className = 'pl-book-obi-title';
            obiTitle.textContent = trimmedName;
            obi.append(obiTitle);
            if (trimmedDesc) {
              const obiSub = document.createElement('span');
              obiSub.className = 'pl-book-obi-sub';
              obiSub.textContent = trimmedDesc.split(/\r?\n/)[0];
              obi.append(obiSub);
            }
            coverEl.append(obi);
          }
        } else {
          // 没有封面的书：日式原稿方格文库本 + 右上角竖排题签；0 首落一滴墨，有歌则呈手抄目录页
          const paper = document.createElement('div');
          paper.className = 'pl-book-manuscript';
          if (tracks.length === 0) {
            paper.innerHTML = `<div class="pl-ink-mark"><svg class="pl-ink-dot" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="var(--pl-ink-halo)"/><circle cx="32" cy="32" r="14" fill="var(--accent)"/><circle cx="50" cy="18" r="3" fill="var(--accent)"/></svg><span class="pl-ink-caption">${t('墨点未落')}</span></div>`;
          } else {
            const ledger = document.createElement('div');
            ledger.className = 'pl-manuscript-ledger';
            const stamp = document.createElement('span');
            stamp.className = 'pl-manuscript-seal';
            stamp.textContent = formatBookCount(tracks.length);
            const ul = document.createElement('ul');
            ul.className = 'pl-manuscript-lines';
            for (const [ti, tr] of tracks.slice(0, 4).entries()) {
              const li = document.createElement('li');
              li.textContent = `${String(ti + 1).padStart(2, '0')} · ${shortTrackTitle(tr.name)}`;
              ul.append(li);
            }
            ledger.append(stamp, ul);
            paper.append(ledger);
          }
          coverEl.append(paper, no);

          if (playlist.name.trim()) {
            const slip = document.createElement('div');
            slip.className = 'pl-book-slip';
            const slipTitle = document.createElement('span');
            slipTitle.className = 'pl-book-slip-title';
            slipTitle.textContent = playlist.name.trim();
            slip.append(slipTitle);
            coverEl.append(slip);
          }
        }

        // 悬停抽出的底部前 3 首预览书签，不用点进去即可知晓收录曲目
        const ribbon = document.createElement('div');
        ribbon.className = 'pl-book-preview';
        const label = document.createElement('div');
        label.className = 'pl-preview-label';
        label.textContent = tracks.length ? t('收录预览') : t('空白原稿');
        const ul = document.createElement('ul');
        ul.className = 'pl-preview-tracks';
        if (tracks.length) {
          for (const [ti, tr] of tracks.slice(0, 3).entries()) {
            const li = document.createElement('li');
            const idxSpan = document.createElement('span');
            idxSpan.textContent = `0${ti + 1}`;
            li.append(idxSpan, document.createTextNode(shortTrackTitle(tr.name)));
            ul.append(li);
          }
        } else {
          const li = document.createElement('li');
          li.textContent = t('点击翻开并收录第一首歌');
          ul.append(li);
        }
        ribbon.append(label, ul);
        coverEl.append(ribbon);
      };

      mountCoverContent(coverUrl);

      // 若用户未主动设置封面，不强行用曲目封面覆盖无封面设计；仅当已有显式 playlist.cover 时才作为有封面装帧书腰

      // 书册下方版权页元数据：只展示真实信息，彻底省略「创建时间未知」
      const meta = document.createElement('div');
      meta.className = 'pl-book-meta';
      const metaTop = document.createElement('div');
      metaTop.className = 'pl-book-meta-top';
      const nameEl = document.createElement('strong');
      nameEl.className = 'pl-book-name';
      nameEl.textContent = playlist.name;
      const countEl = document.createElement('span');
      countEl.className = 'pl-book-count';
      countEl.textContent = formatBookCount(playlist.mediaIds.length);
      metaTop.append(nameEl, countEl);
      meta.append(metaTop);

      const dateStr = formatColophonDate(playlist.createdAt);
      if (dateStr) {
        const dateEl = document.createElement('span');
        dateEl.className = 'pl-book-date';
        dateEl.textContent = dateStr;
        meta.append(dateEl);
      }

      book.append(coverEl, meta);

      const openBook = () => {
        this.active = playlist.id;
        this.render(container, records);
      };
      book.onclick = openBook;
      book.onkeydown = event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openBook();
        }
      };

      // 支持拖动书册调整书架顺序
      book.ondragstart = () => {
        this.dragSourceId = playlist.id;
        book.classList.add('is-dragging');
      };
      book.ondragend = () => {
        this.dragSourceId = '';
        book.classList.remove('is-dragging');
        grid.querySelectorAll('.is-drag-over').forEach(el => el.classList.remove('is-drag-over'));
      };
      book.ondragover = event => {
        if (!this.dragSourceId || this.dragSourceId === playlist.id) return;
        event.preventDefault();
        book.classList.add('is-drag-over');
      };
      book.ondragleave = () => book.classList.remove('is-drag-over');
      book.ondrop = event => {
        event.preventDefault();
        book.classList.remove('is-drag-over');
        if (!this.dragSourceId || this.dragSourceId === playlist.id) return;
        const ids = this.orderedPlaylists().map(p => p.id);
        const from = ids.indexOf(this.dragSourceId);
        const to = ids.indexOf(playlist.id);
        if (from < 0 || to < 0) return;
        const [moved] = ids.splice(from, 1);
        ids.splice(to, 0, moved);
        writeShelfOrder(ids);
        repaintStage();
      };

      grid.append(book);
    });

    // 书架末尾虚线空白书：「＋ 新编一册」，点击原地展开稿纸拟题并落墨成册
    const creatorWrap = document.createElement('div');
    creatorWrap.className = 'pl-book-create';
    const creatorShell = document.createElement('div');
    creatorShell.className = 'pl-book-create-shell' + (this.creating ? ' is-editing' : '');

    if (!this.creating) {
      creatorShell.tabIndex = 0;
      creatorShell.setAttribute('role', 'button');
      creatorShell.setAttribute('aria-label', t('创建歌单'));
      creatorShell.innerHTML = `<span class="pl-create-plus">＋</span><span class="pl-create-label">${t('新编一册')}</span><span class="pl-create-sub">${t('点击展开原稿拟题')}</span>`;
      const beginCreate = () => {
        this.creating = true;
        repaintStage();
        stage.querySelector<HTMLInputElement>('.pl-create-title-input')?.focus();
      };
      creatorShell.onclick = beginCreate;
      creatorShell.onkeydown = event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          beginCreate();
        }
      };
    } else {
      const form = document.createElement('form');
      form.className = 'pl-create-form';

      const field1 = document.createElement('div');
      const lbl1 = document.createElement('label');
      lbl1.textContent = t('书册命名');
      const titleInput = document.createElement('input');
      titleInput.type = 'text';
      titleInput.className = 'pl-create-title-input';
      titleInput.maxLength = 80;
      titleInput.required = true;
      titleInput.placeholder = t('新歌单名称');
      titleInput.setAttribute('aria-label', t('新歌单名称'));
      field1.append(lbl1, titleInput);

      const field2 = document.createElement('div');
      const lbl2 = document.createElement('label');
      lbl2.textContent = t('扉页短记（可选）');
      const descInput = document.createElement('textarea');
      descInput.rows = 3;
      descInput.placeholder = t('记下编选这一册时的心境…');
      field2.append(lbl2, descInput);

      const btnRow = document.createElement('div');
      btnRow.className = 'pl-create-actions';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'pl-btn-mini';
      cancelBtn.textContent = t('取消');
      cancelBtn.onclick = () => {
        this.creating = false;
        repaintStage();
      };
      const submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.className = 'pl-btn-mini is-primary';
      submitBtn.textContent = t('落墨成册');
      btnRow.append(cancelBtn, submitBtn);

      form.append(field1, field2, btnRow);
      form.onsubmit = async event => {
        event.preventDefault();
        const name = titleInput.value.trim();
        if (!name) return;
        submitBtn.disabled = true;
        // 落墨晕染视觉反馈
        const bloom = document.createElement('div');
        bloom.className = 'pl-ink-bloom';
        bloom.innerHTML =
          '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="34" fill="var(--pl-ink-halo)"/><circle cx="50" cy="50" r="22" fill="var(--accent)"/></svg>';
        creatorShell.append(bloom);
        try {
          let updated = await this.api.createPlaylist(name);
          const created = updated.at(-1);
          const desc = descInput.value.trim();
          if (created && desc) {
            updated = await this.api.setPlaylistDescription(created.id, desc);
          }
          this.playlists = updated;
          this.justCreatedId = created?.id ?? '';
          this.creating = false;
          setTimeout(() => {
            if (container.isConnected) this.render(container, records);
            setTimeout(() => { this.justCreatedId = ''; }, 700);
          }, 260);
        } catch (error) {
          bloom.remove();
          submitBtn.disabled = false;
          this.report((error as Error).message);
        }
      };

      creatorShell.append(form);
    }

    creatorWrap.append(creatorShell);
    grid.append(creatorWrap);
    stage.append(grid);

    if (!this.playlists.length) {
      const hint = document.createElement('p');
      hint.className = 'pl-empty-hint';
      hint.textContent = t('点击「新编一册」创建歌单后，可勾选多首音乐一次加入。同一首音乐可以放进多个歌单。');
      stage.append(hint);
    } else if (!list.length && this.searchQuery.trim()) {
      const noMatch = document.createElement('p');
      noMatch.className = 'pl-empty-hint';
      noMatch.textContent = t('未找到与检索词匹配的书册或曲目。');
      stage.append(noMatch);
    }
  }

  /** 渲染「书脊书架」视图：立式竖排书脊 + 右侧抽出阅读台。 */
  private renderSpinesStage(
    stage: HTMLElement,
    list: Playlist[],
    container: HTMLElement,
    records: MediaRecord[],
    repaintStage: () => void,
  ) {
    const wrap = document.createElement('div');
    wrap.className = 'pl-spines-stage';

    const shelf = document.createElement('div');
    shelf.className = 'pl-shelf-row';

    if (list.length && !list.some(p => p.id === this.selectedSpineId)) {
      this.selectedSpineId = list[0].id;
    }

    list.forEach((playlist, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pl-spine-book';
      const width = Math.min(82, 52 + Math.min(playlist.mediaIds.length, 8) * 4);
      const height = 286 + ((i * 29) % 54);
      btn.style.width = `${width}px`;
      btn.style.height = `${height}px`;
      btn.setAttribute('aria-selected', String(playlist.id === this.selectedSpineId));

      const no = document.createElement('span');
      no.className = 'pl-spine-no';
      no.textContent = String(i + 1).padStart(2, '0');
      const title = document.createElement('span');
      title.className = 'pl-spine-title';
      title.textContent = playlist.name;
      const count = document.createElement('span');
      count.className = 'pl-spine-count';
      count.textContent = playlist.mediaIds.length ? `${playlist.mediaIds.length}${t('首')}` : t('空');

      btn.append(no, title, count);
      btn.onclick = () => {
        this.selectedSpineId = playlist.id;
        repaintStage();
      };
      btn.ondblclick = () => {
        this.active = playlist.id;
        this.render(container, records);
      };
      shelf.append(btn);
    });

    const addSpine = document.createElement('button');
    addSpine.type = 'button';
    addSpine.className = 'pl-spine-add';
    addSpine.innerHTML = `<strong>＋</strong><span>${t('新编一册')}</span>`;
    addSpine.onclick = () => {
      this.viewMode = 'books';
      this.creating = true;
      try { localStorage.setItem(VIEW_MODE_KEY, 'books'); } catch {}
      repaintStage();
      stage.querySelector<HTMLInputElement>('.pl-create-title-input')?.focus();
    };
    shelf.append(addSpine);

    // 右侧阅读台
    const inspector = document.createElement('aside');
    inspector.className = 'pl-spine-inspector';
    const active = list.find(p => p.id === this.selectedSpineId);

    if (!active) {
      const p = document.createElement('p');
      p.className = 'pl-inspector-desc';
      p.textContent = this.playlists.length ? t('未找到匹配的书册。') : t('点击左侧「新编一册」开始建立你的第一本歌单。');
      inspector.append(p);
    } else {
      const tracks = this.playlistTracks(active, records);
      const coverBox = document.createElement('div');
      coverBox.className = 'pl-inspector-cover';
      if (active.cover) {
        const img = document.createElement('img');
        img.src = active.cover;
        img.alt = active.name;
        coverBox.append(img);
        if (active.name.trim()) {
          const obi = document.createElement('div');
          obi.className = 'pl-book-obi is-compact';
          const obiTitle = document.createElement('strong');
          obiTitle.className = 'pl-book-obi-title';
          obiTitle.textContent = active.name.trim();
          obi.append(obiTitle);
          coverBox.append(obi);
        }
      } else {
        const emptyPaper = document.createElement('div');
        emptyPaper.className = 'pl-book-manuscript';
        emptyPaper.innerHTML = `<div class="pl-ink-mark"><svg class="pl-ink-dot" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="var(--pl-ink-halo)"/><circle cx="32" cy="32" r="14" fill="var(--accent)"/></svg><span class="pl-ink-caption">${tracks.length ? formatBookCount(tracks.length) : t('墨点未落')}</span></div>`;
        coverBox.append(emptyPaper);
      }

      const metaKicker = document.createElement('div');
      metaKicker.className = 'pl-kicker';
      const dateStr = formatColophonDate(active.createdAt);
      metaKicker.textContent = formatBookCount(active.mediaIds.length) + (dateStr ? ` · ${dateStr}` : '');

      const titleEl = document.createElement('h2');
      titleEl.className = 'pl-inspector-title';
      titleEl.textContent = active.name;

      inspector.append(coverBox, metaKicker, titleEl);

      if (active.description?.trim()) {
        const desc = document.createElement('p');
        desc.className = 'pl-inspector-desc';
        desc.textContent = active.description.trim();
        inspector.append(desc);
      }

      const ul = document.createElement('ul');
      ul.className = 'pl-inspector-list';
      if (tracks.length) {
        for (const [idx, tr] of tracks.slice(0, 5).entries()) {
          const li = document.createElement('li');
          li.textContent = `${String(idx + 1).padStart(2, '0')} · ${shortTrackTitle(tr.name)}`;
          ul.append(li);
        }
      } else {
        const li = document.createElement('li');
        li.className = 'is-muted';
        li.textContent = t('暂未收录曲目');
        ul.append(li);
      }
      inspector.append(ul);

      const actionRow = document.createElement('div');
      actionRow.className = 'pl-inspector-actions';
      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'pl-btn-mini is-primary';
      openBtn.textContent = `${t('翻开整册目录')} →`;
      openBtn.onclick = () => {
        this.active = active.id;
        this.render(container, records);
      };
      actionRow.append(openBtn);

      if (tracks.length) {
        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'pl-btn-mini';
        playBtn.textContent = t('顺序播放');
        playBtn.onclick = () => this.play(tracks[0], tracks);
        actionRow.append(playBtn);
      }
      if (this.api.deletePlaylist) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'pl-btn-mini pl-delete-btn';
        delBtn.textContent = t('删除歌单');
        delBtn.onclick = () => this.confirmDeletePlaylist(active, container, records);
        actionRow.append(delBtn);
      }
      inspector.append(actionRow);
    }

    wrap.append(shelf, inspector);
    stage.append(wrap);
  }

  /** 弹窗二次确认后删除歌单（仅删除歌单目录，不会移除本机音频文件）。 */
  private confirmDeletePlaylist(playlist: Playlist, container: HTMLElement, records: MediaRecord[]) {
    if (!this.api.deletePlaylist) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'edit-dialog pl-delete-dialog';

    const title = document.createElement('h2');
    title.textContent = t('删除歌单');

    const nameEl = document.createElement('strong');
    nameEl.textContent = playlist.name;

    const desc = document.createElement('p');
    desc.textContent = t('此操作仅移除歌单目录，不会删除本机音频文件。');

    const actions = document.createElement('div');
    actions.className = 'actions';

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'quiet';
    cancel.textContent = t('取消');
    cancel.onclick = () => dialog.close();

    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'primary';
    confirm.textContent = t('确认删除');
    confirm.onclick = async () => {
      confirm.disabled = true;
      try {
        this.playlists = await this.api.deletePlaylist!(playlist.id);
        this.inferredCovers.delete(playlist.id);
        if (this.active === playlist.id) {
          this.active = '';
          this.editing = false;
        }
        if (this.selectedSpineId === playlist.id) {
          this.selectedSpineId = '';
        }
        dialog.close();
        this.report(formatText('已删除歌单「{1}」', playlist.name));
        this.render(container, records);
      } catch (error) {
        confirm.disabled = false;
        this.report((error as Error).message);
      }
    };

    actions.append(confirm, cancel);
    dialog.append(title, nameEl, desc, actions);
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  /** 渲染歌单详情页（完整保留播放、封面更换、简介编辑、排序与歌曲管理）。 */
  private renderDetail(container: HTMLElement, playlist: Playlist, records: MediaRecord[]) {
    const heading = document.createElement('h1');
    heading.textContent = playlist.name;
    container.append(heading);

    const back = document.createElement('button');
    back.className = 'quiet';
    back.textContent = t('返回歌单列表');
    back.onclick = () => {
      this.editing = false;
      this.active = '';
      this.render(container, records);
    };
    const top = document.createElement('div');
    top.className = 'playlist-detail-top';
    top.append(back);
    container.append(top);

    const detail = document.createElement('div');
    detail.className = 'playlist-detail-intro';
    const coverButton = document.createElement('button');
    coverButton.type = 'button';
    coverButton.className = 'playlist-cover-button';
    coverButton.setAttribute('aria-label', t('查看歌单封面'));
    const cover = document.createElement('img');
    const customCover = playlist.cover || '';
    cover.className = 'playlist-detail-cover' + (customCover ? '' : ' is-official-mark');
    cover.src = customCover || OFFICIAL_MARK_DATA_URL;
    cover.alt = formatText('{1} 封面', playlist.name);
    // 自定义封面异常时也安全回退到乐队 LOGO，避免出现破图图标
    cover.onerror = () => {
      if (isOfficialMarkSrc(cover.src)) return;
      cover.onerror = null;
      cover.src = OFFICIAL_MARK_DATA_URL;
      cover.classList.add('is-official-mark');
    };
    coverButton.append(cover);
    coverButton.onclick = () =>
      previewPlaylistCover(cover.src, playlist.name, () =>
        choosePlaylistCover(async image => {
          this.playlists = await this.api.setPlaylistCover(playlist.id, image);
          this.render(container, records);
        }),
      );
    detail.append(coverButton);

    const description = document.createElement('p');
    description.className = 'playlist-description';
    description.textContent = playlist.description || t('暂无歌单介绍');
    detail.append(description);
    container.append(detail);

    const queue = this.playlistTracks(playlist, records);
    const actions = document.createElement('div');
    actions.className = 'actions playlist-detail-actions';

    const play = document.createElement('button');
    play.className = 'primary';
    play.textContent = t('顺序播放');
    play.disabled = !queue.length;
    play.onclick = () => this.play(queue[0], queue);

    const rename = document.createElement('button');
    rename.className = 'quiet';
    rename.textContent = t('重命名歌单');
    rename.onclick = () =>
      renameDialog(t('重命名歌单'), playlist.name, async name => {
        this.playlists = await this.api.renamePlaylist(playlist.id, name);
        this.render(container, records);
      });

    const editDescription = document.createElement('button');
    editDescription.className = 'quiet';
    editDescription.textContent = playlist.description ? t('编辑歌单介绍') : t('添加歌单介绍');
    editDescription.onclick = () =>
      editPlaylistDescription(playlist.description, async value => {
        this.playlists = await this.api.setPlaylistDescription(playlist.id, value);
        this.render(container, records);
      });

    const add = document.createElement('button');
    add.className = 'quiet';
    add.textContent = t('添加歌曲');
    add.onclick = () =>
      choosePlaylistSongs(records, new Set(playlist.mediaIds), async ids => {
        this.playlists = await this.api.addToPlaylist(playlist.id, ids);
        setPlaylistSort(playlist.id, 'custom');
        this.render(container, records);
      });

    const manage = document.createElement('button');
    manage.className = 'quiet';
    manage.textContent = this.editing ? t('完成管理') : t('管理歌曲');
    manage.onclick = () => {
      this.editing = !this.editing;
      this.render(container, records);
    };

    actions.append(play, rename, editDescription, add, manage);
    if (this.api.deletePlaylist) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'quiet pl-delete-btn';
      del.textContent = t('删除歌单');
      del.onclick = () => this.confirmDeletePlaylist(playlist, container, records);
      actions.append(del);
    }
    if (playlist.createdAt) {
      const meta = document.createElement('p');
      meta.className = 'playlist-created-at';
      meta.textContent = t('创建于 ') + new Date(playlist.createdAt).toLocaleString();
      actions.append(meta);
    }
    container.append(actions);

    const toolbar = document.createElement('div');
    toolbar.className = 'playlist-sort-toolbar';
    const sortLabel = document.createElement('label');
    sortLabel.textContent = t('排序');
    const sort = document.createElement('select');
    sort.setAttribute('aria-label', t('歌单歌曲排序'));
    for (const [value, text] of [
      ['oldest', '从早到晚'],
      ['newest', '从晚到早'],
      ['custom', '自定义'],
    ]) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = t(text);
      sort.append(option);
    }
    sort.value = playlistSort(playlist.id);
    sort.onchange = () => {
      const mode = sort.value as PlaylistSort;
      if (mode === 'custom') {
        setPlaylistSort(playlist.id, mode);
        return;
      }
      const ids = sort.value === 'oldest' ? playlist.addedMediaIds : [...playlist.addedMediaIds].reverse();
      void this.api
        .reorderPlaylist(playlist.id, ids)
        .then(items => {
          setPlaylistSort(playlist.id, mode);
          this.playlists = items;
          this.render(container, records);
        })
        .catch(error => this.report((error as Error).message));
    };
    sortLabel.append(sort);
    toolbar.append(sortLabel);
    container.append(toolbar);
    enhanceSelect(sort);

    if (!playlist.mediaIds.length) {
      const empty = document.createElement('p');
      empty.textContent = t('歌单还是空的。点击“添加歌曲”选择本地音乐，或从播放栏将在线歌曲加入歌单。');
      container.append(empty);
      return;
    }

    const selected = new Set<string>();
    const remove = document.createElement('button');
    remove.className = 'quiet';
    remove.textContent = t('移出歌单');
    remove.disabled = true;
    if (this.editing) {
      remove.onclick = () => {
        remove.disabled = true;
        void this.api
          .removeFromPlaylist(playlist.id, [...selected])
          .then(items => {
            setPlaylistSort(playlist.id, 'custom');
            this.playlists = items;
            this.render(container, records);
          })
          .catch(error => {
            remove.disabled = false;
            this.report((error as Error).message);
          });
      };
      toolbar.append(remove);
    }

    const label = savedTrackLabel(queue);
    // 提前建立 O(1) 曲目查找表，并按批渐进挂载 DOM，避免千首歌单打开时主线程卡顿
    const recordMap = new Map<string, MediaRecord>();
    for (const rec of records) recordMap.set(rec.id, rec);
    for (const rec of playlist.onlineTracks ?? []) {
      if (!recordMap.has(rec.id)) recordMap.set(rec.id, rec);
    }

    const BATCH_SIZE = 100;
    let renderedCount = 0;

    const createTrackRow = (index: number, id: string): HTMLDivElement => {
      const item = recordMap.get(id);
      const title = item ? label(item) : t('歌曲记录不可用');
      const row = document.createElement('div');
      row.className = 'catalog-track playlist-track';
      if (this.editing) {
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.setAttribute('aria-label', t('选择歌曲') + ' ' + title);
        check.onchange = () => {
          if (check.checked) selected.add(id);
          else selected.delete(id);
          remove.disabled = !selected.size;
        };
        row.append(check);
      }
      const name = document.createElement('span');
      name.className = 'playlist-track-name';
      name.textContent = title;
      name.title = title;
      row.append(name);

      const rowActions = document.createElement('div');
      rowActions.className = 'catalog-track-actions';
      if (this.editing) {
        for (const [direction, text] of [
          [-1, '上移'],
          [1, '下移'],
        ] as const) {
          const move = document.createElement('button');
          move.className = 'quiet playlist-move';
          move.textContent = t(text);
          move.disabled = index + direction < 0 || index + direction >= playlist.mediaIds.length;
          move.onclick = () => {
            const ids = [...playlist.mediaIds];
            [ids[index], ids[index + direction]] = [ids[index + direction], ids[index]];
            void this.api
              .reorderPlaylist(playlist.id, ids)
              .then(items => {
                setPlaylistSort(playlist.id, 'custom');
                this.playlists = items;
                this.render(container, records);
              })
              .catch(error => this.report((error as Error).message));
          };
          rowActions.append(move);
        }
      }
      const button = document.createElement('button');
      button.className = 'quiet';
      button.textContent = !item ? t('文件不可用') : t('播放');
      button.disabled = !item;
      if (item) button.onclick = () => this.play(item, queue);
      rowActions.append(button);
      if (item?.kind === 'audio' && !/^(netease|qq|kugou):/.test(item.id)) rowActions.append(playlistSongMenu(this.api, item.id, this.report));
      row.append(rowActions);
      return row;
    };

    const listHost = document.createElement('div');
    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 'quiet';
    moreBtn.style.marginTop = '12px';

    let observer: IntersectionObserver | null = null;
    const appendNextBatch = () => {
      const end = Math.min(renderedCount + BATCH_SIZE, playlist.mediaIds.length);
      if (end <= renderedCount) return;
      const frag = document.createDocumentFragment();
      for (let i = renderedCount; i < end; i++) {
        frag.append(createTrackRow(i, playlist.mediaIds[i]));
      }
      listHost.append(frag);
      renderedCount = end;
      const remaining = playlist.mediaIds.length - renderedCount;
      if (remaining > 0) {
        moreBtn.textContent = formatText('加载更多曲目（剩余 {1} 首）', remaining);
        moreBtn.hidden = false;
      } else {
        moreBtn.remove();
        observer?.disconnect();
      }
    };

    moreBtn.onclick = appendNextBatch;
    container.append(listHost);
    appendNextBatch();
    if (renderedCount < playlist.mediaIds.length) {
      container.append(moreBtn);
      if (typeof IntersectionObserver !== 'undefined') {
        observer = new IntersectionObserver(
          entries => {
            if (entries.some(e => e.isIntersecting)) appendNextBatch();
          },
          { rootMargin: '240px' },
        );
        observer.observe(moreBtn);
      }
    }
  }
}
