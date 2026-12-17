import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import {togetherOperationAction,TogetherSeekEcho} from './together-operation.js';
import {waitForTogetherReady} from './together-ready.js';
import type { CollectionApi } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import type {
  TogetherAccountStatus,
  TogetherPlayback,
  TogetherState,
  TogetherTrack,
} from '../../shared/listen-together.js';
import type { NeteaseTrack } from '../../shared/netease.js';
import { icon } from '../components/icons.js';
import type { Player } from '../playback/player.js';
import { rememberOnlineTracks } from './online-cover.js';
import {
  extractNeteaseSongId,
  getTrackNeteaseId,
  isValidNeteaseSongId,
  matchLocalTogetherRecord,
  resolveRecordNeteaseId,
  togetherTrackKey,
} from './listen-together-sync.js';

export interface ListenTogetherControllerOptions {
  /** 顶栏「一起听」触发按钮 */
  toggleButton: HTMLButtonElement;
  /** 播放器实例 */
  player: Player;
  /** 获取当前已导入的本地媒体库列表 */
  getRecords: () => MediaRecord[];
  /** 收藏与平台检索接口 */
  collection: CollectionApi;
  /** 引导打开「我的主页」登录网易云账号 */
  onOpenProfile: () => void;
  /** 全局轻提示回调 */
  onNotify: (message: string, duration?: number) => void;
}

/**
 * 挂载「网易云音乐官方一起听」前端抽屉与双向同步控制器：
 * - 复用用户已登录的网易云账号创建房间或接管手机/桌面端已有房间；
 * - 支持一键复制官方分享链接，或粘贴好友发来的整段分享文案 / `163cn.tv` 短链 / `music.163.com` 链接跨公网加入；
 * - 房间双方均可双向切歌、播放/暂停、拖动进度（带远端同步回声抑制）；
 * - 收到房间曲目时优先匹配本机无损音频播放，未命中时走已登录网易云直连音源；本机播放无损曲目时自动关联同曲网易云 ID 同步给好友。
 */
export function mountListenTogether(options: ListenTogetherControllerOptions): () => void {
  const { toggleButton, player, getRecords, collection, onOpenProfile, onNotify } = options;
  const api = window.listenTogether;
  if (!api) {
    toggleButton.hidden = true;
    return () => {};
  }

  const panel = document.createElement('section');
  panel.id = 'listen-together-panel';
  panel.className = 'listen-together-panel';
  panel.setAttribute('aria-label', uiTextTW('网易云一起听房间面板'));
  panel.hidden = true;
  document.body.append(panel);

  let state: TogetherState = {
    provider: 'netease',
    status: 'idle',
    role: null,
    canControl: false,
    members: [],
    songIds: [],
    rttMs: 0,
    clockOffsetMs: 0,
  };

  let neteaseLoggedIn: boolean | null = null;
  let existingRoom: TogetherAccountStatus | null = null;
  let checkingAccount = false;
  let busy = false;
  let inviteDraft = '';
  let localSourceNote = '';
  let localTrackReady = false;
  let activeSyncedTrackKey = '';
  let activeSyncedSongId = '';
  let resolveSeq = 0;

  // 本地曲目 ID / 元信息 → 网易云 songId 映射缓存，避免切歌重复搜索
  const neteaseIdCache = new Map<string, string>();

  // 远端状态写入本机播放器期间开启回声抑制，防止 HTMLMediaElement 事件反向重发指令形成乒乓循环
  let applyingRemoteState = false;
  const seekEcho=new TogetherSeekEcho();
  let alignedTrackKey='';
  const consumedOperations=new Set<string>();
  let suppressLocalReportUntil = 0;
  let lastLocalCommand: { songId: string; playing: boolean; positionMs: number; at: number } | null = null;
  let commandDebounceTimer: ReturnType<typeof setTimeout> | undefined;

  const isRoomActive = () =>
    state.status === 'connected' ||
    state.status === 'hosting' ||
    state.status === 'connecting' ||
    state.status === 'reconnecting';

  const canControlRoom = () => Boolean(state.canControl) && (state.status === 'connected' || state.status === 'hosting');

  /** 更新顶栏按钮样式与在线人数提示 */
  const renderToggleButton = () => {
    const active = isRoomActive();
    toggleButton.dataset.active = String(active);
    const count = state.members.length;
    const dot = active ? '<span class="together-live-dot" aria-hidden="true"></span>' : '';
    const suffix =
      state.status === 'reconnecting'
        ? ' · 重连'
        : state.status === 'connecting'
          ? ' · 连接中'
          : active && count > 0
            ? ` · ${count}`
            : '';
    toggleButton.innerHTML = `${icon('together')}<span>${uiTextTW('一起听')}${suffix}</span>${dot}`;
    toggleButton.title = active
      ? `${uiTextTW("网易云一起听进行中（")}${count || 1} 人在房）`
      : uiTextTW('网易云一起听（与好友跨网同步听歌）');
  };

  /** 将网易云曲目包装为播放器可播放的 MediaRecord */
  const buildNeteaseMediaRecord = (track: TogetherTrack, songId: string): MediaRecord => {
    const meta: NeteaseTrack = {
      id: songId,
      title: track.title || '网易云曲目',
      artist: track.artist || '',
      album: track.album || '',
      cover: '',
    };
    rememberOnlineTracks([meta]);
    void window.netease.lyrics(songId).catch(() => {});
    return {
      id: `netease:${songId}`,
      name: track.artist ? `${track.artist} - ${track.title}` : track.title || `网易云曲目 ${songId}`,
      kind: 'audio',
      url: `local-media://netease/${songId}`,
      missing: false,
    };
  };

  /** 为远端房间传来的网易云曲目解析最佳播放源（本机无损优先 → 网易云直连音源） */
  const resolveRoomTrackSource = (track: TogetherTrack, songId: string): { record: MediaRecord; label: string } => {
    const localHit = matchLocalTogetherRecord(track, getRecords());
    if (localHit) {
      neteaseIdCache.set(localHit.id, songId);
      return {
        record: localHit,
        label: localHit.kind === 'mv' ? '正在使用本机视频源同步聆听' : '已命中本机无损/本地音源同步播放',
      };
    }
    return {
      record: buildNeteaseMediaRecord(track, songId),
      label: '正在通过已登录网易云音源同步播放',
    };
  };

  /** 操作同步、播放独立：只在首次接入/切歌或收到一次明确指令时改变本机。 */
  const applySyncAdvice = async () => {
    if(!isRoomActive()||!localTrackReady||!player.current)return;
    const pb=state.playback;if(!pb)return;
    const key=togetherTrackKey(pb.track),operation=pb.operation;
    const action=togetherOperationAction(pb,key,alignedTrackKey,consumedOperations);
    if(action==='none')return;
    if(operation){consumedOperations.add(operation.id);if(consumedOperations.size>500)consumedOperations.delete(consumedOperations.values().next().value!);}
    alignedTrackKey=key;
    applyingRemoteState=true;suppressLocalReportUntil=Date.now()+900;
    try{
      // 普通 PLAY/PAUSE 只跟随启停，不顺手覆盖进度；SEEK 必须有主进程认证的操作身份。
      if(action==='align'||action==='seek'){
        const elapsed=pb.playing?Math.max(0,Date.now()-pb.atMs):0;
        const seconds=(pb.positionMs+elapsed)/1000;
        if(player.media.readyState>=1){const target=Number.isFinite(player.media.duration)?Math.min(player.media.duration,seconds):seconds;seekEcho.expect(key,target*1000);player.media.currentTime=target;}
      }
      player.media.playbackRate=1;
      if(pb.playing&&player.media.paused)void player.media.play().catch(()=>{});
      else if(!pb.playing&&!player.media.paused)player.media.pause();
    }finally{applyingRemoteState=false;}
  };

  /** 消费房间最新播放状态（房主与同伴双向共享同一套远端更新逻辑） */
  const consumeRoomPlayback = async (pb: TogetherPlayback | undefined) => {
    if (!isRoomActive()) return;
    if (!pb) {
      localSourceNote = '房间已连接，播放任意歌曲即可与好友同步共听';
      renderPanel();
      return;
    }

    const remoteSongId = getTrackNeteaseId(pb.track);
    if (!remoteSongId) return;

    const nextKey = togetherTrackKey(pb.track);
    const currentNeteaseId = player.current ? neteaseIdCache.get(player.current.id) ?? extractNeteaseSongId(player.current.id) : undefined;

    // 情况 A：本机已经在播放这首对应的曲目（无论是本机无损还是网易云音源），直接对齐进度与启停
    if ((nextKey === activeSyncedTrackKey || currentNeteaseId === remoteSongId) && player.current) {
      activeSyncedTrackKey = nextKey;
      activeSyncedSongId = remoteSongId;
      if(!localTrackReady&&player.media.readyState>=1)localTrackReady=true;
      if (localTrackReady) {
        void api.setReady(pb.revision, true).catch(() => {});
        await applySyncAdvice();
      }
      return;
    }

    // 情况 B：房间切换到了新曲目，按「本机无损优先 → 网易云直连」加载并追赶进度
    activeSyncedTrackKey = nextKey;
    activeSyncedSongId = remoteSongId;
    localTrackReady = false;
    const seq = ++resolveSeq;
    void api.setReady(pb.revision, false).catch(() => {});

    const resolved = resolveRoomTrackSource(pb.track, remoteSongId);
    localSourceNote = resolved.label;
    renderPanel();

    // 同步构造可视播放队列（优先匹配本机曲库）
    const queueRecords =
      pb.queue.length > 0
        ? pb.queue.map(qTrack => {
            const qId = getTrackNeteaseId(qTrack);
            if (!qId) return resolved.record;
            return resolveRoomTrackSource(qTrack, qId).record;
          })
        : [resolved.record];

    applyingRemoteState = true;
    suppressLocalReportUntil = Date.now() + 1200;
    const startSec = Math.max(0, pb.positionMs / 1000);
    seekEcho.expect(nextKey,startSec*1000);
    try {
      const ready=waitForTogetherReady(player,()=>seq===resolveSeq&&isRoomActive());
      void player.play(resolved.record, queueRecords, startSec).catch(()=>{});
      if(!await ready){localSourceNote='音源加载超时或曲目已切换，请检查歌曲权限与网络后重试；房间仍保持连接。';renderPanel();return;}
    } catch {
      // 交由播放器既有错误处理器提示（如 VIP 无权限）
    } finally {
      applyingRemoteState = false;
    }

    if (seq !== resolveSeq || !isRoomActive()) return;

    const finalizeReady = () => {
      if (seq !== resolveSeq || !isRoomActive()) return;
      const latestPb = state.playback ?? pb;
      if (!latestPb.playing) {
        applyingRemoteState = true;
        suppressLocalReportUntil = Date.now() + 650;
        player.media.pause();
        applyingRemoteState = false;
      }
      localTrackReady = true;
      renderPanel();
      void api.setReady(latestPb.revision, true).catch(() => {});
      void applySyncAdvice();
    };

    if (player.media.readyState >= 1) {
      finalizeReady();
    } else {
      player.media.addEventListener('loadedmetadata', finalizeReady, { once: true });
    }
  };

  /** 解析当前播放队列中已知的网易云曲目 ID 列表（最多 80 首，不额外对整条队列发海量搜索） */
  const collectKnownQueueSongIds = (primarySongId: string): string[] => {
    const ids: string[] = [primarySongId];
    for (const item of player.queue) {
      if (ids.length >= 80) break;
      const known = extractNeteaseSongId(item.id) ?? neteaseIdCache.get(item.id);
      if (known && !ids.includes(known)) ids.push(known);
    }
    return ids;
  };

  /** 将用户在本机触发的切歌、播放/暂停、拖动进度上报至网易云一起听房间 */
  const reportLocalPlayerAction = (kind: 'GOTO' | 'PLAY' | 'PAUSE' | 'SEEK') => {
    if (!canControlRoom() || applyingRemoteState || Date.now() < suppressLocalReportUntil) return;
    const current = player.current;
    if (!current) return;

    clearTimeout(commandDebounceTimer);
    commandDebounceTimer = setTimeout(async () => {
      if (!canControlRoom() || applyingRemoteState || !player.current) return;
      const targetItem = player.current;
      const songId = await resolveRecordNeteaseId(
        targetItem,
        (title, artist) => collection.searchPlatformLyrics('netease', title, artist),
        neteaseIdCache
      );
      if (!canControlRoom() || player.current?.id !== targetItem.id) return;

      if (!songId) {
        if (kind === 'GOTO') {
          localSourceNote = `《${targetItem.name}》未匹配到同曲网易云编号，仅在本机播放`;
          renderPanel();
          onNotify('一起听：这首本地曲目暂未匹配到网易云版本，仅在本机播放。', 3400);
        }
        return;
      }

      const playing = !player.media.paused;
      const posMs = Math.max(0, Math.min(86_400_000, Math.round((player.media.currentTime || 0) * 1000)));
      const effectiveCommand: 'GOTO' | 'PLAY' | 'PAUSE' | 'SEEK' =
        activeSyncedSongId && activeSyncedSongId !== songId
          ? 'GOTO'
          : kind === 'PLAY' || kind === 'PAUSE'
            ? playing
              ? 'PLAY'
              : 'PAUSE'
            : kind;

      alignedTrackKey=`netease:${songId}`;
      activeSyncedSongId = songId;
      activeSyncedTrackKey = `netease:${songId}`;
      localTrackReady = true;
      if (!targetItem.id.startsWith('netease:')) {
        localSourceNote = '本机无损播放中 · 已自动关联网易云曲目同步给好友';
      } else {
        localSourceNote = '已连接网易云房间 · 操作同步，播放独立';
      }
      lastLocalCommand = { songId, playing, positionMs: posMs, at: Date.now() };
      renderPanel();

      try {
        // 若切到了房间歌单之外的新歌，顺带更新一次房间歌单列表
        if (effectiveCommand === 'GOTO' && !state.songIds?.includes(songId)) {
          const nextIds = collectKnownQueueSongIds(songId);
          await api.syncPlaylist(nextIds).catch(() => {});
        }
        await api.reportCommand({
          commandType: effectiveCommand,
          songId,
          positionMs: posMs,
          playing,
        });
      } catch (error) {
        const msg = (error as Error).message.replace(/^Error invoking remote method '[^']+': Error: /, '');
        if (msg) onNotify(`${uiTextTW('一起听同步失败：')}${msg}`, 3200);
      }
    }, kind === 'SEEK' ? 180 : 90);
  };

  /** 打开面板时检查网易云登录态与账号是否已在手机端/其他端开启了一起听房间 */
  const refreshAccountAndRoomStatus = async () => {
    if (checkingAccount || isRoomActive()) return;
    checkingAccount = true;
    renderPanel();
    try {
      const status = await window.netease.status();
      neteaseLoggedIn = status.loggedIn;
      if (status.loggedIn && !isRoomActive()) {
        existingRoom = await api.checkStatus().catch(() => null);
      } else {
        existingRoom = null;
      }
    } catch {
      neteaseLoggedIn = false;
      existingRoom = null;
    } finally {
      checkingAccount = false;
      renderPanel();
    }
  };

  const esc = (text: string) =>
    text.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

  /** 渲染浮层抽屉 UI */
  const renderPanel = () => {
    renderToggleButton();
    if (panel.hidden) return;

    // 空闲态用户正在输入框打字时不覆盖重绘，保护输入焦点与选区
    const activeEl = document.activeElement;
    if (
      !isRoomActive() &&
      panel.contains(activeEl) &&
      (activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement) &&
      !busy
    ) {
      return;
    }

    // 1. 未登录网易云账号：清晰引导前往个人主页扫码/网页登录
    if (!isRoomActive() && neteaseLoggedIn === false) {
      panel.innerHTML = `
        <div class="together-head">
          <div>
            <strong>${uiTextTW("网易云一起听")}</strong>
            <small>${uiTextTW("操作同步，平时各自播放")}</small>
          </div>
          <button type="button" class="together-close" data-together-close aria-label="收起面板">×</button>
        </div>
        <div class="together-now-card">
          <span class="together-eyebrow">${uiTextTW("需要登录账号")}</span>
          <strong>${uiTextTW("尚未登录网易云音乐")}</strong>
          <small>${uiTextTW("网易云官方「一起听」需要使用你本人的网易云账号建立房间或接受好友邀请（登录凭证仅加密保存在本机）。")}</small>
        </div>
        <button type="button" class="primary together-full-btn" data-together-go-login>${uiTextTW("前往个人主页登录网易云")}</button>
        <button type="button" class="quiet together-full-btn" data-together-recheck ${checkingAccount ? 'disabled' : ''}>
          ${checkingAccount ? '正在检查登录状态…' : '我已登录，重新检查'}
        </button>
      `;
      panel.querySelector('[data-together-close]')?.addEventListener('click', closePanel);
      panel.querySelector('[data-together-go-login]')?.addEventListener('click', () => {
        closePanel();
        onOpenProfile();
      });
      panel.querySelector('[data-together-recheck]')?.addEventListener('click', () => void refreshAccountAndRoomStatus());
      return;
    }

    // 2. 已登录、尚未在播放器内接入房间：支持接管现有手机端房间、一键创建新房、或粘贴好友分享文案/短链加入
    if (!isRoomActive()) {
      const attachCard =
        existingRoom?.inRoom && existingRoom.roomId
          ? `<div class="together-attach-card">
              <div>
                <span class="together-eyebrow">发现进行中的房间</span>
                <strong>${uiTextTW('当前网易云账号已在「一起听」中')}</strong>
                <small>${
                  existingRoom.members.length
                    ? `房内成员：${existingRoom.members.map(m => esc(m.name)).join('、')}`
                    : '可直接接管同步至本播放器（保留原房间歌单）'
                }</small>
              </div>
              <button type="button" class="primary together-full-btn" data-together-attach ${busy ? 'disabled' : ''}>
                ${busy ? '正在接入…' : '一键接入当前房间'}
              </button>
            </div>`
          : '';

      panel.innerHTML = `
        <div class="together-head">
          <div>
            <strong>${uiTextTW("网易云一起听")}</strong>
            <small>${uiTextTW("支持与手机 / 桌面网易云 App 好友跨网互通")}</small>
          </div>
          <button type="button" class="together-close" data-together-close aria-label="收起面板">×</button>
        </div>
        ${attachCard}
        <div class="together-create-box">
          <button type="button" class="primary together-full-btn" data-together-create ${busy || checkingAccount ? 'disabled' : ''}>
            ${busy ? '正在连接网易云房间…' : checkingAccount ? uiTextTW('正在检查账号状态…') : uiTextTW('创建网易云一起听房间')}
          </button>
        </div>
        <div class="together-divider"><span>${uiTextTW("或粘贴好友的网易云邀请加入")}</span></div>
        <div class="together-join-box">
          <div class="together-join-row">
            <input type="text" data-together-invite maxlength="2000" value="${esc(inviteDraft)}" placeholder="${uiTextTW("粘贴分享整段文字、163cn.tv 短链或邀请链接")}" autocomplete="off" spellcheck="false" ${busy ? 'disabled' : ''}>
            <button type="button" class="quiet" data-together-paste ${busy ? 'disabled' : ''}>${uiTextTW("粘贴")}</button>
          </div>
          <button type="button" class="secondary together-full-btn" data-together-join ${busy ? 'disabled' : ''}>${uiTextTW("接受邀请加入房间")}</button>
        </div>
        ${state.error ? `<p class="together-error">${esc(state.error)}</p>` : ''}
        <p class="together-footnote">${uiTextTW("支持双方共同切歌与调整进度；收到房间歌曲时将自动优先播放你本机导入的无损版本。")}</p>
      `;
      bindIdleEvents();
      return;
    }

    // 3. 在房活跃态：展示连接状态、复制官方邀请链接、当前同步歌曲、成员头像与房间共享歌单
    const statusLabel =
      state.status === 'reconnecting'
        ? '网络波动重连中…'
        : state.status === 'connecting'
          ? '正在同步房间…'
          : '网易云一起听 · 已连接';
    const rttBadge =
      state.rttMs > 0
        ? `<span class="together-rtt" title="网易云接口往返耗时">${Math.round(state.rttMs)} ms</span>`
        : '';
    const pb = state.playback;
    const syncedSongText = pb
      ? `${pb.track.artist ? `${pb.track.artist} - ` : ''}${pb.track.title}`
      : '播放任意歌曲即可同步至房间';
    const subNote =
      localSourceNote ||
      (pb ? (pb.playing ? '双方可随时切歌、暂停或拖动进度' : '房间已暂停') : '等待选择第一首歌曲…');

    const queueItems = (pb?.queue ?? []).slice(0, 12);

    panel.innerHTML = `
      <div class="together-head">
        <div class="together-badges">
          <span class="together-role-badge" data-status="${esc(state.status)}">${esc(statusLabel)}</span>
          ${rttBadge}
        </div>
        <div class="together-head-actions">
          <button type="button" class="quiet together-leave-btn" data-together-leave>${uiTextTW("结束一起听")}</button>
          <button type="button" class="together-close" data-together-close aria-label="收起面板">×</button>
        </div>
      </div>

      ${
        state.invite
          ? `<div class="together-invite-card">
              <div>
                <small>${uiTextTW("发给微信 / QQ / 网易云好友即可点击加入")}</small>
                <code title="${esc(state.invite)}">${esc(state.invite)}</code>
              </div>
              <button type="button" class="quiet" data-together-copy>${uiTextTW("复制链接")}</button>
            </div>`
          : ''
      }

      <div class="together-now-card">
        <span class="together-eyebrow">${pb?.playing ? '正在同步共听' : '当前房间曲目'}</span>
        <strong>${esc(syncedSongText)}</strong>
        <small>${esc(subNote)}</small>
      </div>

      <div class="together-members">
        <div class="together-members-head">
          <span>在房同伴（${state.members.length || 1}）</span>
          <small>${uiTextTW("双方均可切歌与控播")}</small>
        </div>
        <div class="together-member-list">
          ${
            state.members.length
              ? state.members
                  .map(
                    (m, idx) => `
                  <div class="together-member" data-ready="true">
                    ${
                      m.avatarUrl
                        ? `<img class="together-avatar" src="${esc(m.avatarUrl)}" alt="">`
                        : `<span class="together-avatar-fallback" aria-hidden="true">${esc(m.name.slice(0, 1) || '♪')}</span>`
                    }
                    <strong>${esc(m.name)}</strong>
                    ${idx === 0 && state.role === 'host' ? ("<span class=\"together-host-tag\">" + uiTextTW("发起人") + "</span>") : ''}
                    <small>${uiTextTW("在线")}</small>
                  </div>`
                  )
                  .join('')
              : ("<p class=\"together-empty-members\">" + uiTextTW("正在等待好友点击邀请链接加入…") + "</p>")}
        </div>
      </div>

      ${
        queueItems.length > 1
          ? `<details class="together-queue-box">
              <summary>房间同步歌单（${pb?.queue.length ?? queueItems.length} 首）</summary>
              <div class="together-queue-list">
                ${queueItems
                  .map(item => {
                    const sid = getTrackNeteaseId(item) ?? '';
                    const isCurrent = sid && sid === getTrackNeteaseId(pb?.track);
                    return `<button type="button" data-together-jump="${esc(sid)}" aria-current="${String(Boolean(isCurrent))}" ${sid ? '' : 'disabled'}>
                      ${esc(item.artist ? `${item.artist} - ${item.title}` : item.title)}
                    </button>`;
                  })
                  .join('')}
              </div>
            </details>`
          : ''
      }

      ${state.error ? `<p class="together-error">${esc(state.error)}</p>` : ''}
    `;
    bindActiveEvents();
  };

  /** 绑定空闲态建房、接管现有房间、粘贴邀请链接交互 */
  const bindIdleEvents = () => {
    panel.querySelector<HTMLButtonElement>('[data-together-close]')?.addEventListener('click', closePanel);
    const inviteInput = panel.querySelector<HTMLInputElement>('[data-together-invite]');
    inviteInput?.addEventListener('input', () => {
      inviteDraft = inviteInput.value;
    });

    panel.querySelector<HTMLButtonElement>('[data-together-paste]')?.addEventListener('click', async () => {
      try {
        const clip = (await navigator.clipboard.readText()).trim();
        if (clip && inviteInput) {
          inviteDraft = clip;
          inviteInput.value = clip;
        }
      } catch {
        onNotify(uiTextTW('无法读取剪贴板，请直接按 Ctrl+V 粘贴邀请内容。').replace('Ctrl+V', window.macDesktop ? '⌘V' : 'Ctrl+V'), 2600);
      }
    });

    panel.querySelector<HTMLButtonElement>('[data-together-attach]')?.addEventListener('click', async () => {
      busy = true;
      renderPanel();
      try {
        alignedTrackKey='';consumedOperations.clear();seekEcho.clear();
      activeSyncedTrackKey = '';
        activeSyncedSongId = '';
        localTrackReady = false;
        state = await api.attachCurrentRoom();
        busy = false;
        existingRoom = null;
        renderPanel();
        if (state.playback) void consumeRoomPlayback(state.playback);
        onNotify('已成功接入当前网易云一起听房间！', 3200);
      } catch (error) {
        busy = false;
        const message = (error as Error).message.replace(/^Error invoking remote method '[^']+': Error: /, '');
        state = { ...state, error: message };
        renderPanel();
      }
    });

    panel.querySelector<HTMLButtonElement>('[data-together-create]')?.addEventListener('click', async () => {
      busy = true;
      renderPanel();
      try {
        let initialSongId: string | undefined;
        let initialSongIds: string[] | undefined;
        if (player.current) {
          const matchedId = await resolveRecordNeteaseId(
            player.current,
            (title, artist) => collection.searchPlatformLyrics('netease', title, artist),
            neteaseIdCache
          );
          if (matchedId) {
            initialSongId = matchedId;
            initialSongIds = collectKnownQueueSongIds(matchedId);
            activeSyncedSongId = matchedId;
            activeSyncedTrackKey = `netease:${matchedId}`;
            localTrackReady = true;
          }
        }
        state = await api.createRoom(
          initialSongId ? { songId: initialSongId, songIds: initialSongIds } : undefined
        );
        busy = false;
        existingRoom = null;
        renderPanel();
        if (state.invite) {
          const shareText = state.playback?.track?.title
            ? `邀你一起听《${state.playback.track.title}》 ${state.invite}`
            : `邀你来网易云一起听歌 ${state.invite}`;
          void navigator.clipboard.writeText(shareText).catch(() => {});
          onNotify('已创建网易云一起听房间，邀请链接已复制，快发给好友吧！', 4000);
        }
        if (state.playback && !initialSongId) {
          void consumeRoomPlayback(state.playback);
        }
      } catch (error) {
        busy = false;
        const message = (error as Error).message.replace(/^Error invoking remote method '[^']+': Error: /, '');
        if (message.includes('登录')) neteaseLoggedIn = false;
        state = { ...state, error: message };
        renderPanel();
      }
    });

    const triggerJoin = async () => {
      const raw = (inviteInput?.value ?? inviteDraft).trim();
      if (!raw) {
        onNotify('请先粘贴好友发来的网易云一起听分享文案或链接。', 2600);
        inviteInput?.focus();
        return;
      }
      inviteDraft = raw;
      busy = true;
      renderPanel();
      try {
        alignedTrackKey='';consumedOperations.clear();seekEcho.clear();
      activeSyncedTrackKey = '';
        activeSyncedSongId = '';
        localTrackReady = false;
        localSourceNote = '';
        state = await api.joinRoom(raw);
        busy = false;
        existingRoom = null;
        inviteDraft = '';
        renderPanel();
        if (state.playback) void consumeRoomPlayback(state.playback);
        onNotify('已加入好友的网易云一起听房间！', 3200);
      } catch (error) {
        busy = false;
        const message = (error as Error).message.replace(/^Error invoking remote method '[^']+': Error: /, '');
        if (message.includes('登录')) neteaseLoggedIn = false;
        state = { ...state, error: message };
        renderPanel();
      }
    };

    panel.querySelector<HTMLButtonElement>('[data-together-join]')?.addEventListener('click', () => void triggerJoin());
    inviteInput?.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        void triggerJoin();
      }
    });
  };

  /** 绑定在房态复制分享文案、跳选房间歌单曲目与结束房间交互 */
  const bindActiveEvents = () => {
    panel.querySelector<HTMLButtonElement>('[data-together-close]')?.addEventListener('click', closePanel);
    panel.querySelector<HTMLButtonElement>('[data-together-copy]')?.addEventListener('click', async () => {
      if (!state.invite) return;
      const shareText = state.playback?.track?.title
        ? `邀你一起听《${state.playback.track.title}》 ${state.invite}`
        : `邀你来网易云一起听歌 ${state.invite}`;
      try {
        await navigator.clipboard.writeText(shareText);
        onNotify('网易云一起听邀请文案已复制到剪贴板！', 2600);
      } catch {
        onNotify('复制失败，请手动复制面板中的链接。', 2600);
      }
    });

    panel.querySelectorAll<HTMLButtonElement>('[data-together-jump]').forEach(btn => {
      btn.onclick = async () => {
        const sid = btn.dataset.togetherJump;
        if (!isValidNeteaseSongId(sid) || !canControlRoom()) return;
        const targetTrack = state.playback?.queue.find(q => getTrackNeteaseId(q) === sid);
        if (targetTrack) {
          const resolved = resolveRoomTrackSource(targetTrack, sid);
          localSourceNote = resolved.label;
          applyingRemoteState = true;
          suppressLocalReportUntil = Date.now() + 900;
          await player.play(resolved.record, player.queue.length ? player.queue : [resolved.record], 0).catch(() => {});
          applyingRemoteState = false;
        }
        activeSyncedSongId = sid;
        activeSyncedTrackKey = `netease:${sid}`;
        localTrackReady = true;
        lastLocalCommand = { songId: sid, playing: true, positionMs: 0, at: Date.now() };
        await api.reportCommand({ commandType: 'GOTO', songId: sid, positionMs: 0, playing: true }).catch(() => {});
      };
    });

    panel.querySelector<HTMLButtonElement>('[data-together-leave]')?.addEventListener('click', async () => {
      resolveSeq++;
      alignedTrackKey='';consumedOperations.clear();seekEcho.clear();
      activeSyncedTrackKey = '';
      activeSyncedSongId = '';
      localTrackReady = false;
      localSourceNote = '';
      lastLocalCommand = null;
      player.media.playbackRate = 1;
      await api.leaveRoom().catch(() => {});
      state = {
        provider: 'netease',
        status: 'idle',
        role: null,
        canControl: false,
        members: [],
        songIds: [],
        rttMs: 0,
        clockOffsetMs: 0,
      };
      existingRoom = null;
      renderPanel();
      onNotify('已结束网易云一起听。', 2400);
    });
  };

  const openPanel = () => {
    panel.hidden = false;
    toggleButton.setAttribute('aria-expanded', 'true');
    renderPanel();
    if (!isRoomActive()) void refreshAccountAndRoomStatus();
  };

  const closePanel = () => {
    panel.hidden = true;
    toggleButton.setAttribute('aria-expanded', 'false');
  };

  toggleButton.onclick = () => {
    if (panel.hidden) openPanel();
    else closePanel();
  };

  const onDocPointerDown = (event: PointerEvent) => {
    if (panel.hidden) return;
    const target = event.target as Node;
    if (!panel.contains(target) && !toggleButton.contains(target)) {
      closePanel();
    }
  };
  const onDocKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.stopPropagation();
      closePanel();
    }
  };
  document.addEventListener('pointerdown', onDocPointerDown);
  document.addEventListener('keydown', onDocKeyDown, true);

  // 1. 按对接规范：最先订阅主进程房间状态推送
  const unsubscribeRoom = api.onRoomEvent(event => {
    if (event.type !== 'state') return;
    const wasActive = isRoomActive();
    const prevError = state.error;
    state = event.state;

    if (!isRoomActive() && wasActive) {
      resolveSeq++;
      alignedTrackKey='';consumedOperations.clear();seekEcho.clear();
      activeSyncedTrackKey = '';
      activeSyncedSongId = '';
      localTrackReady = false;
      localSourceNote = '';
      lastLocalCommand = null;
      player.media.playbackRate = 1;
      if (state.error && state.error !== prevError) {
        onNotify(`一起听已结束：${state.error}`, 4200);
      }
    } else if (isRoomActive()) {
      void consumeRoomPlayback(state.playback);
    }
    renderPanel();
  });

  // 2. 绑定本机用户控播事件（双方均可切歌、启停、拖动进度；绝不按秒强发 seek）
  const onTrackSession = () => reportLocalPlayerAction('GOTO');
  const onMediaPlay = (event:Event) => {if(event.target===player.media)reportLocalPlayerAction('PLAY');};
  const onMediaPause = (event:Event) => {if(event.target===player.media)reportLocalPlayerAction('PAUSE');};
  const onMediaSeeked = (event:Event) => {if(event.target!==player.media)return;if(seekEcho.consume(activeSyncedTrackKey,(player.media.currentTime||0)*1000))return;reportLocalPlayerAction('SEEK');};

  player.addEventListener('play-session', onTrackSession);
  for (const media of [player.audio, player.video]) {
    media.addEventListener('play', onMediaPlay);
    media.addEventListener('pause', onMediaPause);
    media.addEventListener('seeked', onMediaSeeked);
  }

  // 只采样本机真实进度供官方心跳使用，不发控播命令，也不据此校准本机。
  const sampleTicker=setInterval(()=>{
    if(!isRoomActive()||!localTrackReady||!player.current)return;
    const songId=neteaseIdCache.get(player.current.id)??extractNeteaseSongId(player.current.id);
    if(songId)void api.samplePlayback({songId,positionMs:Math.max(0,Math.round((player.media.currentTime||0)*1000)),playing:!player.media.paused}).catch(()=>{});
  },1500);

  // 初始化读取一次主进程房间快照
  renderToggleButton();
  void api
    .getState()
    .then(snapshot => {
      state = snapshot;
      if (isRoomActive() && state.playback) void consumeRoomPlayback(state.playback);
      renderPanel();
    })
    .catch(() => {});

  return () => {
    player.audio.playbackRate=player.video.playbackRate=1;
    clearTimeout(commandDebounceTimer);
    clearInterval(sampleTicker);
    unsubscribeRoom();
    document.removeEventListener('pointerdown', onDocPointerDown);
    document.removeEventListener('keydown', onDocKeyDown, true);
    player.removeEventListener('play-session', onTrackSession);
    for (const media of [player.audio, player.video]) {
      media.removeEventListener('play', onMediaPlay);
      media.removeEventListener('pause', onMediaPause);
      media.removeEventListener('seeked', onMediaSeeked);
    }
    panel.remove();
  };
}
