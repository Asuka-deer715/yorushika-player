import { formatText, t } from '../localization/i18n.js';
import type { BilibiliVideoState, OnlineSource, OnlineSourcesApi, BilibiliLibraryEntry, BilibiliMatch } from '../../shared/online-sources.js';
import type { CollectionApi, Lyrics, LyricLanguage } from '../../shared/collection.js';
import { formatLyricsLrc } from '../../shared/collection.js';
import type { MediaRecord, VideoCategory } from '../../shared/library.js';
import { releases } from '../catalog/catalog-data.js';
import { releaseArtist } from '../catalog/catalog-match-keys.js';
import { trackIdentity } from './track-identity.js';
import { confirmThemedDialog, mountBilibiliDownload } from './bilibili-download-view.js';
import { onlineLyricsForm } from '../lyrics/online-lyrics-view.js';

const categories: ReadonlyArray<[VideoCategory, string]> = [['official', 'MV'], ['live', 'LIVE'], ['unclassified', '待分类']];
const empty = (): Lyrics => ({ offset: 0, tracks: { original: [], translation: [], romaji: [] } });
const button = (label: string, action: () => void, cls = 'quiet') => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = t(label);
  b.onclick = action;
  return b;
};

/** 从冗长的 B 站标题里尽量提取干净的歌名，作为关联搜索框默认词。 */
function suggestSongQuery(title: string): string {
  const quoted = title.match(/[《「『]([^》」』]{1,40})[》」』]/);
  if (quoted?.[1]) return quoted[1].trim();
  return title
    .replace(/【[^】]*】|\[[^\]]*\]/g, ' ')
    .replace(/\b(?:4K|60FPS|1080P|Hi-?Res|MV|PV|LIVE|Official|Video)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
}

const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s\-_·•()（）\[\]【】「」『』《》]/g, '');

interface MatchCandidate {
  title: string;
  artist: string;
  audioId?: string;
  badge: string;
  subtitle: string;
}

/** 打开搜索并手动关联歌曲弹窗：同时检索本地曲库、官方目录与在线歌曲。 */
function openSongMatchDialog(
  source: OnlineSource,
  records: readonly MediaRecord[],
  collection: CollectionApi,
  onPick: (match: BilibiliMatch) => Promise<void>,
) {
  const dialog = document.createElement('dialog');
  dialog.className = 'bili-match-dialog';
  const header = document.createElement('div');
  header.className = 'bili-match-header';
  const heading = document.createElement('h3');
  heading.textContent = t('搜索并关联歌曲');
  const closeBtn = button('关闭', () => dialog.close(), 'quiet');
  header.append(heading, closeBtn);

  const form = document.createElement('form');
  form.className = 'bili-match-form';
  const input = document.createElement('input');
  input.type = 'search';
  input.value = suggestSongQuery(source.title);
  input.placeholder = t('输入歌名或歌手');
  input.setAttribute('aria-label', t('输入歌名或歌手'));
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'bili-primary-btn';
  submit.textContent = t('搜索');
  form.append(input, submit);

  const status = document.createElement('p');
  status.className = 'bili-match-status';
  status.setAttribute('role', 'status');

  const list = document.createElement('div');
  list.className = 'bili-match-results';

  let reqId = 0;
  let closed = false;

  const renderCandidates = (items: MatchCandidate[]) => {
    list.replaceChildren();
    if (!items.length) {
      const emptyEl = document.createElement('p');
      emptyEl.className = 'bili-match-empty';
      emptyEl.textContent = t('没有找到匹配歌曲，可尝试缩短关键词。');
      list.append(emptyEl);
      return;
    }
    for (const item of items) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'bili-match-row';
      const info = document.createElement('div');
      info.className = 'bili-match-row-info';
      const name = document.createElement('strong');
      name.textContent = item.title;
      const meta = document.createElement('small');
      meta.textContent = item.subtitle;
      info.append(name, meta);
      const badge = document.createElement('span');
      badge.className = 'bili-match-badge';
      badge.textContent = t(item.badge);
      row.append(info, badge);
      row.onclick = async () => {
        row.disabled = true;
        status.textContent = t('正在保存关联…');
        try {
          await onPick({ title: item.title, artist: item.artist, ...(item.audioId ? { audioId: item.audioId } : {}) });
          dialog.close();
        } catch (err) {
          status.textContent = (err as Error).message || t('关联失败，请稍后重试。');
          row.disabled = false;
        }
      };
      list.append(row);
    }
  };

  const runSearch = async () => {
    const query = input.value.trim();
    const id = ++reqId;
    if (!query) {
      list.replaceChildren();
      status.textContent = t('请输入歌名或歌手关键词。');
      return;
    }
    const q = norm(query);
    const localHits: MatchCandidate[] = [];
    const seen = new Set<string>();

    // 1. 检索本地曲库
    for (const row of records) {
      if (row.kind !== 'audio' || row.missing) continue;
      const parsed = row.catalogTags ?? row.actualTrack ?? trackIdentity(row.name);
      const title = parsed?.title || row.name;
      const artist = parsed?.artist || 'Yorushika';
      if (norm(title).includes(q) || norm(artist).includes(q) || norm(row.name).includes(q)) {
        const key = `local:${row.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          localHits.push({ title, artist, audioId: row.id, badge: '本地曲库', subtitle: artist });
        }
      }
      if (localHits.length >= 12) break;
    }

    // 2. 检索官方作品目录
    const catalogHits: MatchCandidate[] = [];
    for (const rel of releases) {
      const artist = releaseArtist(rel);
      for (const track of rel.tracks) {
        if (norm(track).includes(q) || norm(artist).includes(q)) {
          const key = `cat:${artist}:${track}`;
          if (!seen.has(key)) {
            seen.add(key);
            catalogHits.push({ title: track, artist, badge: '官方目录', subtitle: `${artist} · ${rel.name}` });
          }
        }
      }
      if (catalogHits.length >= 12) break;
    }

    const baseHits = [...localHits, ...catalogHits];
    if (baseHits.length) renderCandidates(baseHits);

    // 3. 在线检索（支持爱缪等非夜鹿歌曲关联）
    if (typeof collection.searchPlatformLyrics === 'function') {
      status.textContent = t('正在搜索在线曲库…');
      try {
        const online = await collection.searchPlatformLyrics('netease', query, '');
        if (closed || id !== reqId) return;
        const onlineHits: MatchCandidate[] = [];
        for (const item of online) {
          const key = `net:${item.title}:${item.artist}`;
          if (seen.has(key)) continue;
          seen.add(key);
          onlineHits.push({
            title: item.title,
            artist: item.artist,
            badge: '在线曲库',
            subtitle: [item.artist, item.album].filter(Boolean).join(' · '),
          });
          if (onlineHits.length >= 12) break;
        }
        const merged = [...baseHits, ...onlineHits];
        renderCandidates(merged);
        status.textContent = merged.length ? formatText('找到 {1} 个候选', merged.length) : '';
      } catch {
        if (closed || id !== reqId) return;
        renderCandidates(baseHits);
        status.textContent = baseHits.length ? t('在线搜索暂不可用，已显示本地与目录结果。') : t('在线搜索暂不可用。');
      }
    } else {
      renderCandidates(baseHits);
      status.textContent = baseHits.length ? formatText('找到 {1} 个候选', baseHits.length) : '';
    }
  };

  form.onsubmit = event => { event.preventDefault(); void runSearch(); };
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { closed = true; dialog.remove(); }, { once: true });

  dialog.append(header, form, status, list);
  document.body.append(dialog);
  dialog.showModal();
  input.focus();
  input.select();
  if (input.value.trim()) void runSearch();
}

/** 一键选择“现在正在唱的这一句”，自动算出并保存整体歌词偏移。 */
function openLyricAlignDialog(
  data: Lyrics,
  currentPosition: number,
  onApplyOffset: (offsetMs: number) => Promise<void>,
) {
  const timed = data.tracks.original.filter((l): l is { time: number; text: string } => l.time !== null && Boolean(l.text.trim()));
  if (!timed.length) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'bili-match-dialog';
  const header = document.createElement('div');
  header.className = 'bili-match-header';
  const heading = document.createElement('h3');
  heading.textContent = t('对齐歌词进度');
  const closeBtn = button('关闭', () => dialog.close(), 'quiet');
  header.append(heading, closeBtn);

  const hint = document.createElement('p');
  hint.className = 'bili-match-status';
  const fmt = (sec: number) => `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`;
  hint.textContent = formatText('当前视频位置 {1}，点击正在唱的那一句即可瞬间对齐。', fmt(currentPosition));

  const list = document.createElement('div');
  list.className = 'bili-match-results';
  for (const line of timed) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'bili-match-row';
    const info = document.createElement('div');
    info.className = 'bili-match-row-info';
    const text = document.createElement('strong');
    text.textContent = line.text;
    const tr = data.tracks.translation.find(t => t.time === line.time)?.text;
    const meta = document.createElement('small');
    meta.textContent = tr ? `${fmt(line.time)} · ${tr}` : fmt(line.time);
    info.append(text, meta);
    const badge = document.createElement('span');
    badge.className = 'bili-match-badge';
    badge.textContent = t('对齐到此处');
    row.append(info, badge);
    row.onclick = async () => {
      // offset = (当前视频秒数 - 歌词原秒数) * 1000
      const targetMs = Math.round((currentPosition - line.time) * 10) * 100;
      row.disabled = true;
      try {
        await onApplyOffset(Math.max(-600000, Math.min(600000, targetMs)));
        dialog.close();
      } catch {
        row.disabled = false;
      }
    };
    list.append(row);
  }
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.append(header, hint, list);
  document.body.append(dialog);
  dialog.showModal();
}

/** One independent lyric timeline per exact BV and P, never a music-track write. */
export function mountBilibiliDetails(
  source: OnlineSource,
  api: OnlineSourcesApi,
  collection: CollectionApi,
  records: readonly MediaRecord[] = [],
) {
  const root = document.createElement('section');
  root.className = 'bili-details';
  const bar = document.createElement('div');
  bar.className = 'bili-details-bar';
  const label = document.createElement('label');
  label.className = 'bili-category-label';
  label.append(t('分类'));
  const select = document.createElement('select');
  select.setAttribute('aria-label', t('分类'));
  for (const [id, name] of categories) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = t(name);
    select.append(option);
  }
  select.value = 'unclassified';
  label.append(select);

  const matchGroup = document.createElement('div');
  matchGroup.className = 'bili-match-group';
  const matched = document.createElement('span');
  matched.className = 'bili-match-label';
  const matchBtn = button('搜索关联', () => {
    openSongMatchDialog(source, records, collection, async pick => {
      const nextCategory: VideoCategory = entry?.category && entry.category !== 'unclassified' ? entry.category : 'official';
      await api.bilibiliClassify([{ key: source.key, category: nextCategory, match: pick }]);
      window.dispatchEvent(new Event('bilibili-library-changed'));
      refresh();
    });
  }, 'bili-match-trigger');
  matchGroup.append(matched, matchBtn);

  const status = document.createElement('span');
  status.className = 'bili-detail-status';
  status.setAttribute('role', 'status');
  const download = mountBilibiliDownload(source, api);
  bar.append(label, matchGroup, status, download.element);

  const original = document.createElement('p');
  original.className = 'bili-lyric-line';
  const translation = document.createElement('p');
  translation.className = 'bili-lyric-translation';
  const lyricTextWrap = document.createElement('div');
  lyricTextWrap.className = 'bili-lyrics-text';
  lyricTextWrap.append(original, translation);

  // 外置实时歌词偏移微调条（无需展开折叠栏即可边听边对齐）
  const nudgeBar = document.createElement('div');
  nudgeBar.className = 'bili-lyric-nudge';
  const nudgeMinus = button('−0.5s', () => void saveOffset(data.offset - 500), 'bili-nudge-btn');
  nudgeMinus.title = t('歌词提前 0.5 秒');
  const nudgeVal = button('0.0s', () => { if (data.offset !== 0) void saveOffset(0); }, 'bili-nudge-val');
  nudgeVal.title = t('当前整体偏移（点击归零）');
  const nudgePlus = button('+0.5s', () => void saveOffset(data.offset + 500), 'bili-nudge-btn');
  nudgePlus.title = t('歌词延后 0.5 秒');
  const alignBtn = button('对齐此句', () => {
    openLyricAlignDialog(data, position, ms => saveOffset(ms));
  }, 'bili-nudge-align');
  alignBtn.title = t('选择当前正在唱的歌词一键校准');
  nudgeBar.append(nudgeMinus, nudgeVal, nudgePlus, alignBtn);

  const lyric = document.createElement('div');
  lyric.className = 'bili-lyrics-current';
  lyric.append(lyricTextWrap, nudgeBar);

  const tools = document.createElement('details');
  tools.className = 'bili-lyrics-tools';
  const summary = document.createElement('summary');
  summary.textContent = t('视频歌词');
  tools.append(summary);
  const warning = document.createElement('p');
  warning.className = 'lyric-hint';
  warning.textContent = t('视频歌词按 BV 和分 P 单独保存。LIVE 现场请使用对应版本的时间轴，不自动套用录音室歌词。');
  tools.append(warning);

  const actions = document.createElement('div');
  actions.className = 'lyric-controls';
  const searchHost = document.createElement('div');
  const offsetInput = document.createElement('input');
  offsetInput.type = 'number';
  offsetInput.min = '-600';
  offsetInput.max = '600';
  offsetInput.step = '0.1';
  offsetInput.setAttribute('aria-label', t('歌词延后（秒）'));
  const offsetLabel = document.createElement('label');
  offsetLabel.append(t('歌词延后（秒）'), offsetInput);

  let disposed = false, data = empty(), position = 0, entry: BilibiliLibraryEntry | undefined, formTitle = '', revision = 0;
  let lyricsLoaded = false, autoFetching = false;
  const autoTriedKeys = new Set<string>();
  const alive = () => !disposed;
  async function task(f: () => Promise<void>) {
    try { await f(); if (alive()) status.textContent = ''; }
    catch (error) { if (alive()) status.textContent = (error as Error).message; }
  }
  function display() {
    const time = position - data.offset / 1000;
    const line = data.tracks.original.filter(l => l.time !== null && l.time <= time).at(-1);
    original.textContent = line?.text ?? data.tracks.original.find(l => l.time === null)?.text ?? (data.tracks.original.length ? '' : t('暂无视频歌词'));
    translation.textContent = line ? data.tracks.translation.find(l => l.time === line.time)?.text ?? '' : '';
  }
  async function saveOffset(nextMs: number) {
    const clamped = Math.max(-600000, Math.min(600000, Math.round(nextMs / 100) * 100));
    await task(async () => {
      await collection.setOffset(source.key, clamped);
      apply({ ...data, offset: clamped });
    });
  }
  /** 仅针对非 LIVE 现场（MV/未分类）且当前无视频歌词时，根据已匹配歌曲自动尝试复制或在线拉取歌词。 */
  async function maybeAutoFetchLyrics() {
    if (!alive() || !lyricsLoaded || autoFetching) return;
    if (data.tracks.original.length > 0) return;
    const match = entry?.match;
    if (!match || entry?.category === 'live') return;
    const attemptKey = `${entry?.category}:${match.audioId ?? ''}:${match.artist}:${match.title}`;
    if (autoTriedKeys.has(attemptKey)) return;
    autoTriedKeys.add(attemptKey);
    autoFetching = true;
    status.textContent = formatText('正在为「{1}」自动匹配视频歌词…', match.title);
    try {
      // 1. 优先复用已关联本地音频的歌词
      if (match.audioId) {
        const copied = await api.bilibiliCopyLyrics(source.key, match.audioId).catch(() => null);
        if (copied && copied.tracks.original.length > 0) {
          apply(copied);
          status.textContent = t('已自动套用关联歌曲歌词');
          return;
        }
      }
      // 2. 在线匹配歌曲无 audioId 或本地无歌词时，依次从网易云与 QQ 音乐检索并自动保存
      if (typeof collection.searchPlatformLyrics === 'function' && typeof collection.applyPlatformLyrics === 'function') {
        const targetTitle = norm(match.title);
        const targetArtist = norm(match.artist);
        for (const provider of ['netease', 'qq'] as const) {
          const candidates = await collection.searchPlatformLyrics(provider, match.title, match.artist).catch(() => []);
          if (!alive() || data.tracks.original.length > 0) return;
          if (!candidates.length) continue;
          const best =
            candidates.find(c => norm(c.title) === targetTitle && (!targetArtist || norm(c.artist).includes(targetArtist) || targetArtist.includes(norm(c.artist)))) ??
            candidates.find(c => norm(c.title).includes(targetTitle) || targetTitle.includes(norm(c.title))) ??
            candidates[0];
          const fetched = await collection.applyPlatformLyrics(provider, source.key, best.id).catch(() => null);
          if (fetched && fetched.tracks.original.length > 0) {
            apply(fetched);
            status.textContent = formatText('已自动匹配歌词：{1} - {2}', best.artist, best.title);
            return;
          }
        }
      }
      if (alive() && data.tracks.original.length === 0) {
        status.textContent = t('未自动找到歌词，可展开下方「在线查找歌词」手动选择。');
        tools.open = true;
        const innerDetails = searchHost.querySelector('details');
        if (innerDetails) innerDetails.open = true;
      }
    } finally {
      autoFetching = false;
    }
  }
  function apply(lyrics: Lyrics) {
    if (!alive()) return;
    lyricsLoaded = true;
    data = lyrics;
    const sec = data.offset / 1000;
    offsetInput.value = String(sec);
    nudgeVal.textContent = (sec > 0 ? '+' : '') + sec.toFixed(1) + 's';
    nudgeVal.classList.toggle('is-shifted', sec !== 0);
    const hasTimed = data.tracks.original.some(l => l.time !== null && l.text.trim());
    nudgeBar.hidden = !hasTimed;
    display();
  }
  function updateEntry(next?: BilibiliLibraryEntry) {
    if (!alive() || !next) return;
    entry = next;
    select.value = entry.category;
    matched.textContent = entry.match
      ? formatText('匹配歌曲：{1}', entry.match.artist + ' - ' + entry.match.title)
      : t('未匹配歌曲');
    matched.classList.toggle('is-unmatched', !entry.match);
    matchBtn.textContent = entry.match ? t('更换') : t('搜索关联');
    copy.hidden = !entry.match?.audioId;
    copy.title = t('将关联音频已有歌词复制为当前视频的独立歌词');
    const name = entry.match ? entry.match.artist + ' - ' + entry.match.title : source.title;
    if (formTitle !== name) {
      formTitle = name;
      searchHost.replaceChildren(onlineLyricsForm(collection, source.key, name, apply, false, ''));
    }
    void maybeAutoFetchLyrics();
  }

  const copy = button('复制关联歌曲歌词', () => void task(async () => {
    const id = entry?.match?.audioId;
    if (!id) return;
    if (entry?.category === 'live') {
      const ok = await confirmThemedDialog(
        '复制歌词确认',
        '现场版与录音室时间轴可能不同，确认复制后手动校准？',
        '确认复制',
        '取消',
      );
      if (!ok) return;
    }
    apply(await api.bilibiliCopyLyrics(source.key, id));
  }));
  copy.hidden = true;
  actions.append(copy);

  for (const [lang, name] of [['original', '导入原文'], ['translation', '导入翻译'], ['romaji', '导入罗马音']] as [LyricLanguage, string][]) {
    actions.append(button(name, () => void task(async () => apply(await collection.importLyrics(source.key, lang)))));
  }
  actions.append(button('导出 LRC', () => void task(async () => {
    const lrc = formatLyricsLrc(data, source.title);
    if (!lrc.trim()) throw Error(t('暂无视频歌词'));
    await collection.exportLyrics?.(lrc, source.title);
  })));

  offsetInput.onchange = () => void task(async () => {
    await collection.setOffset(source.key, Number(offsetInput.value) * 1000);
    apply(await collection.lyrics(source.key));
  });
  select.onchange = () => void task(async () => {
    select.disabled = true;
    try {
      updateEntry(await api.bilibiliSetCategory(source.key, select.value as VideoCategory));
      window.dispatchEvent(new Event('bilibili-library-changed'));
    } finally {
      select.disabled = false;
    }
  });

  tools.append(actions, offsetLabel, searchHost);
  root.append(bar, lyric, tools);

  const refresh = () => {
    const version = ++revision;
    void api.bilibiliLibrary().then(rows => {
      if (version === revision) updateEntry(rows.find(r => r.source.key === source.key));
    }).catch(() => {});
  };
  const update = (state: BilibiliVideoState) => {
    if (!alive() || state.key !== source.key) return;
    position = state.position ?? 0;
    display();
  };

  window.addEventListener('bilibili-library-changed', refresh);
  refresh();
  void collection.lyrics(source.key).then(lyrics => {
    apply(lyrics);
    void maybeAutoFetchLyrics();
  }).catch(() => {
    lyricsLoaded = true;
    void maybeAutoFetchLyrics();
  });
  display();
  return {
    element: root,
    update,
    destroy() {
      disposed = true;
      download.destroy();
      window.removeEventListener('bilibili-library-changed', refresh);
    },
  };
}
