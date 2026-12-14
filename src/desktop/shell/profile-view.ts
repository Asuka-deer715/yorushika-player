import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import { mountPlatformAccount } from './platform-account-view.js';
import { pickProfileAvatar } from './profile-menu.js';
import { mountNeteaseAccount } from '../online/netease-account-view.js';
import {
  loadSourceOrder,
  moveSourceOrder,
  rankSources,
  saveSourceOrder,
  type SourceId,
  type SourceState,
} from '../online/source-routing.js';
import type { NeteaseTrack } from '../../shared/netease.js';
import type { PlatformPlaylist } from '../../shared/platform-accounts.js';
import type { CollectionApi } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import { likedSourceLabel, savedTrackLabel } from '../playlists/liked-tracks.js';

export interface ProfileLikedDeps {
  api: CollectionApi;
  records: MediaRecord[];
  displayName: (raw: string) => string;
  onPlayTrack: (item: MediaRecord, queue: MediaRecord[]) => void;
  onNotify: (message: string) => void;
}

const NAMES: Record<SourceId, string> = {
  netease: uiTextTW('网易云音乐'),
  qq: uiTextTW('QQ 音乐'),
  kugou: uiTextTW('酷狗音乐'),
};

/** 挂载「我的主页」：聚合「我喜欢」、多平台歌单、按需账号管理以及可自定义顺序的音源优先级面板。 */
export function mountProfileView(
  host: HTMLElement,
  play: (platform: SourceId, tracks: NeteaseTrack[], index: number) => void,
  likedDeps?: ProfileLikedDeps
) {
  host.classList.add('profile-page');

  const hero = document.createElement('header');
  hero.className = 'profile-hero';
  const portraitBtn = document.createElement('button');
  portraitBtn.type = 'button';
  portraitBtn.className = 'profile-portrait-button';
  portraitBtn.title = uiTextTW('点击更换头像');
  portraitBtn.setAttribute('aria-label', uiTextTW('点击更换头像'));
  const portrait = document.createElement('img');
  portrait.className = 'profile-portrait';
  portrait.src = localStorage.getItem('desktop-custom-avatar') || 'assets/elma.svg';
  portrait.alt = '';
  portraitBtn.append(portrait);
  portraitBtn.onclick = () => pickProfileAvatar();

  const identity = document.createElement('div');
  identity.className = 'profile-identity';
  const eyebrow = document.createElement('span');
  eyebrow.className = 'profile-eyebrow';
  eyebrow.textContent = 'YOUR LISTENING SPACE';
  const heading = document.createElement('h1');
  heading.textContent = uiTextTW('我的主页');
  const note = document.createElement('p');
  note.textContent = uiTextTW('收藏喜欢的声音，继续自己的故事。');
  identity.append(eyebrow, heading, note);
  hero.append(portraitBtn, identity);

  const lists = document.createElement('section');
  lists.className = 'profile-library';
  const title = document.createElement('h2');
  title.textContent = uiTextTW('我的歌单');
  const refresh = document.createElement('button');
  refresh.type = 'button';
  refresh.className = 'quiet';
  refresh.textContent = uiTextTW('刷新歌单');
  const sectionHead = document.createElement('div');
  sectionHead.className = 'profile-section-head';
  const titleWrap = document.createElement('div');
  const label = document.createElement('span');
  label.className = 'profile-eyebrow';
  label.textContent = 'YOUR COLLECTION';
  titleWrap.append(label, title);
  sectionHead.append(titleWrap, refresh);

  const tabs = document.createElement('div');
  tabs.className = 'profile-platform-tabs';
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', uiTextTW('歌单来源'));
  const content = document.createElement('div');
  content.className = 'profile-playlists';
  lists.append(sectionHead, tabs, content);

  const accounts = document.createElement('aside');
  accounts.className = 'profile-accounts';
  const accountHeading = document.createElement('div');
  accountHeading.className = 'profile-section-head';
  const accountTitle = document.createElement('h2');
  accountTitle.textContent = uiTextTW('连接的账号');
  const checkAllAccountsBtn = document.createElement('button');
  checkAllAccountsBtn.type = 'button';
  checkAllAccountsBtn.className = 'quiet';
  checkAllAccountsBtn.textContent = uiTextTW('一键检查');
  accountHeading.append(accountTitle, checkAllAccountsBtn);

  // 可由用户手动调整顺序的音源优先级面板
  const routingBox = document.createElement('section');
  routingBox.className = 'profile-routing';
  const routingHead = document.createElement('div');
  routingHead.className = 'profile-routing-head';
  const routingTitle = document.createElement('span');
  routingTitle.className = 'profile-routing-title';
  routingTitle.textContent = uiTextTW('音源优先级');
  const routingSummary = document.createElement('small');
  routingSummary.className = 'profile-routing-summary';
  routingSummary.textContent = uiTextTW('按需检查');
  routingHead.append(routingTitle, routingSummary);
  const routingList = document.createElement('div');
  routingList.className = 'profile-routing-list';
  routingBox.append(routingHead, routingList);

  const account = document.createElement('section');
  account.className = 'netease-account';
  accounts.append(accountHeading, routingBox, account);

  const layout = document.createElement('div');
  layout.className = 'profile-layout';
  layout.append(lists, accounts);
  host.append(hero, layout);

  let platform: SourceId | 'liked' = likedDeps?.api.likedTracks ? 'liked' : 'netease';
  let generation = 0;
  let routingGeneration = 0;
  let preferredOrder: SourceId[] = loadSourceOrder();
  let latestStates: Map<SourceId, SourceState> = new Map();

  /** 渲染可调优先级的平台顺位列表，确保平台名称不折行且即时持久化。 */
  const renderRouting = () => {
    const states: SourceState[] = preferredOrder.map(
      id => latestStates.get(id) ?? { id, connected: false, member: 'unknown', available: false }
    );
    const rankedPlayable = rankSources(states, preferredOrder, true);
    routingSummary.textContent = !latestStates.size
      ? uiTextTW('刷新时检查音源')
      : rankedPlayable.length
        ? `${uiTextTW("当前直连：")}${rankedPlayable.map(s => NAMES[s.id]).join(' → ')}`
        : uiTextTW('暂无可直连音源');

    routingList.replaceChildren();
    preferredOrder.forEach((id, index) => {
      const state = latestStates.get(id);
      const row = document.createElement('div');
      row.className = 'profile-routing-item';
      row.dataset.connected = String(Boolean(state?.connected));

      const rankNum = document.createElement('span');
      rankNum.className = 'profile-routing-rank';
      rankNum.textContent = String(index + 1);

      const info = document.createElement('div');
      info.className = 'profile-routing-info';
      const nameEl = document.createElement('strong');
      nameEl.textContent = NAMES[id];
      const badge = document.createElement('small');
      if (!state) {
        badge.textContent = uiTextTW('尚未检查');
      } else if (!state.connected) {
        badge.textContent = uiTextTW('未连接');
      } else if (state.available) {
        badge.textContent = state.member === 'yes' ? uiTextTW('可直连 · 会员') : uiTextTW('可直连');
      } else {
        badge.textContent = state.member === 'yes' ? uiTextTW('仅歌单 · 会员') : uiTextTW('仅歌单同步');
      }
      info.append(nameEl, badge);

      const controls = document.createElement('div');
      controls.className = 'profile-routing-controls';
      const up = document.createElement('button');
      up.type = 'button';
      up.className = 'quiet';
      up.textContent = '↑';
      up.title = `提高 ${NAMES[id]}${uiTextTW(" 优先级")}`;
      up.setAttribute('aria-label', `提高 ${NAMES[id]}${uiTextTW(" 优先级")}`);
      up.disabled = index === 0;
      up.onclick = () => {
        preferredOrder = saveSourceOrder(moveSourceOrder(preferredOrder, id, -1));
        renderRouting();
      };

      const down = document.createElement('button');
      down.type = 'button';
      down.className = 'quiet';
      down.textContent = '↓';
      down.title = `降低 ${NAMES[id]}${uiTextTW(" 优先级")}`;
      down.setAttribute('aria-label', `降低 ${NAMES[id]}${uiTextTW(" 优先级")}`);
      down.disabled = index === preferredOrder.length - 1;
      down.onclick = () => {
        preferredOrder = saveSourceOrder(moveSourceOrder(preferredOrder, id, 1));
        renderRouting();
      };

      controls.append(up, down);
      row.append(rankNum, info, controls);
      routingList.append(row);
    });
  };

  /** 读取三端真实登录与会员状态并刷新音源优先级列表。 */
  const refreshRouting = async (force = false) => {
    const ticket = ++routingGeneration;
    renderRouting();
    const settled = await Promise.allSettled([
      window.netease.status(),
      window.platformAccounts.status('qq', force),
      window.platformAccounts.status('kugou', force),
    ]);
    if (!host.isConnected || ticket !== routingGeneration) return;

    const toState = (
      id: SourceId,
      result: PromiseSettledResult<{ loggedIn: boolean; member?: 'yes' | 'no' | 'unknown' }>
    ): SourceState => {
      if (result.status !== 'fulfilled') return { id, connected: false, member: 'unknown', available: false };
      return {
        id,
        connected: result.value.loggedIn,
        member: result.value.loggedIn ? (result.value.member ?? 'unknown') : 'unknown',
        // 三平台均已接入合法直连流代理；每首歌曲仍由主进程逐次校验完整播放权限
        available: result.value.loggedIn,
      };
    };

    latestStates = new Map<SourceId, SourceState>([
      ['netease', toState('netease', settled[0])],
      ['qq', toState('qq', settled[1])],
      ['kugou', toState('kugou', settled[2])],
    ]);
    renderRouting();
  };

  /** 打开某个歌单的曲目列表（共用 generation 防止切标签或连点时旧请求覆盖新画面）。 */
  const openPlaylist = async (active: SourceId, list: PlatformPlaylist) => {
    const request = ++generation;
    content.textContent = uiTextTW('正在读取歌曲…');
    try {
      const tracks =
        active === 'netease'
          ? await window.netease.tracks(list.id)
          : await window.platformAccounts.tracks(active, list.id);
      if (!host.isConnected || request !== generation) return;

      content.replaceChildren();
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'quiet';
      back.textContent = `← 返回${NAMES[active]}${uiTextTW("歌单")}`;
      back.onclick = () => void load();
      content.append(back);

      if (!tracks.length) {
        const empty = document.createElement('p');
        empty.textContent = uiTextTW('这个歌单里没有可显示的歌曲。');
        content.append(empty);
        return;
      }

      for (const [i, track] of tracks.entries()) {
        const row = document.createElement('div');
        row.className = 'source-row';
        const labelEl = document.createElement('span');
        const detail = [track.artist, track.album].filter(Boolean).join(' · ');
        labelEl.textContent = detail ? `${track.title} · ${detail}` : track.title;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'quiet';
        // 三平台均已接入原生直连音频流：在 QQ/酷狗/网易云歌单中点播放直接按当前平台原曲 ID 播放，不再绕路重搜网易云
        button.textContent = '播放';
        button.onclick = () => play(active, tracks, i);
        row.append(labelEl, button);
        content.append(row);
      }
    } catch {
      if (host.isConnected && request === generation) {
        content.textContent = `${uiTextTW("读取")}${NAMES[active]}${uiTextTW("歌单歌曲失败，请稍后重试。")}`;
      }
    }
  };

  const load = async (force = false) => {
    const active = platform;
    const request = ++generation;
    for (const b of tabs.querySelectorAll<HTMLButtonElement>('button')) {
      b.setAttribute('aria-pressed', String(b.dataset.platform === active));
    }
    if (active === 'liked') {
      if (!likedDeps?.api.likedTracks) {
        content.textContent = uiTextTW('暂时无法读取我喜欢。');
        return;
      }
      content.textContent = uiTextTW('正在读取我喜欢…');
      try {
        const saved = await likedDeps.api.likedTracks();
        if (!host.isConnected || request !== generation) return;
        const queue = saved.map(item => likedDeps.records.find(r => r.id === item.id) ?? item);
        const label = savedTrackLabel(queue);
        content.replaceChildren();
        if (!queue.length) {
          content.textContent = uiTextTW('还没有喜欢的歌曲。点击左下角播放栏歌名旁的爱心即可加入。');
          return;
        }
        for (const item of queue) {
          const row = document.createElement('div');
          row.className = 'source-row profile-liked-row';
          const labelEl = document.createElement('span');
          const display = label(item, item.kind === 'audio' ? likedDeps.displayName(item.name) : item.name);
          labelEl.title = display;
          labelEl.textContent = `${display} · ${likedSourceLabel(item.id)}`;
          const actions = document.createElement('div');
          actions.className = 'profile-liked-actions';
          const playBtn = document.createElement('button');
          playBtn.type = 'button';
          playBtn.className = 'quiet';
          playBtn.textContent = '播放';
          playBtn.onclick = () => likedDeps.onPlayTrack(item, queue);
          const unlikeBtn = document.createElement('button');
          unlikeBtn.type = 'button';
          unlikeBtn.className = 'quiet profile-liked-unlike';
          unlikeBtn.textContent = '♥';
          unlikeBtn.title = uiTextTW('取消喜欢');
          unlikeBtn.setAttribute('aria-label', `${uiTextTW("取消喜欢 ")}${display}`);
          unlikeBtn.onclick = async () => {
            if (!likedDeps.api.setLikedTrack) return;
            unlikeBtn.disabled = true;
            try {
              await likedDeps.api.setLikedTrack(item, false);
              window.dispatchEvent(new Event('liked-tracks-changed'));
            } catch (error) {
              unlikeBtn.disabled = false;
              likedDeps.onNotify((error as Error).message);
            }
          };
          actions.append(playBtn, unlikeBtn);
          row.append(labelEl, actions);
          content.append(row);
        }
      } catch {
        if (host.isConnected && request === generation) {
          content.textContent = uiTextTW('读取我喜欢失败，请稍后重试。');
        }
      }
      return;
    }
    content.textContent = uiTextTW('正在读取歌单…');
    try {
      const playlists =
        active === 'netease'
          ? await window.netease.playlists(force)
          : await window.platformAccounts.playlists(active, force);
      if (!host.isConnected || request !== generation) return;
      content.replaceChildren();
      if (!playlists.length) {
        content.textContent = uiTextTW('没有可显示的歌单。');
        return;
      }
      // 按「账户我喜欢 / 我创建的歌单 / 收藏的歌单」分组展示，方便快速找到自己的歌单
      const groups: Array<{ key: 'liked' | 'created' | 'collected'; label: string }> = [
        { key: 'liked', label: uiTextTW('♥ 账户我喜欢') },
        { key: 'created', label: uiTextTW('我创建的歌单') },
        { key: 'collected', label: uiTextTW('收藏的歌单') },
      ];
      const hasCategory = playlists.some(item => item.category);
      const renderItems = (rows: typeof playlists) => {
        for (const list of rows) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'profile-playlist';
          const art = document.createElement('span');
          art.className = 'profile-playlist-art';
          art.textContent = list.category === 'liked' ? '♥' : '♫';
          const info = document.createElement('span');
          info.className = 'profile-playlist-info';
          const name = document.createElement('strong');
          name.textContent = list.name;
          const count = document.createElement('small');
          const tag = list.category === 'liked' ? uiTextTW('我喜欢') : list.category === 'created' ? uiTextTW('自建') : list.category === 'collected' ? uiTextTW('收藏') : '';
          count.textContent = tag ? `${NAMES[active]} · ${tag} · ${list.count} 首` : `${NAMES[active]} · ${list.count} 首`;
          info.append(name, count);
          const arrow = document.createElement('span');
          arrow.className = 'profile-playlist-arrow';
          arrow.textContent = '→';
          b.append(art, info, arrow);
          b.onclick = () => void openPlaylist(active, list);
          content.append(b);
        }
      };
      if (!hasCategory) {
        renderItems(playlists);
      } else {
        for (const group of groups) {
          const matched = playlists.filter(item => (item.category ?? 'created') === group.key);
          if (!matched.length) continue;
          const heading = document.createElement('p');
          heading.className = 'profile-eyebrow';
          heading.textContent = `${group.label}（${matched.length}）`;
          content.append(heading);
          renderItems(matched);
        }
      }
    } catch {
      if (host.isConnected && request === generation) {
        content.textContent = `${uiTextTW("读取")}${NAMES[active]}${uiTextTW("歌单失败，请检查登录状态或网络。")}`;
      }
    }
  };

  const onAccountChange = () => {
    void refreshRouting();
    void load(true);
  };

  // 默认按需检查账号状态，避免一进入主页就同时打三端网络造成卡顿；支持右上角「一键检查」并行刷新三端
  const accountCheckers: Array<() => Promise<void>> = [];
  accountCheckers.push(mountNeteaseAccount(account, onAccountChange, true));

  if (likedDeps?.api.likedTracks) {
    const likedTab = document.createElement('button');
    likedTab.type = 'button';
    likedTab.dataset.platform = 'liked';
    likedTab.textContent = uiTextTW('♥ 我喜欢');
    likedTab.onclick = () => {
      platform = 'liked';
      void load();
    };
    tabs.append(likedTab);
  }

  for (const id of ['netease', 'qq', 'kugou'] as const) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.platform = id;
    b.textContent = NAMES[id];
    b.onclick = () => {
      platform = id;
      void load();
    };
    tabs.append(b);
  }

  const onLikedChanged = () => {
    if (!host.isConnected) {
      window.removeEventListener('liked-tracks-changed', onLikedChanged);
      return;
    }
    if (platform === 'liked') void load();
  };
  window.addEventListener('liked-tracks-changed', onLikedChanged);

  refresh.onclick = () => {
    void refreshRouting();
    void load(true);
  };

  const other = document.createElement('section');
  const otherTitle = document.createElement('h2');
  otherTitle.textContent = uiTextTW('其他账号');
  otherTitle.className = 'profile-other-title';
  other.append(otherTitle);
  for (const id of ['qq', 'kugou'] as const) {
    const panel = document.createElement('section');
    panel.className = 'netease-account';
    other.append(panel);
    accountCheckers.push(mountPlatformAccount(panel, id, onAccountChange, true));
  }
  accounts.append(other);

  checkAllAccountsBtn.onclick = async () => {
    checkAllAccountsBtn.disabled = true;
    checkAllAccountsBtn.textContent = uiTextTW('正在检查…');
    try {
      await Promise.allSettled([...accountCheckers.map(fn => fn()), refreshRouting(true)]);
    } finally {
      if (host.isConnected) {
        checkAllAccountsBtn.disabled = false;
        checkAllAccountsBtn.textContent = uiTextTW('一键检查');
      }
    }
  };

  renderRouting();
  if (platform === 'liked') void load();
  else content.textContent = uiTextTW('选择歌单来源或点击刷新歌单，读取你的收藏。');
}
