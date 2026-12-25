import { matchesSunflower, openSunflower } from '../story/atlas-sunflower.js';
import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import { t } from '../localization/i18n.js';
import { loadSourceOrder, type SourceId } from '../online/source-routing.js';
import { searchCatalog, searchLocalSongs } from '../search/catalog-index.js';
import { createSearchHistory } from '../search/search-history.js';
import type { CollectionApi } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import type { NeteaseTrack } from '../../shared/netease.js';
import type { OnlineSourcesApi } from '../../shared/online-sources.js';

export const SOURCE_NAMES: Record<SourceId, string> = {
  netease: '网易云',
  qq: 'QQ 音乐',
  kugou: '酷狗',
};

export interface UnifiedOnlineTrack {
  platform: SourceId;
  id: string;
  title: string;
  artist: string;
  album?: string;
  cover?: string;
}

export interface UnifiedSearchOptions {
  container: HTMLElement;
  toggle: HTMLButtonElement;
  field: HTMLInputElement;
  closeButton: HTMLButtonElement;
  results: HTMLElement;
  getRecords: () => MediaRecord[];
  collection: CollectionApi;
  sourcesApi: OnlineSourcesApi;
  onPlayLocal: (item: MediaRecord, queue: MediaRecord[]) => void;
  onOpenRelease: (releaseId: string) => void;
  onOpenArtist: (category: 'band' | 'nbuna' | 'suis') => void;
  onPlayOnline: (platform: SourceId, tracks: NeteaseTrack[], index: number) => void;
  onNotify: (message: string) => void;
  onShowResults: (query: string, preview?: Promise<OnlineResults>) => void;
}

/** 清洗 Electron IPC 报错前缀，仅保留可读提示，避免暴露内部调用细节。 */
function cleanSearchError(error: unknown): string {
  const raw = error instanceof Error ? error.message : '';
  const cleaned = raw.replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/i, '').trim();
  return cleaned || '暂不可用';
}

/**
 * 按用户自定义的音源优先级顺序，查询第一个已接入且返回结果的在线平台。
 * 若排在前面的平台未登录或检索失败，会保留脱敏后的可读跳过原因，方便界面透明提示用户。
 */
export async function searchOnlineByPriority(
  query: string,
  collection: CollectionApi,
  order: SourceId[] = loadSourceOrder(),
  page = 1
): Promise<{
  platform: SourceId | null;
  tracks: UnifiedOnlineTrack[];
  skipped: SourceId[];
  skippedReasons: Partial<Record<SourceId, string>>;
  order: SourceId[];
  unavailable?: boolean;
}> {
  let answered = false;
  const skipped: SourceId[] = [];
  const skippedReasons: Partial<Record<SourceId, string>> = {};
  for (const platform of order) {
    if (platform === 'netease') {
      let items;
      try {
        items = await collection.searchPlatformLyrics('netease', query, '', page);
      } catch (error) {
        skipped.push(platform);
        skippedReasons[platform] = cleanSearchError(error);
        continue;
      }
      const valid = items
        .filter(item => /^\d{1,20}$/.test(item.id))
        .map(item => ({
          platform: 'netease' as const,
          id: item.id,
          title: item.title,
          artist: item.artist,
          album: item.album,
          cover: item.cover,
        }));
      if (valid.length) return { platform, tracks: valid, skipped, skippedReasons, order };
      skipped.push(platform);
      skippedReasons[platform] = '未找到匹配歌曲';
      answered = true;
      continue;
    }

    // 按用户顺位直接调用已接入的 QQ / 酷狗主进程检索接口
    const platformSearch = window.platformAccounts?.search;
    if (typeof platformSearch === 'function') {
      try {
        const items = await platformSearch(platform, query, undefined, page);
        if (items.length) {
          return {
            platform,
            tracks: items.map(item => ({ ...item, platform })),
            skipped,
            skippedReasons,
            order,
          };
        }
        skipped.push(platform);
        skippedReasons[platform] = '未找到匹配歌曲';
        answered = true;
      } catch (error) {
        skipped.push(platform);
        skippedReasons[platform] = cleanSearchError(error);
      }
    } else {
      skipped.push(platform);
      skippedReasons[platform] = '尚未接入搜索';
    }
  }
  return { platform: null, tracks: [], skipped, skippedReasons, order, unavailable: !answered };
}

export type OnlineResults = Awaited<ReturnType<typeof searchOnlineByPriority>>;

export function saveOnlineSongButton(item: UnifiedOnlineTrack, options: UnifiedSearchOptions) {
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'quiet search-online-save';
  saveBtn.textContent = t('收藏歌曲');
  saveBtn.onclick = event => {
    event.stopPropagation();
    saveBtn.disabled = true;
    void options.sourcesApi
      .add(`https://music.163.com/#/song?id=${item.id}`, `${item.title} · ${item.artist}`)
      .then(() => {
        saveBtn.textContent = t('已收藏');
        options.onNotify(`已收藏链接：${item.title}`);
      })
      .catch(() => {
        saveBtn.disabled = false;
        options.onNotify('收藏链接失败，请稍后重试。');
      });
  };
  return saveBtn;
}

/** 本地歌曲和专辑即时检索。在线平台仍按用户的顺位查询原始关键词。 */
export function mountUnifiedSearch(options: UnifiedSearchOptions) {
  const { container, toggle, field, closeButton, results } = options;
  const history = createSearchHistory();
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  let searchGeneration = 0;
  let composing = false;
  let preview: Promise<OnlineResults> | undefined;
  let previewQuery = '';

  const close = () => {
    clearTimeout(searchTimer);
    searchGeneration++;
    composing = false;
    preview = undefined;
    container.dataset.open = 'false';
    toggle.setAttribute('aria-expanded', 'false');
    field.disabled = closeButton.disabled = true;
    results.hidden = true;
    field.value = '';
  };

  const showResults = () => {
    const query = field.value.trim();
    if (!query || composing) return;
    const pending = query === previewQuery ? preview : undefined;
    history.remember(query);
    close();
    options.onShowResults(query, pending);
  };

  const openAndFocus = (initialQuery = '') => {
    container.dataset.open = 'true';
    toggle.setAttribute('aria-expanded', 'true');
    field.disabled = closeButton.disabled = false;
    if (initialQuery) {
      field.value = initialQuery;
      void runSearch(true);
    } else if (!field.value.trim()) {
      showHistory();
    }
    field.focus();
  };

  const renderSectionHead = (label: string, hint?: string) => {
    const head = document.createElement('div');
    head.className = 'search-section-head';
    const title = document.createElement('span');
    title.textContent = label;
    head.append(title);
    if (hint) {
      const small = document.createElement('small');
      small.textContent = hint;
      head.append(small);
    }
    return head;
  };

  const showHistory = () => {
    const queries = history.list();
    results.hidden = !queries.length;
    if (!queries.length) return;

    const section = document.createElement('section');
    section.className = 'search-group search-history';
    section.setAttribute('aria-label', t('最近搜索'));
    const head = renderSectionHead(t('最近搜索'));
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'search-history-clear';
    clear.textContent = t('清除搜索记录');
    clear.onclick = () => {
      if (!history.clear()) {
        options.onNotify(t('保存失败，请重试'));
        return;
      }
      results.replaceChildren();
      results.hidden = true;
      field.focus();
    };
    head.append(clear);
    section.append(head);
    for (const query of queries) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-hit search-history-query';
      button.textContent = query;
      button.title = query;
      button.onclick = () => {
        field.value = query;
        showResults();
      };
      section.append(button);
    }
    results.replaceChildren(section);
  };

  const runSearch = async (immediateOnline = false) => {
    const raw = field.value.trim();
    const term = raw.normalize('NFKC').toLocaleLowerCase();
    clearTimeout(searchTimer);
    const token = ++searchGeneration;
    preview = undefined;

    if (!term) {
      showHistory();
      return;
    }
    results.replaceChildren();
    results.hidden = false;

    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'search-hit search-show-all';
    more.textContent = t('查看全部搜索结果') + '  ↵';
    more.onclick = showResults;
    results.append(more);

    // 1. 本地歌曲区（零延迟实时过滤）
    const records = options.getRecords();
    const localMatches = searchLocalSongs(records, raw);
    const localBlock = document.createElement('div');
    localBlock.className = 'search-group';
    localBlock.append(renderSectionHead(t('本地歌曲'), localMatches.length ? `${localMatches.length} 首` : undefined));
    if (!localMatches.length) {
      const empty = document.createElement('p');
      empty.className = 'search-empty';
      empty.textContent = t('本地暂无匹配歌曲');
      localBlock.append(empty);
    } else {
      const playableQueue = records.filter(row => row.kind === 'audio' && !row.missing);
      for (const item of localMatches.slice(0, 8)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'search-hit';
        button.disabled = item.missing;
        button.textContent = item.name;
        button.onclick = () => {
          options.onPlayLocal(item, playableQueue);
          close();
        };
        localBlock.append(button);
      }
    }

    results.append(localBlock);
    // Keep the offline catalogue available even when the library is empty.
    const matches = searchCatalog(raw);
    const insert = matchesSunflower(raw);
    if (matches.length || insert) {
      const section = document.createElement('div');
      section.className = 'search-group';
      section.append(renderSectionHead(t('专辑与作品')));
      const extra = document.createElement('details');
      if (matches.length > 6) {
        const summary = document.createElement('summary');
        summary.textContent = t('更多') + ' (' + (matches.length - 6) + ')';
        extra.append(summary);
      }
      for (const [index, { page, heading, detail }] of matches.entries()) {
        const row = document.createElement('div');
        row.className = 'search-online-row';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'search-online-main';
        button.dataset.release = page.album.id;
        const name = document.createElement('strong');
        const meta = document.createElement('small');
        name.textContent = heading;
        meta.textContent = detail;
        button.append(name, meta);
        button.onclick = () => {
          close();
          options.onOpenRelease(page.album.id);
        };
        row.append(button);
        (index < 6 ? section : extra).append(row);
      }
      if (insert) {
        const row = document.createElement('div');
        row.className = 'search-online-row';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'search-online-main';
        button.dataset.insert = 'sunflower';
        button.textContent = '向日葵　·　n-buna';
        button.onclick = () => { close(); openSunflower(toggle); };
        row.append(button);
        section.append(row);
      }
      if (matches.length > 6) section.append(extra);
      results.append(section);
    }

    // 在线歌曲区（遵循用户在「我的主页」设定的音源优先级）
    const order = loadSourceOrder();
    const onlineBlock = document.createElement('div');
    onlineBlock.className = 'search-group';
    onlineBlock.append(
      renderSectionHead(t('在线歌曲'), `顺位：${order.map(id => SOURCE_NAMES[id]).join(' → ')}`)
    );
    const statusLine = document.createElement('p');
    statusLine.className = 'search-empty';
    statusLine.textContent = uiTextTW('按顺位查找在线歌曲…');
    onlineBlock.append(statusLine);
    results.append(onlineBlock);

    const fetchOnline = async () => {
      try {
        previewQuery = raw;
        preview = searchOnlineByPriority(raw, options.collection, order);
        const res = await preview;
        if (!results.isConnected || token !== searchGeneration) return;
        statusLine.remove();

        if (res.skipped.length) {
          const fallbackHint = document.createElement('p');
          fallbackHint.className = 'search-fallback-note';
          const skippedDetail = res.skipped
            .map(id => {
              const reason = res.skippedReasons[id];
              return reason ? `${SOURCE_NAMES[id]}（${reason}）` : SOURCE_NAMES[id];
            })
            .join('、');
          fallbackHint.textContent = res.platform
            ? `${skippedDetail}${uiTextTW("，已按顺位自动转由")}${SOURCE_NAMES[res.platform]}${uiTextTW("检索")}`
            : `${skippedDetail}${uiTextTW("，请检查登录状态或网络")}`;
          onlineBlock.append(fallbackHint);
        }

        if (!res.tracks.length || !res.platform) {
          const empty = document.createElement('p');
          empty.className = 'search-empty';
          empty.textContent = uiTextTW('没有找到匹配的在线歌曲，可尝试换个关键词。');
          onlineBlock.append(empty);
          return;
        }

        const asNeteaseTracks: NeteaseTrack[] = res.tracks.map(item => ({
          id: item.id,
          title: item.title,
          artist: item.artist,
          album: item.album,
        }));

        for (const [idx, item] of res.tracks.slice(0, 12).entries()) {
          const row = document.createElement('div');
          row.className = 'search-online-row';
          const playBtn = document.createElement('button');
          playBtn.type = 'button';
          playBtn.className = 'search-online-main';
          const titleEl = document.createElement('strong');
          titleEl.textContent = item.title;
          const metaEl = document.createElement('small');
          metaEl.textContent = [SOURCE_NAMES[item.platform], item.artist, item.album].filter(Boolean).join(' · ');
          playBtn.append(titleEl, metaEl);
          playBtn.onclick = () => {
            // 搜索结果只是候选，不是播放列表；点选单曲时只循环该曲。
            options.onPlayOnline(item.platform, [asNeteaseTracks[idx]], 0);
            close();
          };
          row.append(playBtn);

          if (item.platform === 'netease') {
            row.append(saveOnlineSongButton(item, options));
          }
          onlineBlock.append(row);
        }
      } catch {
        if (!results.isConnected || token !== searchGeneration) return;
        statusLine.textContent = uiTextTW('在线检索失败，请检查网络或登录状态。');
      }
    };

    if (immediateOnline) {
      void fetchOnline();
    } else {
      searchTimer = setTimeout(() => void fetchOnline(), 320);
    }
  };

  toggle.onclick = () => {
    if (container.dataset.open === 'true') {
      close();
      toggle.focus();
      return;
    }
    openAndFocus();
  };
  closeButton.onclick = () => {
    close();
    toggle.focus();
  };
  field.addEventListener('compositionstart', () => { composing = true; });
  field.addEventListener('compositionend', () => { composing = false; });
  field.oninput = () => void runSearch(false);
  field.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.stopPropagation();
      if (composing || event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      showResults();
    }
  });
  container.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (composing || event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      close();
      toggle.focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!container.contains(event.target as Node)) close();
  });

  return { open: openAndFocus, close };
}
