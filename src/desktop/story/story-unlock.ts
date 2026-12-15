import { formatText, t } from '../localization/i18n.js';
import { listeningEdition, recordingName, type AtlasPage } from './atlas-editions.js';
import { displayCatalogTitle } from '../../shared/song-aliases.js';
import type { MediaRecord } from '../../shared/library.js';
import type { Player } from '../playback/player.js';
import { storyGroups, type StoryGroup } from './story-material-groups.js';
import { sections, storyText, type StorySourceKey, type StoryChapterKey } from './story-volumes.js';
export type { StoryChapterKey } from './story-volumes.js';

export interface StoryUnlockRecord {
  unlockedAt: string;
  songTitle: string;
}

export interface StoryUnlockState {
  chapters: Partial<Record<StoryChapterKey, StoryUnlockRecord>>;
  legacyReadable?: StorySourceKey[];
  keepsakes: Partial<Record<StoryGroup, StoryUnlockRecord>>;
}

export interface StoryLocation {
  chapter: StoryChapterKey;
  songTitle: string;
}

export interface StoryDiscoveryEvent {
  chapter?: StoryChapterKey;
  newChapters: StoryChapterKey[];
  newKeepsakes: StoryGroup[];
  songTitle: string;
}

export const STORY_UNLOCK_STORAGE_KEY = 'story-timeline-unlocks';
export const THEME_451_UNLOCK_KEY = 'theme-451-unlocked';

// Expanding the collection must never move the goalposts for the original theme.
export const THEME_CHAPTERS = [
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
] as const satisfies readonly StorySourceKey[];

export const ALL_STORY_CHAPTER_KEYS = sections.map(s => s.key);

export function canReadChapter(state: StoryUnlockState, key: StoryChapterKey) {
  if (state.chapters[key]) return true;
  const source = sections.find(part => part.key === key)?.source;
  return !!source && !!state.legacyReadable?.includes(source);
}

function collectedTheme(state: StoryUnlockState) {
  const found = new Set(sections.filter(s => state.chapters[s.key]).map(s => s.source));
  return THEME_CHAPTERS.every(key => found.has(key));
}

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
  return collectedTheme(loadStoryUnlockState());
}

function persist451ThemeUnlock(): void {
  try {
    globalThis.localStorage?.setItem(THEME_451_UNLOCK_KEY, 'true');
  } catch {
    // 存储不可用时静默跳过
  }
}

export const CHAPTER_TITLES = Object.fromEntries(
  sections.map(s => [s.key, s.title[0]]),
) as Record<StoryChapterKey, string>;

export function cleanSongTitleForStory(rawName: string): string {
  return recordingName(rawName).title;
}

export function resolveStoryDiscovery(rawName: string, releaseId?: string) {
  const credit = recordingName(rawName);
  const page = listeningEdition(credit, releaseId);
  const chapters: StoryChapterKey[] = page?.chapterKey ? [page.chapterKey] : [];
  const keepsakes: StoryGroup[] = [];
  if (page?.chapterKey === 'prologue') keepsakes.push(page.track === '8/31' ? 'august31' : 'ainijou');
  if (page?.chapterKey === 'amy-journey' && ['だから僕は音楽を辞めた', 'エルマ'].includes(page.track))
    keepsakes.push('march14');
  if (page?.album.id === '2') keepsakes.push(['森の教会', 'エイミー'].includes(page.track) ? 'march14' : 'august31');
  // Empty legacy groups do not represent anything the listener can open.
  const available = keepsakes.filter(group => storyGroups[group].materials.length > 0);
  return { chapters, keepsakes: available, cleanTitle: page?.track ?? credit.title };
}

/** 读取本机保存的故事解锁进度。 */
export function loadStoryUnlockState(): StoryUnlockState {
  try {
    const raw = globalThis.localStorage?.getItem(STORY_UNLOCK_STORAGE_KEY);
    if (!raw) return { chapters: {}, keepsakes: {} };
    const parsed = JSON.parse(raw);
    const state: StoryUnlockState = {
      chapters: parsed?.chapters && typeof parsed.chapters === 'object' ? parsed.chapters : {},
      keepsakes: parsed?.keepsakes && typeof parsed.keepsakes === 'object' ? parsed.keepsakes : {},
    };
    if (Array.isArray(parsed?.legacyReadable)) state.legacyReadable = parsed.legacyReadable;
    if (!parsed?.version) {
      // Keep old chapters readable, but move each stamp only to the part
      // containing the recording that earned it. Never write while browsing.
      for (const { key, source, id } of sections) {
        if (key !== source) continue;
        const record = state.chapters[key];
        if (!record) continue;
        (state.legacyReadable ??= []).push(source);
        if (typeof record.songTitle !== 'string') continue;
        // The old player already removed the artist. A dash inside the
        // saved title (e.g. 海底 - 月明かり) belongs to the title itself.
        const target = listeningEdition({ title: record.songTitle }, id)?.chapterKey;
        if (!target || state.chapters[target] || !sections.some(s => s.key === target && s.source === source)) continue;
        state.chapters[target] = record;
        delete state.chapters[key];
      }
    }
    return state;
  } catch {
    return { chapters: {}, keepsakes: {} };
  }
}

/** 持久化故事解锁进度。 */
export function saveStoryUnlockState(state: StoryUnlockState): void {
  try {
    globalThis.localStorage?.setItem(STORY_UNLOCK_STORAGE_KEY, JSON.stringify({ ...state, version: 2 }));
  } catch {
    // 存储不可用时静默跳过
  }
}

/** 重置全部听歌探索进度，让故事时间线回到初始留白状态。 */
export function resetStoryUnlockState(): void {
  // 旧存档可能只有十章记录，清空前先保留已经获得的主题。
  if (is451ThemeUnlocked()) persist451ThemeUnlock();
  pendingToasts.length = 0;
  cancelToast?.();
  cancelToast = undefined;
  saveStoryUnlockState({ chapters: {}, keepsakes: {} });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('story-reset'));
    window.dispatchEvent(new Event('story-unlock-updated'));
  }
}

function formatDateStamp(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

/** 将一首歌的解锁结果合并到当前进度；仅在有新增篇章或特典时返回事件对象。 */
export function applyStoryDiscovery(rawName: string, now = new Date(), releaseId?: string): StoryDiscoveryEvent | null {
  const found = resolveStoryDiscovery(rawName, releaseId);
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
  const now451 = collectedTheme(state);
  if (now451 && !was451) {
    persist451ThemeUnlock();
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('theme-451-unlocked'));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('story-unlock-updated', { detail: { newChapters, newKeepsakes } }));
  }
  return { chapter: found.chapters[0], newChapters, newKeepsakes, songTitle: found.cleanTitle };
}

const pendingToasts: { location: StoryLocation; open: (location: StoryLocation) => void }[] = [];
let cancelToast: (() => void) | undefined;

/** Only announce a readable chapter. Old saves may contain empty bonus groups. */
export function showStoryKeepsakeToast(event: StoryDiscoveryEvent, onOpenStory: (location: StoryLocation) => void) {
  for (const chapter of event.newChapters) {
    if (pendingToasts.some(next => next.location.chapter === chapter)) continue;
    pendingToasts.push({ location: { chapter, songTitle: event.songTitle }, open: onOpenStory });
  }
  showNextToast();
}

function showNextToast() {
  if (cancelToast || !pendingToasts.length) return;
  const { chapters } = loadStoryUnlockState();
  while (pendingToasts.length) {
    const { chapter, songTitle } = pendingToasts[0].location;
    if (chapters[chapter]?.songTitle === songTitle) break;
    pendingToasts.shift();
  }
  if (!pendingToasts.length) return;
  // Body controls are inert under a modal. Wait for the reader, including nested artwork.
  const modal = document.querySelector<HTMLDialogElement>('dialog:modal');
  if (modal) {
    const resume = () => {
      cancelToast = undefined;
      showNextToast();
    };
    modal.addEventListener('close', resume, { once: true });
    cancelToast = () => modal.removeEventListener('close', resume);
    return;
  }
  const { location, open } = pendingToasts[0];
  const { chapter, songTitle } = location;
  const toast = document.createElement('button');
  toast.type = 'button';
  toast.className = 'story-unlock-toast';
  const eyebrow = document.createElement('span');
  eyebrow.className = 'story-unlock-eyebrow';
  eyebrow.textContent = t('作品图录 · 拾得新篇章');

  const detail = document.createElement('strong');
  detail.textContent = storyText(sections.find(s => s.key === chapter)!.title);

  const meta = document.createElement('small');
  meta.textContent = formatText('听《{1}》时拾得 · 点击前往翻阅', displayCatalogTitle(songTitle));

  toast.append(eyebrow, detail, meta);
  document.body.append(toast);

  const dismiss = (delivered = true) => {
    cancelToast?.();
    cancelToast = undefined;
    if (delivered) pendingToasts.shift();
    showNextToast();
  };
  let timer = setTimeout(() => {
    // The reader may have opened independently while the notice was visible.
    if (document.querySelector('dialog:modal')) return dismiss(false);
    toast.classList.add('leaving');
    timer = setTimeout(dismiss, 260);
  }, 7000);
  cancelToast = () => {
    clearTimeout(timer);
    toast.onclick = null;
    if (toast.isConnected) toast.remove();
  };
  toast.onclick = () => {
    if (loadStoryUnlockState().chapters[chapter]?.songTitle === songTitle) open(location);
    dismiss();
  };
}

/**
 * 监听播放器真实聆听进度：
 * 需连续/累计有效聆听满阈值（常规曲目 30 秒，短过场曲取时长的 35% 且至少 8 秒）才触发解锁，防止切歌误触。
 */
export function installStoryUnlockTracker(
  player: Player, onOpenStory: (location: StoryLocation) => void,
  identify: (item: MediaRecord) => Promise<AtlasPage | undefined>,
) {
  let trackId = '';
  let listened = 0;
  let lastWall = 0;
  let evaluated = false;
  let generation = 0;

  const resetForTrack = () => {
    generation++;
    trackId = player.current?.id ?? '';
    listened = 0;
    lastWall = 0;
    evaluated = false;
  };

  const tick = () => {
    const current = player.current;
    if (!current || current.kind !== 'audio') return;
    if (current.id !== trackId) resetForTrack();
    if (evaluated) return;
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
      const epoch = generation;
      void identify(current).then(page => {
        if (epoch !== generation || !page?.chapterKey || player.current?.id !== current.id) return;
        const unlocked = applyStoryDiscovery(page.track, new Date(), page.album.id);
        if (unlocked) showStoryKeepsakeToast(unlocked, onOpenStory);
      }).catch(() => { if (epoch === generation) evaluated = false; });
    }
  };

  window.addEventListener('story-reset', resetForTrack);
  // Replaying the same file can follow a corrected assignment. Resume does not start a session.
  player.addEventListener('play-session', resetForTrack);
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
