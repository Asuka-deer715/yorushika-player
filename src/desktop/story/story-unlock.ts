import { displayMediaName, removeTrackNumber } from '../../shared/media-name.js';
import { sameSongTitle } from '../../shared/song-aliases.js';
import { releases } from '../catalog/catalog-data.js';
import type { Player } from '../playback/player.js';
import type { StoryGroup } from './story-material-groups.js';

export type StoryChapterKey =
  | 'prologue'
  | 'meeting'
  | 'amy-journey'
  | 'elma-journey'
  | 'echo'
  | 'plagiarism'
  | 'creation';

export interface StoryUnlockRecord {
  unlockedAt: string;
  songTitle: string;
}

export interface StoryUnlockState {
  chapters: Partial<Record<StoryChapterKey, StoryUnlockRecord>>;
  keepsakes: Partial<Record<StoryGroup, StoryUnlockRecord>>;
}

export interface StoryDiscoveryEvent {
  newChapters: StoryChapterKey[];
  newKeepsakes: StoryGroup[];
  songTitle: string;
}

export const STORY_UNLOCK_STORAGE_KEY = 'story-timeline-unlocks';

export const CHAPTER_TITLES: Record<StoryChapterKey, string> = {
  prologue: '序章 · 两张专辑，一段彼此回应的故事',
  meeting: '第一章 · 艾米与艾尔玛',
  'amy-journey': '第二章 · 艾米的旅途',
  'elma-journey': '第三章 · 艾尔玛的旅途',
  echo: '第四章 · 从《エルマ》到《エイミー》',
  plagiarism: '《盗作》 · 音乐窃贼的独白',
  creation: '《創作》 · 关于春与创作的五曲',
};

export const KEEPSAKE_TITLES: Record<StoryGroup, { date: string; title: string; hint: string }> = {
  march14: { date: '3 / 14', title: '致 Elma 的书信与教堂照片', hint: '聆听《だから僕は音楽を辞めた》《エルマ》《エイミー》或《森の教会》拾得' },
  ainijou: { date: '3 / 21', title: '《藍二乗》夕阳照片与歌词手稿', hint: '聆听《藍二乗》拾得' },
  august31: { date: '8 / 31', title: '斯德哥尔摩老城照片与 8 月 31 日手记', hint: '聆听《8/31》或《エルマ》专辑曲目拾得' },
};

const MEETING_TRACKS = ['八月、某、月明かり', '詩書きとコーヒー', '7/13', '踊ろうぜ', 'パレード'];
const AMY_TRACKS = ['六月は雨上がりの街を書く', '五月は花緑青の窓辺から', '夜紛い', '5/6', '4/10', 'だから僕は音楽を辞めた'];
const ELMA_TRACKS = releases.find(r => r.id === '2')?.tracks ?? [];
const PLAGIARISM_TRACKS = releases.find(r => r.id === '15')?.tracks ?? [];
const CREATION_TRACKS = releases.find(r => r.id === '18')?.tracks ?? [];

/** 从文件名或在线标题中清洗出纯歌曲名，用于与夜鹿作品曲目比对。 */
export function cleanSongTitleForStory(rawName: string): string {
  const base = removeTrackNumber(displayMediaName(rawName)).replace(/\.[a-z0-9]{2,5}$/i, '').trim();
  const stripped = base.replace(/^.+?\s*[-–—:：]\s*/u, '').trim();
  return removeTrackNumber(stripped || base).replace(/\s*[（(][^()（）]+[)）]\s*$/u, '').trim();
}

const matchesAny = (title: string, candidates: string[]) => candidates.some(item => sameSongTitle(title, item));

/** 根据歌曲名称解析其关联的故事篇章与小特典（支持中日文别名匹配）。 */
export function resolveStoryDiscovery(rawName: string): {
  chapters: StoryChapterKey[];
  keepsakes: StoryGroup[];
  cleanTitle: string;
} {
  const cleanTitle = cleanSongTitleForStory(rawName);
  if (!cleanTitle) return { chapters: [], keepsakes: [], cleanTitle: '' };

  const chapters = new Set<StoryChapterKey>();
  const keepsakes = new Set<StoryGroup>();

  if (sameSongTitle(cleanTitle, '8/31')) {
    chapters.add('prologue');
    keepsakes.add('august31');
  }
  if (matchesAny(cleanTitle, ['藍二乗', '蓝二乘', '藍二乘', '蓝二乗'])) {
    chapters.add('prologue');
    keepsakes.add('ainijou');
  }
  if (matchesAny(cleanTitle, MEETING_TRACKS)) {
    chapters.add('prologue');
    chapters.add('meeting');
  }
  if (matchesAny(cleanTitle, AMY_TRACKS)) {
    chapters.add('prologue');
    chapters.add('amy-journey');
    if (sameSongTitle(cleanTitle, 'だから僕は音楽を辞めた')) keepsakes.add('march14');
  }
  if (sameSongTitle(cleanTitle, 'エルマ')) {
    chapters.add('prologue');
    chapters.add('echo');
    keepsakes.add('march14');
  }
  if (sameSongTitle(cleanTitle, 'エイミー')) {
    chapters.add('elma-journey');
    chapters.add('echo');
    keepsakes.add('march14');
  }
  if (matchesAny(cleanTitle, ELMA_TRACKS)) {
    chapters.add('elma-journey');
    if (sameSongTitle(cleanTitle, '森の教会')) keepsakes.add('march14');
    else if (!sameSongTitle(cleanTitle, 'エイミー')) keepsakes.add('august31');
  }
  if (matchesAny(cleanTitle, PLAGIARISM_TRACKS)) {
    chapters.add('plagiarism');
  }
  if (matchesAny(cleanTitle, CREATION_TRACKS)) {
    chapters.add('creation');
  }

  return { chapters: [...chapters], keepsakes: [...keepsakes], cleanTitle };
}

/** 读取本机保存的故事解锁进度。 */
export function loadStoryUnlockState(): StoryUnlockState {
  try {
    const raw = globalThis.localStorage?.getItem(STORY_UNLOCK_STORAGE_KEY);
    if (!raw) return { chapters: {}, keepsakes: {} };
    const parsed = JSON.parse(raw);
    return {
      chapters: parsed?.chapters && typeof parsed.chapters === 'object' ? parsed.chapters : {},
      keepsakes: parsed?.keepsakes && typeof parsed.keepsakes === 'object' ? parsed.keepsakes : {},
    };
  } catch {
    return { chapters: {}, keepsakes: {} };
  }
}

/** 持久化故事解锁进度。 */
export function saveStoryUnlockState(state: StoryUnlockState): void {
  try {
    globalThis.localStorage?.setItem(STORY_UNLOCK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 存储不可用时静默跳过
  }
}

/** 重置全部听歌探索进度，让故事时间线回到初始留白状态。 */
export function resetStoryUnlockState(): void {
  saveStoryUnlockState({ chapters: {}, keepsakes: {} });
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('story-unlock-updated'));
}

function formatDateStamp(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

/** 将一首歌的解锁结果合并到当前进度；仅在有新增篇章或特典时返回事件对象。 */
export function applyStoryDiscovery(rawName: string, now = new Date()): StoryDiscoveryEvent | null {
  const found = resolveStoryDiscovery(rawName);
  if (!found.chapters.length && !found.keepsakes.length) return null;

  const state = loadStoryUnlockState();
  const stamp = formatDateStamp(now);
  const newChapters: StoryChapterKey[] = [];
  const newKeepsakes: StoryGroup[] = [];

  for (const key of found.chapters) {
    if (!state.chapters[key]) {
      state.chapters[key] = { unlockedAt: stamp, songTitle: found.cleanTitle };
      newChapters.push(key);
    }
  }
  for (const group of found.keepsakes) {
    if (!state.keepsakes[group]) {
      state.keepsakes[group] = { unlockedAt: stamp, songTitle: found.cleanTitle };
      newKeepsakes.push(group);
    }
  }

  if (!newChapters.length && !newKeepsakes.length) return null;
  saveStoryUnlockState(state);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('story-unlock-updated', { detail: { newChapters, newKeepsakes } }));
  }
  return { newChapters, newKeepsakes, songTitle: found.cleanTitle };
}

/** 弹出不打断听歌的浪漫水墨信笺轻提示卡，点击可直达故事时间线。 */
export function showStoryKeepsakeToast(event: StoryDiscoveryEvent, onOpenStory: () => void) {
  document.querySelector('.story-unlock-toast')?.remove();
  const toast = document.createElement('button');
  toast.type = 'button';
  toast.className = 'story-unlock-toast';
  const eyebrow = document.createElement('span');
  eyebrow.className = 'story-unlock-eyebrow';
  eyebrow.textContent = event.newKeepsakes.length ? '拾得新特典 · 故事已显影' : '故事时间线已更新';

  const detail = document.createElement('strong');
  const firstKeepsake = event.newKeepsakes[0] ? KEEPSAKE_TITLES[event.newKeepsakes[0]].title : '';
  const firstChapter = event.newChapters[0] ? CHAPTER_TITLES[event.newChapters[0]] : '';
  detail.textContent = firstKeepsake || firstChapter;

  const meta = document.createElement('small');
  meta.textContent = `听《${event.songTitle}》时拾得 · 点击前往翻阅`;

  toast.append(eyebrow, detail, meta);
  document.body.append(toast);

  const dismiss = () => {
    if (!toast.isConnected) return;
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 260);
  };
  const timer = setTimeout(dismiss, 7000);
  toast.onclick = () => {
    clearTimeout(timer);
    dismiss();
    onOpenStory();
  };
}

/**
 * 监听播放器真实聆听进度：
 * 需连续/累计有效聆听满阈值（常规曲目 15 秒，短过场曲取时长的 35% 且至少 5 秒）才触发解锁，防止切歌误触。
 */
export function installStoryUnlockTracker(player: Player, onOpenStory: () => void) {
  let trackId = '';
  let listened = 0;
  let lastWall = 0;
  let evaluated = false;

  const resetForTrack = () => {
    trackId = player.current?.id ?? '';
    listened = 0;
    lastWall = 0;
    evaluated = false;
  };

  const tick = () => {
    const current = player.current;
    if (!current || evaluated) return;
    if (current.id !== trackId) resetForTrack();
    const media = player.media;
    if (media.paused) {
      lastWall = 0;
      return;
    }
    const now = Date.now();
    if (lastWall > 0) {
      const delta = (now - lastWall) / 1000;
      if (delta > 0 && delta < 3) listened += delta;
    }
    lastWall = now;

    const duration = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 45;
    const threshold = Math.max(5, Math.min(15, duration * 0.35));
    if (listened >= threshold) {
      evaluated = true;
      const unlocked = applyStoryDiscovery(current.name);
      if (unlocked) showStoryKeepsakeToast(unlocked, onOpenStory);
    }
  };

  player.addEventListener('change', () => {
    if ((player.current?.id ?? '') !== trackId) resetForTrack();
  });
  for (const media of [player.audio, player.video]) {
    media.addEventListener('timeupdate', tick);
    media.addEventListener('pause', () => {
      lastWall = 0;
    });
  }
}
