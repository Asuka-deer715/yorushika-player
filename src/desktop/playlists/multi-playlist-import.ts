import { formatText, t, traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type { CollectionApi } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import type { ImportedPlaylistPreview } from '../../shared/playlist-import.js';
import { openYouTubeMusicImport } from './youtube-music-view.js';

/** 仅忽略大小写和空白标点，保留括号中的版本信息。 */
function normalizeMatchKey(text: string): string {
  return text
    .toLowerCase()
    .replaceAll('（', '(').replaceAll('）', ')')
    .replace(/[\s\-_·.,!?！？'"]/g, '');
}

/**
 * 统一的多平台歌单一键导入弹窗：
 * 支持直接粘贴网易云 / QQ 音乐 / 酷狗 / YouTube Music / Spotify / Apple Music 分享链接或文案，
 * 解析后一键生成本机「我的歌单」并自动关联可播音源。
 */
export function openMultiPlatformPlaylistImport(options: {
  api: CollectionApi;
  records: MediaRecord[];
  onImported: () => Promise<void> | void;
  notify?: (message: string) => void;
}): void {
  const existing = document.querySelector<HTMLDialogElement>('dialog.multi-playlist-import');
  if (existing) {
    existing.showModal();
    return;
  }

  const dialog = document.createElement('dialog');
  dialog.className = 'edit-dialog ytm-dialog multi-playlist-import';
  dialog.setAttribute('aria-label', uiTextTW('导入多平台歌单'));

  const header = document.createElement('div');
  header.className = 'ytm-row';
  const heading = document.createElement('h2');
  heading.textContent = uiTextTW('导入多平台歌单');
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'quiet';
  closeBtn.textContent = t('关闭');
  closeBtn.onclick = () => dialog.close();
  header.append(heading, closeBtn);

  const hint = document.createElement('p');
  hint.textContent = uiTextTW(
    '粘贴分享链接或分享文案：支持网易云音乐 · QQ 音乐 · 酷狗音乐 · YouTube Music · Spotify · Apple Music（公开歌单免登录一键导入）。',
  );

  const form = document.createElement('form');
  form.className = 'ytm-form';
  const fieldLabel = document.createElement('label');
  fieldLabel.className = 'ytm-field';
  fieldLabel.textContent = uiTextTW('歌单分享链接');
  const inputRow = document.createElement('div');
  inputRow.className = 'ytm-row';
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = uiTextTW('https://music.youtube.com/playlist?list=... 或网易云/QQ/酷狗/Spotify/Apple Music 链接');
  input.setAttribute('aria-label', uiTextTW('歌单分享链接'));
  const parseBtn = document.createElement('button');
  parseBtn.type = 'submit';
  parseBtn.className = 'primary';
  parseBtn.textContent = uiTextTW('解析歌单');
  inputRow.append(input, parseBtn);
  form.append(fieldLabel, inputRow);

  const status = document.createElement('p');
  status.className = 'ytm-status';
  status.setAttribute('role', 'status');

  const previewHost = document.createElement('div');
  previewHost.className = 'ytm-preview';

  // 折叠保留原有 Google OAuth 私密歌单入口，与 Codex 对齐的 .ytm-account 样式一致
  const advanced = document.createElement('details');
  advanced.className = 'ytm-account';
  const advSummary = document.createElement('summary');
  advSummary.textContent = uiTextTW('YouTube Music 账号（私密歌单高级选项）');
  const advBody = document.createElement('div');
  advBody.className = 'ytm-account-body';
  const advBtn = document.createElement('button');
  advBtn.type = 'button';
  advBtn.className = 'quiet';
  advBtn.textContent = uiTextTW('打开 YouTube 账号与收藏管理');
  advBtn.onclick = () => {
    dialog.close();
    openYouTubeMusicImport();
  };
  advBody.append(advBtn);
  advanced.append(advSummary, advBody);

  dialog.append(header, hint, form, status, previewHost, advanced);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  input.focus();

  let currentPreview: ImportedPlaylistPreview | null = null;

  const renderPreview = (preview: ImportedPlaylistPreview) => {
    currentPreview = preview;
    previewHost.replaceChildren();

    const bar = document.createElement('div');
    bar.className = 'ytm-row';
    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.value = preview.title;
    titleInput.setAttribute('aria-label', uiTextTW('导入后的歌单名称'));

    const importBtn = document.createElement('button');
    importBtn.type = 'button';
    importBtn.className = 'primary';
    importBtn.textContent = formatText('导入到我的歌单（{1} 首）', preview.tracks.length);

    importBtn.onclick = async () => {
      importBtn.disabled = true;
      status.textContent = uiTextTW('正在导入到「我的歌单」…');
      try {
        // 沿用原歌单名称（支持用户微调），并安全截断到 80 字符以满足本地歌单名称长度校验
        const finalName = (titleInput.value.trim() || preview.title || formatText('{1} 歌单', preview.platformName)).slice(0, 80);
        // 提前对本地音频建一次索引，避免大歌单导入时在循环内重复执行 O(N*M) 正则清洗
        const localByKey = new Map<string, MediaRecord | null>();
        for (const rec of options.records) {
          if (rec.kind !== 'audio' || rec.missing) continue;
          const key = normalizeMatchKey(rec.name);
          if (!key) continue;
          localByKey.set(key, localByKey.has(key) ? null : rec);
        }

        const localIds: string[] = [];
        const onlineTracks: MediaRecord[] = [];
        const entries: Array<{localId:string}|{track:MediaRecord}> = [];
        const seenIds = new Set<string>();
        let matchedLocal = 0;
        let directOnline = 0;
        let externalEntries = 0;
        let fallbackSeq = 0;
        for (const track of preview.tracks) {
          if (track.mediaId && seenIds.has(track.mediaId)) continue;
          const safeTitle = track.title.slice(0, 200);
          const safeArtist = (track.artist || preview.platformName).slice(0, 200);
          const displayName = (track.artist ? `${track.artist} - ${track.title}` : track.title).slice(0, 300);
          if (track.mediaId && !seenIds.has(track.mediaId)) {
            seenIds.add(track.mediaId);
            directOnline++;
            const album = track.album?.slice(0, 200);
            const routing = { title: safeTitle, artist: safeArtist, ...(album ? { album } : {}) };
            const online: MediaRecord = {
              id: track.mediaId,
              name: displayName,
              kind: 'audio',
              url: '',
              missing: false,
              routing,
              ...(preview.platform === 'qq' && track.artist ? { actualTrack: routing } : {}),
            };
            onlineTracks.push(online);
            entries.push({track:online});
            continue;
          }
          const trackKey = track.artist ? normalizeMatchKey(`${track.artist} - ${track.title}`) : '';
          const localHit = trackKey ? localByKey.get(trackKey) : undefined;
          if (localHit && !seenIds.has(localHit.id)) {
            seenIds.add(localHit.id);
            localIds.push(localHit.id);
            entries.push({localId:localHit.id});
            matchedLocal++;
            continue;
          }
          // YouTube / Spotify / Apple Music 未命中本地曲库时，依然完整写入歌单曲目与 routing 信息，
          // 确保导入后立即完整显示全部曲目，并可在点击播放时按音源顺位自动匹配已登录平台。
          if (['youtube', 'spotify', 'apple'].includes(preview.platform)) {
            const rawToken =
              track.externalUrl?.match(/[?&]v=([A-Za-z0-9_-]{6,40})/)?.[1] ||
              track.externalUrl?.match(/\/(?:track|song)\/([A-Za-z0-9._-]{4,60})/)?.[1] ||
              `${preview.playlistId.replace(/[^A-Za-z0-9._-]/g, '').slice(0, 24)}_${++fallbackSeq}`;
            const extId = `${preview.platform}:${rawToken.slice(0, 80)}`;
            if (!seenIds.has(extId)) {
              seenIds.add(extId);
              externalEntries++;
              const online: MediaRecord = {
                id: extId,
                name: displayName,
                kind: 'audio',
                url: '',
                missing: false,
                routing: { title: safeTitle, artist: safeArtist },
              };
              onlineTracks.push(online);
              entries.push({track:online});
            }
          }
        }

        const totalImported = localIds.length + onlineTracks.length;
        const descParts = [formatText('来源：{1}（共 {2} 首）', preview.platformName, preview.tracks.length)];
        if (directOnline > 0) descParts.push(formatText('已接入在线音源 {1} 首', directOnline));
        if (matchedLocal > 0) descParts.push(formatText('已匹配本地曲库 {1} 首', matchedLocal));
        if (externalEntries > 0) descParts.push(formatText('已收录外部曲目 {1} 首（点击按音源顺位匹配播放）', externalEntries));
        if (totalImported < preview.tracks.length) descParts.push(formatText('未导入 {1} 首', preview.tracks.length - totalImported));
        await options.api.importPlaylist(finalName, descParts.join(' · '), entries);

        try { await options.onImported(); }
        catch { options.notify?.(t('歌单已保存，列表刷新失败，请重新打开歌单。')); }
        const doneMsg = formatText('已导入「{1}」（共 {2} 首曲目）', finalName, totalImported) + (totalImported < preview.tracks.length ? ` · ${formatText('未导入 {1} 首', preview.tracks.length - totalImported)}` : '');
        options.notify?.(doneMsg);
        dialog.close();
      } catch (error) {
        status.textContent = (error as Error).message || uiTextTW('导入失败，请稍后重试。');
        importBtn.disabled = false;
      }
    };

    bar.append(titleInput, importBtn);
    previewHost.append(bar);

    const list = document.createElement('ol');
    list.className = 'ytm-list';
    for (const track of preview.tracks.slice(0, 120)) {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = track.artist ? `${track.title} — ${track.artist}` : track.title;
      li.append(label);
      if (track.externalUrl) {
        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'quiet';
        openBtn.textContent = uiTextTW('原平台');
        openBtn.onclick = () => void window.playlistImport?.openExternal(track.externalUrl!);
        li.append(openBtn);
      }
      list.append(li);
    }
    previewHost.append(list);
    if (preview.tracks.length > 120) {
      const more = document.createElement('p');
      more.className = 'ytm-status';
      more.textContent = formatText('仅预览前 120 首，导入将包含全部 {1} 首曲目。', preview.tracks.length);
      previewHost.append(more);
    }
  };

  form.onsubmit = async event => {
    event.preventDefault();
    const raw = input.value.trim();
    if (!raw) {
      status.textContent = uiTextTW('请先粘贴歌单分享链接。');
      return;
    }
    if (!window.playlistImport) {
      status.textContent = uiTextTW('请重启播放器以加载多平台歌单导入模块。');
      return;
    }
    parseBtn.disabled = true;
    status.textContent = uiTextTW('正在解析歌单信息…');
    previewHost.replaceChildren();
    currentPreview = null;
    try {
      const result = await window.playlistImport.parse(raw);
      status.textContent = formatText('已识别为 {1} 歌单「{2}」，共 {3} 首曲目。', result.platformName, result.title, result.tracks.length);
      renderPreview(result);
    } catch (error) {
      status.textContent = (error as Error).message || uiTextTW('解析歌单失败，请检查链接或网络。');
    } finally {
      parseBtn.disabled = false;
    }
  };
  void currentPreview;
}
