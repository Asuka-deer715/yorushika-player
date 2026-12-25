import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import { mountWatchedFolders } from './watched-folders.js';
import { showMediaInfo } from '../playback/media-info-dialog.js';
import { playlistSongMenu } from '../playlists/playlist-song-menu.js';
import { normalize, releases, type Release } from '../catalog/catalog-data.js';
import { catalogMatches } from '../catalog/catalog-matching.js';
import { formatText, t } from '../localization/i18n.js';
import type { CollectionApi } from '../../shared/collection.js';
import type { MediaKind, MediaRecord } from '../../shared/library.js';

type StatusFilter = 'all' | 'ok' | 'missing';
type SortMode = 'default' | 'plays' | 'name';
type ProgressScope = 'band' | 'all';

export interface ImportsViewDeps {
  records: MediaRecord[];
  kind: MediaKind;
  query: string;
  currentTrackId: string | null;
  collection: CollectionApi;
  playCount: (id: string) => number;
  getPrefix: () => string;
  onChangeKind: (kind: MediaKind) => void;
  onChangeQuery: (query: string) => void;
  onImportFiles: (kind: MediaKind) => void;
  onImportFolder: (button: HTMLButtonElement) => void;
  onRefresh: () => void;
  onEditPrefix: () => void;
  onPlay: (item: MediaRecord, queue: MediaRecord[]) => void;
  onRename: (item: MediaRecord) => void;
  onRelink: (item: MediaRecord) => void;
  onRemove: (item: MediaRecord) => void;
  onBatchRemove: (items: MediaRecord[]) => Promise<void>;
  notify: (message: string, duration?: number) => void;
}

/** 保持筛选/排序状态在单次会话内的连贯性 */
let statusFilter: StatusFilter = 'all';
let sortMode: SortMode = 'default';
let batchMode = false;
let progressScope: ProgressScope = 'band';
let missingListExpanded = false;
const selectedIds = new Set<string>();

interface CollectionProgress {
  collected: number;
  total: number;
  remaining: number;
  percent: number;
  missingByRelease: Array<{ release: Release; tracks: string[] }>;
}

/** 根据官方作品集曲库与本地音频记录，按去重曲目计算收集进度与未收集清单 */
function computeCollectionProgress(audioRecords: MediaRecord[], scope: ProgressScope): CollectionProgress {
  const usable = audioRecords.filter(r => !r.missing);
  const scopedReleases = scope === 'band'
    ? releases.filter(r => r.category === 'band')
    : releases;

  // 按标准曲名去重（同名重录曲如爆弾魔、靴の花火只计一次），记录首见归属专辑
  const trackMap = new Map<string, { track: string; release: Release; matched: boolean }>();
  for (const rel of scopedReleases) {
    for (const track of rel.tracks) {
      const key = `${rel.category === 'band' ? 'band' : rel.category}:${normalize(track)}`;
      const isMatched = usable.some(rec => catalogMatches(rec, rel, track));
      const existing = trackMap.get(key);
      if (!existing) {
        trackMap.set(key, { track, release: rel, matched: isMatched });
      } else if (isMatched) {
        existing.matched = true;
      }
    }
  }

  let collected = 0;
  const grouped = new Map<string, { release: Release; tracks: string[] }>();
  for (const entry of trackMap.values()) {
    if (entry.matched) {
      collected++;
    } else {
      const group = grouped.get(entry.release.id) ?? { release: entry.release, tracks: [] };
      group.tracks.push(entry.track);
      grouped.set(entry.release.id, group);
    }
  }

  const total = trackMap.size;
  const remaining = Math.max(0, total - collected);
  const percent = total > 0 ? Math.round((collected / total) * 100) : 0;
  return { collected, total, remaining, percent, missingByRelease: [...grouped.values()] };
}

/** 批量加入歌单弹窗（直接复用现有 collection.playlists / addToPlaylist 接口） */
function openBatchPlaylistDialog(
  api: CollectionApi,
  mediaIds: string[],
  notify: (message: string) => void,
  onDone: () => void,
): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'edit-dialog imp-batch-dialog';
  const title = document.createElement('h2');
  title.textContent = formatText('将所选 {1} 首加入歌单', mediaIds.length);
  const body = document.createElement('div');
  body.className = 'imp-batch-pl-list';
  body.textContent = t('正在读取歌单…');
  const actions = document.createElement('div');
  actions.className = 'actions';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'quiet';
  cancel.textContent = t('关闭');
  cancel.onclick = () => dialog.close();
  actions.append(cancel);
  dialog.append(title, body, actions);
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();

  void api.playlists().then(playlists => {
    body.replaceChildren();
    if (!playlists.length) {
      const empty = document.createElement('p');
      empty.textContent = t('还没有歌单，请先在“我的歌单”中创建。');
      body.append(empty);
      return;
    }
    for (const pl of playlists) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'imp-batch-pl-item';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = pl.name;
      const countSpan = document.createElement('small');
      countSpan.textContent = formatText('{1} 首', pl.mediaIds.length);
      btn.append(nameSpan, countSpan);
      btn.onclick = () => {
        btn.disabled = true;
        void api.addToPlaylist(pl.id, mediaIds).then(() => {
          notify(formatText('已将 {1} 首加入「{2}」', mediaIds.length, pl.name));
          dialog.close();
          onDone();
        }).catch(err => {
          btn.disabled = false;
          notify((err as Error).message);
        });
      };
      body.append(btn);
    }
  }).catch(() => {
    body.textContent = t('无法读取歌单，请重试。');
  });
}

/** 渲染「导入与整理」文学档案工作台 */
export function mountImportsView(host: HTMLElement, deps: ImportsViewDeps): void {
  host.replaceChildren();

  const audioRecords = deps.records.filter(r => r.kind === 'audio');
  const videoRecords = deps.records.filter(r => r.kind === 'mv');
  const allKindItems = deps.kind === 'audio' ? audioRecords : videoRecords;
  const missingItems = allKindItems.filter(r => r.missing);

  // 清理已不在当前列表中的勾选项
  const validIds = new Set(allKindItems.map(r => r.id));
  for (const id of [...selectedIds]) {
    if (!validIds.has(id)) selectedIds.delete(id);
  }
  if (!missingItems.length && statusFilter === 'missing') statusFilter = 'all';

  const root = document.createElement('div');
  root.className = 'imp-shell';

  // 1. 顶部档案抬头 + 右侧双轨分类切换（消除重复的「歌曲源」大标题）
  const header = document.createElement('header');
  header.className = 'imp-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'imp-title-wrap';
  const eyebrow = document.createElement('span');
  eyebrow.className = 'imp-eyebrow';
  eyebrow.textContent = uiTextTW('LOCAL ARCHIVE · 本地档案');
  const h1 = document.createElement('h1');
  h1.textContent = t('导入与整理');
  const lead = document.createElement('p');
  lead.className = 'imp-lead';
  lead.textContent = t('建立文件关联，保留你的收藏原貌；支持单曲、整夹扫描与快速批量整理。');
  titleWrap.append(eyebrow, h1, lead);

  const tabs = document.createElement('div');
  tabs.className = 'imp-kind-switch';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', t('来源分类'));

  const makeTab = (kind: MediaKind, label: string, count: number) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `imp-kind-tab${deps.kind === kind ? ' is-active' : ''}`;
    btn.dataset.importCategory = kind;
    btn.setAttribute('aria-pressed', String(deps.kind === kind));
    const txt = document.createElement('span');
    txt.textContent = label;
    const badge = document.createElement('em');
    badge.textContent = String(count);
    btn.append(txt, badge);
    btn.onclick = () => {
      if (deps.kind === kind) return;
      batchMode = false;
      selectedIds.clear();
      statusFilter = 'all';
      deps.onChangeKind(kind);
    };
    return btn;
  };
  tabs.append(
    makeTab('audio', t('歌曲源'), audioRecords.length),
    makeTab('mv', t('视频源'), videoRecords.length),
  );
  header.append(titleWrap, tabs);
  root.append(header);

  // 2. 快捷操作台（左：导入主入口；右：前缀展示、重新检查、批量整理开关）
  const deck = document.createElement('section');
  deck.className = 'imp-deck';

  const primaryGroup = document.createElement('div');
  primaryGroup.className = 'imp-deck-group';

  const importBtn = document.createElement('button');
  importBtn.type = 'button';
  importBtn.className = 'imp-btn-primary';
  importBtn.dataset.import = deps.kind;
  importBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>${deps.kind === 'audio' ? t('导入音乐') : t('导入视频')}</span>`;
  importBtn.onclick = () => deps.onImportFiles(deps.kind);
  primaryGroup.append(importBtn);

  if (deps.kind === 'audio') {
    const folderBtn = document.createElement('button');
    folderBtn.type = 'button';
    folderBtn.className = 'imp-btn-secondary';
    folderBtn.dataset.importFolder = '';
    folderBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg><span>${t('导入文件夹')}</span>`;
    folderBtn.onclick = () => deps.onImportFolder(folderBtn);
    primaryGroup.append(folderBtn);
  }

  const toolGroup = document.createElement('div');
  toolGroup.className = 'imp-deck-group imp-deck-tools';

  if (deps.kind === 'audio') {
    const prefixVal = deps.getPrefix().trim();
    const prefixBtn = document.createElement('button');
    prefixBtn.type = 'button';
    prefixBtn.id = 'import-prefix';
    prefixBtn.className = 'imp-chip-btn';
    prefixBtn.title = t('点击修改导入与重命名时的默认前缀');
    prefixBtn.innerHTML = `<span>${t('前缀')}</span><em>${prefixVal || t('无')}</em>`;
    prefixBtn.onclick = () => deps.onEditPrefix();
    toolGroup.append(prefixBtn);
  }

  const refreshBtn = document.createElement('button');
  refreshBtn.type = 'button';
  refreshBtn.id = 'refresh';
  refreshBtn.className = 'imp-chip-btn';
  refreshBtn.textContent = t('重新检查文件');
  refreshBtn.onclick = () => deps.onRefresh();
  toolGroup.append(refreshBtn);

  if (allKindItems.length > 0) {
    const batchBtn = document.createElement('button');
    batchBtn.type = 'button';
    batchBtn.className = `imp-chip-btn${batchMode ? ' is-active' : ''}`;
    batchBtn.textContent = batchMode ? t('退出批量') : t('批量整理');
    batchBtn.onclick = () => {
      batchMode = !batchMode;
      if (!batchMode) selectedIds.clear();
      mountImportsView(host, deps);
    };
    toolGroup.append(batchBtn);
  }

  deck.append(primaryGroup, toolGroup);
  root.append(deck);
  if (deps.kind === 'audio') mountWatchedFolders(root, primaryGroup, deps);

  // 2.5 曲目收集进度条（仅歌曲源显示，直观提示还剩多少首未收集 + 可展开缺失清单）
  if (deps.kind === 'audio') {
    const progressCard = document.createElement('section');
    progressCard.className = 'imp-progress-card';

    const renderProgress = () => {
      progressCard.replaceChildren();
      const stats = computeCollectionProgress(audioRecords, progressScope);

      const topRow = document.createElement('div');
      topRow.className = 'imp-progress-top';

      const info = document.createElement('div');
      info.className = 'imp-progress-info';
      const title = document.createElement('strong');
      title.textContent = t('曲目收集进度');
      const summary = document.createElement('span');
      summary.className = 'imp-progress-summary';
      summary.innerHTML = stats.remaining === 0
        ? `${t('已全部收集')} <em>${stats.collected} / ${stats.total}</em>`
        : `${t('已收集')} <em>${stats.collected} / ${stats.total}</em> ${t('首')} · ${t('还剩')} <b class="imp-rem-num">${stats.remaining}</b> ${t('首未收集')}`;
      info.append(title, summary);

      const rightWrap = document.createElement('div');
      rightWrap.className = 'imp-progress-right';

      const scopeSeg = document.createElement('div');
      scopeSeg.className = 'imp-seg imp-scope-seg';
      const makeScopeBtn = (mode: ProgressScope, label: string) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.classList.toggle('is-active', progressScope === mode);
        b.onclick = () => {
          if (progressScope === mode) return;
          progressScope = mode;
          renderProgress();
        };
        return b;
      };
      scopeSeg.append(
        makeScopeBtn('band', t('夜鹿本篇')),
        makeScopeBtn('all', t('全企划')),
      );

      const pct = document.createElement('span');
      pct.className = 'imp-progress-pct';
      pct.textContent = `${stats.percent}%`;

      rightWrap.append(scopeSeg, pct);
      topRow.append(info, rightWrap);

      const trackBar = document.createElement('div');
      trackBar.className = 'imp-progress-track';
      trackBar.setAttribute('role', 'progressbar');
      trackBar.setAttribute('aria-valuemin', '0');
      trackBar.setAttribute('aria-valuemax', String(stats.total));
      trackBar.setAttribute('aria-valuenow', String(stats.collected));
      const fill = document.createElement('div');
      fill.className = 'imp-progress-fill';
      fill.style.width = `${stats.percent}%`;
      trackBar.append(fill);

      progressCard.append(topRow, trackBar);

      if (stats.remaining > 0) {
        const foot = document.createElement('div');
        foot.className = 'imp-progress-foot';
        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'imp-missing-toggle';
        toggleBtn.textContent = missingListExpanded
          ? `${t('收起未收集清单')} ▴`
          : `${formatText('查看还缺哪些歌（{1} 首）', stats.remaining)} ▾`;
        toggleBtn.onclick = () => {
          missingListExpanded = !missingListExpanded;
          renderProgress();
        };
        foot.append(toggleBtn);
        progressCard.append(foot);

        if (missingListExpanded) {
          const drawer = document.createElement('div');
          drawer.className = 'imp-missing-drawer';
          for (const group of stats.missingByRelease) {
            const row = document.createElement('div');
            row.className = 'imp-missing-group';
            const relHead = document.createElement('div');
            relHead.className = 'imp-missing-rel';
            relHead.innerHTML = `<span>${group.release.name}</span><em>${formatText('缺 {1} 首', group.tracks.length)}</em>`;
            const tags = document.createElement('div');
            tags.className = 'imp-missing-tags';
            for (const trackName of group.tracks) {
              const chip = document.createElement('span');
              chip.className = 'imp-missing-tag';
              chip.textContent = trackName;
              tags.append(chip);
            }
            row.append(relHead, tags);
            drawer.append(row);
          }
          progressCard.append(drawer);
        }
      }
    };

    renderProgress();
    root.append(progressCard);
  }

  // 3. 缺失文件提示条（仅在存在不可用文件时浮现）
  if (missingItems.length > 0) {
    const alertBar = document.createElement('div');
    alertBar.className = 'imp-missing-banner';
    const text = document.createElement('span');
    text.textContent = formatText('检测到 {1} 个文件原路径不可用（可能已移动或改名），可逐个点击「重新关联」恢复。', missingItems.length);
    const jumpBtn = document.createElement('button');
    jumpBtn.type = 'button';
    jumpBtn.className = 'imp-link-btn';
    jumpBtn.textContent = statusFilter === 'missing' ? t('显示全部') : t('只看缺失');
    jumpBtn.onclick = () => {
      statusFilter = statusFilter === 'missing' ? 'all' : 'missing';
      renderList();
      syncFilterButtons();
      jumpBtn.textContent = statusFilter === 'missing' ? t('显示全部') : t('只看缺失');
    };
    alertBar.append(text, jumpBtn);
    root.append(alertBar);
  }

  // 4. 搜索 + 状态筛选 + 排序 + 一键播放当前列表
  const filterBar = document.createElement('div');
  filterBar.className = 'imp-filter-bar';

  const searchWrap = document.createElement('div');
  searchWrap.className = 'imp-search-wrap';
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.id = 'search';
  searchInput.className = 'imp-search';
  searchInput.placeholder = deps.kind === 'audio' ? t('按歌名或文件名筛选…') : t('按视频名称筛选…');
  searchInput.setAttribute('aria-label', t('搜索已导入文件'));
  searchInput.value = deps.query;
  searchWrap.append(searchInput);

  const rightControls = document.createElement('div');
  rightControls.className = 'imp-filter-right';

  const statusGroup = document.createElement('div');
  statusGroup.className = 'imp-seg';
  const statusButtons: Array<{ mode: StatusFilter; el: HTMLButtonElement }> = [];
  const addStatusBtn = (mode: StatusFilter, label: string) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.onclick = () => {
      statusFilter = mode;
      syncFilterButtons();
      renderList();
    };
    statusButtons.push({ mode, el: btn });
    statusGroup.append(btn);
  };
  addStatusBtn('all', t('全部'));
  addStatusBtn('ok', t('可用'));
  if (missingItems.length > 0) addStatusBtn('missing', `${t('缺失')} ${missingItems.length}`);

  const sortSelect = document.createElement('select');
  sortSelect.className = 'imp-sort';
  sortSelect.setAttribute('aria-label', t('排序方式'));
  const sortOptions: Array<[SortMode, string]> = [
    ['default', t('默认顺序')],
    ...(deps.kind === 'audio' ? [['plays', t('常听优先')] as [SortMode, string]] : []),
    ['name', t('名称排序')],
  ];
  for (const [val, label] of sortOptions) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = label;
    opt.selected = sortMode === val;
    sortSelect.append(opt);
  }
  sortSelect.onchange = () => {
    sortMode = sortSelect.value as SortMode;
    renderList();
  };

  const playAllBtn = document.createElement('button');
  playAllBtn.type = 'button';
  playAllBtn.className = 'imp-play-all';

  rightControls.append(statusGroup, sortSelect, playAllBtn);
  filterBar.append(searchWrap, rightControls);
  root.append(filterBar);

  // 5. 批量整理工具条（仅开启批量模式时展示）
  const batchBar = document.createElement('div');
  batchBar.className = 'imp-batch-bar';
  batchBar.hidden = !batchMode;
  root.append(batchBar);

  // 6. 列表容器
  const listHost = document.createElement('div');
  listHost.id = 'results';
  listHost.className = 'imp-list-host';
  root.append(listHost);
  host.append(root);

  const syncFilterButtons = () => {
    for (const entry of statusButtons) {
      entry.el.classList.toggle('is-active', entry.mode === statusFilter);
    }
  };
  syncFilterButtons();

  let currentQuery = deps.query;

  const getFilteredItems = (): MediaRecord[] => {
    const q = currentQuery.trim().toLocaleLowerCase();
    let list = allKindItems.filter(item => {
      if (statusFilter === 'ok' && item.missing) return false;
      if (statusFilter === 'missing' && !item.missing) return false;
      if (q && !item.name.toLocaleLowerCase().includes(q)) return false;
      return true;
    });
    if (sortMode === 'plays') {
      list = [...list].sort((a, b) => deps.playCount(b.id) - deps.playCount(a.id));
    } else if (sortMode === 'name') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    }
    return list;
  };

  const renderBatchBar = (visible: MediaRecord[]) => {
    if (!batchMode) {
      batchBar.hidden = true;
      return;
    }
    batchBar.hidden = false;
    batchBar.replaceChildren();
    const visibleSelected = visible.filter(item => selectedIds.has(item.id));
    const allChecked = visible.length > 0 && visibleSelected.length === visible.length;

    const toggleAll = document.createElement('button');
    toggleAll.type = 'button';
    toggleAll.className = 'imp-chip-btn';
    toggleAll.textContent = allChecked ? t('取消全选') : t('全选当前');
    toggleAll.onclick = () => {
      if (allChecked) visible.forEach(item => selectedIds.delete(item.id));
      else visible.forEach(item => selectedIds.add(item.id));
      renderList();
    };

    const countLabel = document.createElement('span');
    countLabel.className = 'imp-batch-count';
    countLabel.textContent = formatText('已选 {1} 项', selectedIds.size);

    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'imp-batch-actions';

    if (deps.kind === 'audio') {
      const addPlBtn = document.createElement('button');
      addPlBtn.type = 'button';
      addPlBtn.className = 'imp-chip-btn';
      addPlBtn.disabled = selectedIds.size === 0;
      addPlBtn.textContent = t('批量加入歌单');
      addPlBtn.onclick = () => {
        openBatchPlaylistDialog(deps.collection, [...selectedIds], deps.notify, () => {
          selectedIds.clear();
          batchMode = false;
          mountImportsView(host, deps);
        });
      };
      actionsWrap.append(addPlBtn);
    }

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'imp-chip-btn is-danger';
    delBtn.disabled = selectedIds.size === 0;
    delBtn.textContent = t('从播放器移除');
    delBtn.onclick = () => {
      const targets = allKindItems.filter(item => selectedIds.has(item.id));
      if (!targets.length) return;
      delBtn.disabled = true;
      void deps.onBatchRemove(targets).then(() => {
        selectedIds.clear();
        batchMode = false;
      }).finally(() => {
        delBtn.disabled = false;
      });
    };
    actionsWrap.append(delBtn);

    batchBar.append(toggleAll, countLabel, actionsWrap);
  };

  const renderList = () => {
    const items = getFilteredItems();
    const playable = items.filter(item => !item.missing);

    playAllBtn.hidden = playable.length === 0;
    playAllBtn.textContent = `${t('播放列表')} (${playable.length})`;
    playAllBtn.onclick = () => {
      if (playable.length) deps.onPlay(playable[0], playable);
    };

    renderBatchBar(items);
    listHost.replaceChildren();

    if (!allKindItems.length) {
      const empty = document.createElement('div');
      empty.className = 'imp-empty';
      empty.innerHTML = `
        <h3>${deps.kind === 'audio' ? t('还没有导入本地歌曲') : t('还没有导入本地视频')}</h3>
        <p>${t('文件始终保留在原位置，不复制、不改原文件；路径变动时可随时重新关联。')}</p>
      `;
      const row = document.createElement('div');
      row.className = 'imp-empty-actions';
      const b1 = document.createElement('button');
      b1.type = 'button';
      b1.className = 'imp-btn-primary';
      b1.textContent = deps.kind === 'audio' ? t('导入音乐') : t('导入视频');
      b1.onclick = () => deps.onImportFiles(deps.kind);
      row.append(b1);
      if (deps.kind === 'audio') {
        const b2 = document.createElement('button');
        b2.type = 'button';
        b2.className = 'imp-btn-secondary';
        b2.textContent = t('导入文件夹');
        b2.onclick = () => deps.onImportFolder(b2);
        row.append(b2);
      }
      empty.append(row);
      listHost.append(empty);
      return;
    }

    if (!items.length) {
      const noMatch = document.createElement('div');
      noMatch.className = 'imp-empty is-compact';
      noMatch.innerHTML = `<p>${t('当前筛选条件下没有匹配的文件。')}</p>`;
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'imp-link-btn';
      reset.textContent = t('清空筛选条件');
      reset.onclick = () => {
        currentQuery = '';
        searchInput.value = '';
        deps.onChangeQuery('');
        statusFilter = 'all';
        syncFilterButtons();
        renderList();
      };
      noMatch.append(reset);
      listHost.append(noMatch);
      return;
    }

    // 目录表头
    const head = document.createElement('div');
    head.className = 'imp-table-head';
    head.innerHTML = `<span>#</span><span>${deps.kind === 'audio' ? t('曲目名称') : t('视频名称')}</span><span>${deps.kind === 'audio' ? t('聆听次数') : t('状态')}</span><span>${t('整理操作')}</span>`;
    listHost.append(head);

    const ul = document.createElement('div');
    ul.className = 'imp-list';

    items.forEach((item, index) => {
      const row = document.createElement('div');
      const isPlaying = deps.currentTrackId === item.id;
      const isChecked = selectedIds.has(item.id);
      row.className = `imp-row${isPlaying ? ' is-playing' : ''}${item.missing ? ' is-missing' : ''}${isChecked ? ' is-selected' : ''}`;

      // 左侧序号 / 播放键 / 批量复选框
      const leadCell = document.createElement('div');
      leadCell.className = 'imp-col-index';
      if (batchMode) {
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'imp-check';
        cb.checked = isChecked;
        cb.setAttribute('aria-label', item.name);
        cb.onchange = () => {
          if (cb.checked) selectedIds.add(item.id);
          else selectedIds.delete(item.id);
          row.classList.toggle('is-selected', cb.checked);
          renderBatchBar(items);
        };
        leadCell.append(cb);
      } else {
        const idxBtn = document.createElement('button');
        idxBtn.type = 'button';
        idxBtn.className = 'imp-idx-play';
        idxBtn.title = t('播放');
        idxBtn.setAttribute('aria-label', `${t('播放')} ${item.name}`);
        idxBtn.innerHTML = `<span class="imp-num">${String(index + 1).padStart(2, '0')}</span><svg class="imp-play-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>`;
        idxBtn.onclick = () => deps.onPlay(item, playable.length ? playable : items);
        leadCell.append(idxBtn);
      }

      // 名称与状态标签
      const nameCell = document.createElement('div');
      nameCell.className = 'imp-col-name';
      const titleBtn = document.createElement('button');
      titleBtn.type = 'button';
      titleBtn.className = 'imp-name-btn';
      titleBtn.textContent = item.name;
      titleBtn.title = item.sourcePath || item.name;
      titleBtn.onclick = () => {
        if (batchMode) {
          if (selectedIds.has(item.id)) selectedIds.delete(item.id);
          else selectedIds.add(item.id);
          renderList();
        } else {
          deps.onPlay(item, playable.length ? playable : items);
        }
      };
      nameCell.append(titleBtn);

      if (isPlaying) {
        const tag = document.createElement('span');
        tag.className = 'imp-badge is-playing';
        tag.textContent = t('正在播放');
        nameCell.append(tag);
      }
      if (item.missing) {
        const tag = document.createElement('span');
        tag.className = 'imp-badge is-missing';
        tag.textContent = t('文件不可用');
        nameCell.append(tag);
      }

      // 播放次数 / 状态
      const statCell = document.createElement('div');
      statCell.className = 'imp-col-stat';
      if (item.missing) {
        statCell.textContent = '—';
      } else if (deps.kind === 'audio') {
        const c = deps.playCount(item.id);
        statCell.textContent = formatText('{1} 次', c);
      } else {
        statCell.textContent = t('本地视频');
      }

      // 右侧直达快捷操作（不用再点进「更多」翻找）
      const actCell = document.createElement('div');
      actCell.className = 'imp-col-actions';

      if (item.missing) {
        const relinkNow = document.createElement('button');
        relinkNow.type = 'button';
        relinkNow.className = 'imp-act-pill is-accent';
        relinkNow.textContent = t('重新关联');
        relinkNow.onclick = () => deps.onRelink(item);
        actCell.append(relinkNow);
      }

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'imp-act-btn';
      renameBtn.title = t('重命名');
      renameBtn.textContent = t('重命名');
      renameBtn.onclick = () => deps.onRename(item);
      actCell.append(renameBtn);

      if (deps.kind === 'audio') {
        const songMenu = playlistSongMenu(deps.collection, item.id, deps.notify, '歌单');
        songMenu.classList.add('imp-pl-menu');
        actCell.append(songMenu);
      } else {
        const infoBtn = document.createElement('button');
        infoBtn.type = 'button';
        infoBtn.className = 'imp-act-btn';
        infoBtn.textContent = t('详情');
        infoBtn.onclick = () => void showMediaInfo(item.id);
        actCell.append(infoBtn);
      }

      if (!item.missing) {
        const relinkBtn = document.createElement('button');
        relinkBtn.type = 'button';
        relinkBtn.className = 'imp-act-btn';
        relinkBtn.title = t('重新关联本地文件');
        relinkBtn.textContent = t('关联');
        relinkBtn.onclick = () => deps.onRelink(item);
        actCell.append(relinkBtn);
      }

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'imp-act-btn is-danger';
      removeBtn.title = t('从播放器移除（不删除原文件）');
      removeBtn.textContent = t('移除');
      removeBtn.onclick = () => deps.onRemove(item);
      actCell.append(removeBtn);

      row.append(leadCell, nameCell, statCell, actCell);
      ul.append(row);
    });

    listHost.append(ul);
  };

  searchInput.oninput = () => {
    currentQuery = searchInput.value;
    deps.onChangeQuery(currentQuery);
    renderList();
  };

  renderList();
}
