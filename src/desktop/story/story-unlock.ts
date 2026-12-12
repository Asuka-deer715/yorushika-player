import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import { displayMediaName, removeTrackNumber } from '../../shared/media-name.js';
import { sameSongTitle } from '../../shared/song-aliases.js';
import { releases } from '../catalog/catalog-data.js';
import type { Player } from '../playback/player.js';
import type { StoryGroup } from './story-material-groups.js';

export type StoryChapterKey =
  | 'prologue'
  | 'meeting'
  | 'amy-departure'
  | 'amy-journey'
  | 'elma-journey'
  | 'echo'
  | 'plagiarism'
  | 'plagiarism-boy'
  | 'creation'
  | 'creation-moon';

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
export const THEME_451_UNLOCK_KEY = 'theme-451-unlocked';

export const ALL_STORY_CHAPTER_KEYS: StoryChapterKey[] = [
  'prologue',
  'meeting',
  'amy-departure',
  'amy-journey',
  'elma-journey',
  'echo',
  'plagiarism',
  'plagiarism-boy',
  'creation',
  'creation-moon',
];

/** 统计当前已拾得的故事篇章数（满分 10 篇）。 */
export function countUnlockedStoryChapters(): number {
  const state = loadStoryUnlockState();
  return ALL_STORY_CHAPTER_KEYS.filter(k => Boolean(state.chapters[k])).length;
}

/** 校验隐藏主题「451」是否已解锁（集齐全部 10 篇故事线即永久点亮）。 */
export function is451ThemeUnlocked(): boolean {
  try {
    if (globalThis.localStorage?.getItem(THEME_451_UNLOCK_KEY) === 'true') return true;
  } catch {
    // 忽略存储读取失败
  }
  return countUnlockedStoryChapters() >= ALL_STORY_CHAPTER_KEYS.length;
}

export const CHAPTER_TITLES: Record<StoryChapterKey, string> = {
  prologue: '序章 · 寄往艾尔玛的木箱',
  meeting: '第一章 · 东京街角、咖啡与夏夜',
  'amy-departure': '第二章 · 雨后的街与告别之意',
  'amy-journey': '第三章 · 瑞典尽头的最后一封信',
  'elma-journey': '第四章 · 沿着足迹启程的艾尔玛',
  echo: '第五章 · 湖畔、鹦鹉螺与回声',
  plagiarism: '第六章 · 音乐窃贼的自白',
  'plagiarism-boy': '第七章 · 少年、夏夜与逃亡',
  creation: '第八章 · 强盗、花束与春泥棒',
  'creation-moon': '第九章 · 创作与谎言之月',
};

export const KEEPSAKE_TITLES: Record<StoryGroup, { date: string; title: string; hint: string }> = {
  march14: { date: '3 / 14', title: '致 Elma 的书信与教堂照片', hint: '聆听《だから僕は音楽を辞めた》《エルマ》《エイミー》或《森の教会》拾得' },
  ainijou: { date: '3 / 21', title: '《藍二乗》夕阳照片与歌词手稿', hint: '聆听《藍二乗》拾得' },
  august31: { date: '8 / 31', title: '斯德哥尔摩老城照片与 8 月 31 日手记', hint: '聆听《8/31》或《エルマ》专辑曲目拾得' },
};

// 严格按 10 个叙事站点划分曲目：每首歌只点亮所属的 1 篇，拉长探索节奏
const PROLOGUE_TRACKS = ['8/31', '藍二乗', '蓝二乘', '藍二乘', '蓝二乗'];
const MEETING_TRACKS = ['八月、某、月明かり', '詩書きとコーヒー', '7/13', '踊ろうぜ'];
const AMY_DEPARTURE_TRACKS = ['六月は雨上がりの街を書く', '五月は花緑青の窓辺から', '夜紛い', 'パレード'];
const AMY_JOURNEY_TRACKS = ['5/6', '4/10', 'だから僕は音楽を辞めた', 'エルマ'];
const ELMA_JOURNEY_TRACKS = ['車窓', '憂一乗', '夕凪、某、花惑い', '雨とカプチーノ', '心に穴が空いた', '森の教会'];
const ECHO_TRACKS = ['湖の街', '神様のダンス', '雨晴るる', '歩く', '声', 'エイミー', '海底、月明かり', 'ノーチラス'];
const PLAGIARISM_TRACKS = ['音楽泥棒の自白', '昼鳶', '春ひさぎ', '青年期、空き巣', '盗作'];
const PLAGIARISM_BOY_TRACKS = ['爆弾魔', 'レプリカント', '花人局', '朱夏期、音楽泥棒', '思想犯', '逃亡', '幼年期、思い出の中', '夜行', '花に亡霊'];
const CREATION_TRACKS = ['強盗と花束', '春泥棒', '風を食む'];
const CREATION_MOON_TRACKS = ['創作', '嘘月'];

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

  if (matchesAny(cleanTitle, PROLOGUE_TRACKS)) {
    chapters.add('prologue');
    if (sameSongTitle(cleanTitle, '8/31')) keepsakes.add('august31');
    if (matchesAny(cleanTitle, ['藍二乗', '蓝二乘', '藍二乘', '蓝二乗'])) keepsakes.add('ainijou');
  } else if (matchesAny(cleanTitle, MEETING_TRACKS)) {
    chapters.add('meeting');
  } else if (matchesAny(cleanTitle, AMY_DEPARTURE_TRACKS)) {
    chapters.add('amy-departure');
  } else if (matchesAny(cleanTitle, AMY_JOURNEY_TRACKS)) {
    chapters.add('amy-journey');
    if (sameSongTitle(cleanTitle, 'だから僕は音楽を辞めた') || sameSongTitle(cleanTitle, 'エルマ')) {
      keepsakes.add('march14');
    }
  } else if (matchesAny(cleanTitle, ELMA_JOURNEY_TRACKS)) {
    chapters.add('elma-journey');
    if (sameSongTitle(cleanTitle, '森の教会')) keepsakes.add('march14');
    else keepsakes.add('august31');
  } else if (matchesAny(cleanTitle, ECHO_TRACKS)) {
    chapters.add('echo');
    if (sameSongTitle(cleanTitle, 'エイミー')) keepsakes.add('march14');
    else keepsakes.add('august31');
  } else if (matchesAny(cleanTitle, PLAGIARISM_TRACKS)) {
    chapters.add('plagiarism');
  } else if (matchesAny(cleanTitle, PLAGIARISM_BOY_TRACKS)) {
    chapters.add('plagiarism-boy');
  } else if (matchesAny(cleanTitle, CREATION_TRACKS)) {
    chapters.add('creation');
  } else if (matchesAny(cleanTitle, CREATION_MOON_TRACKS)) {
    chapters.add('creation-moon');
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
  const was451 = is451ThemeUnlocked();
  saveStoryUnlockState(state);
  const now451 = ALL_STORY_CHAPTER_KEYS.every(k => Boolean(state.chapters[k]));
  if (now451 && !was451) {
    try {
      globalThis.localStorage?.setItem(THEME_451_UNLOCK_KEY, 'true');
    } catch {
      // 忽略存储写入失败
    }
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('theme-451-unlocked'));
  }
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
  eyebrow.textContent = event.newKeepsakes.length ? uiTextTW('拾得新特典 · 故事已显影') : uiTextTW('故事时间线已更新');

  const detail = document.createElement('strong');
  const firstKeepsake = event.newKeepsakes[0] ? KEEPSAKE_TITLES[event.newKeepsakes[0]].title : '';
  const firstChapter = event.newChapters[0] ? CHAPTER_TITLES[event.newChapters[0]] : '';
  detail.textContent = firstKeepsake || firstChapter;

  const meta = document.createElement('small');
  meta.textContent = `${uiTextTW("听《")}${event.songTitle}${uiTextTW("》时拾得 · 点击前往翻阅")}`;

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
 * 需连续/累计有效聆听满阈值（常规曲目 30 秒，短过场曲取时长的 35% 且至少 8 秒）才触发解锁，防止切歌误触。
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

    const duration = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 90;
    const threshold = Math.max(8, Math.min(30, duration * 0.35));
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
