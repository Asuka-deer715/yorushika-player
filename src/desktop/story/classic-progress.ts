import { loadStoryUnlockState as loadProgress, THEME_CHAPTERS, type StoryUnlockRecord } from './story-unlock.js';
import { sections } from './story-volumes.js';

export { resetStoryUnlockState } from './story-unlock.js';
export type StoryChapterKey = typeof THEME_CHAPTERS[number];

// The ten original chapters are also the ten requirements for theme 451.
const chapterForSection = new Map<string, StoryChapterKey>();
for (const chapter of THEME_CHAPTERS) {
  for (const { key, source } of sections) {
    if (source === chapter) chapterForSection.set(key, chapter);
  }
}

/** Project real listening stamps only. Browsing either reader never writes a second save. */
export function loadStoryUnlockState() {
  const progress = loadProgress();
  const chapters: Partial<Record<StoryChapterKey, StoryUnlockRecord>> = {};
  // Dates have day precision. For ties keep the first stored stamp, not the first track on the album.
  for (const [key, stamp] of Object.entries(progress.chapters)) {
    const chapter = chapterForSection.get(key);
    if (!chapter || !stamp) continue;
    const first = chapters[chapter];
    if (!first || stamp.unlockedAt < first.unlockedAt) chapters[chapter] = stamp;
  }
  return { chapters, keepsakes: progress.keepsakes };
}
