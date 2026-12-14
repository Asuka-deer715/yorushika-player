import { formatText, t, traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type { CollectionApi } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import type { ImportedPlaylistPreview } from '../../shared/playlist-import.js';
import { openYouTubeMusicImport } from './youtube-music-view.js';

/** 规范化歌名用于本机曲库轻匹配（去除括号后缀、空白与大小写差异）。 */
function normalizeMatchKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[（(][^）)]*[）)]/g, '')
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
        const finalName = titleInput.value.trim() || preview.title || `${preview.platformName} 歌单`;
        const playlists = await options.api.createPlaylist(finalName);
        const created = playlists.at(-1);
        if (!created) throw new Error('创建本地歌单失败');

        // 优先使用自带三平台音源 ID；海外平台自动按歌名匹配本地曲库
        const localByKey = new Map<string, MediaRecord>();
        for (const rec of options.records) {
          if (rec.kind !== 'audio' || rec.missing) continue;
          const key = normalizeMatchKey(rec.name);
          if (key && !localByKey.has(key)) localByKey.set(key, rec);
        }

        const localIds: string[] = [];
        const onlineTracks: MediaRecord[] = [];
        const seenIds = new Set<string>();
        let matchedLocal = 0;
        let directOnline = 0;
        for (const track of preview.tracks) {
          if (track.mediaId && !seenIds.has(track.mediaId)) {
            seenIds.add(track.mediaId);
            directOnline++;
            onlineTracks.push({
              id: track.mediaId,
              name: track.artist ? `${track.artist} - ${track.title}` : track.title,
              kind: 'audio',
              url: '',
              missing: false,
            });
            continue;
          }
          const trackKey = normalizeMatchKey(track.title);
          const localHit =
            localByKey.get(trackKey) ||
            options.records.find(
              rec => rec.kind === 'audio' && !rec.missing && trackKey.length >= 2 && normalizeMatchKey(rec.name).includes(trackKey),
            );
          if (localHit && !seenIds.has(localHit.id)) {
            seenIds.add(localHit.id);
            localIds.push(localHit.id);
            matchedLocal++;
          }
        }

        const totalImported = localIds.length + onlineTracks.length;
        const descParts = [`来源：${preview.platformName}（共 ${preview.tracks.length} 首）`];
        if (directOnline > 0) descParts.push(`已接入在线音源 ${directOnline} 首`);
        if (matchedLocal > 0) descParts.push(`已匹配本地曲库 ${matchedLocal} 首`);
        if (totalImported < preview.tracks.length) {
          descParts.push(`其余 ${preview.tracks.length - totalImported} 首可在下方原平台查看或等待后续插件源`);
        }
        await options.api.setPlaylistDescription(created.id, descParts.join(' · '));
        if (localIds.length > 0) {
          await options.api.addToPlaylist(created.id, localIds);
        }
        for (const online of onlineTracks) {
          await options.api.addOnlineToPlaylist(created.id, online);
        }

        await options.onImported();
        const doneMsg = formatText('已导入「{1}」（关联可播曲目 {2} / {3} 首）', finalName, totalImported, preview.tracks.length);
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
