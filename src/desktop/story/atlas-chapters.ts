import { songKey } from '../../shared/song-aliases.js';
import { releases } from '../catalog/catalog-data.js';
import type { AtlasPage } from './atlas-editions.js';
import { songEchoes } from './song-echoes.js';
import { sources } from './story-library.js';
import { canReadChapter, type loadStoryUnlockState, type StoryChapterKey } from './story-unlock.js';
import { sections, storyText } from './story-volumes.js';

const number = (n: number) => String(n).padStart(2, '0');

export const chapters = sections.map(part => {
  const album = releases.find(r => r.id === part.id)!;
  const heading = part.id === '30' ? (part.source === 'portrait' ? '夏の肖像' : '踊る動物') : album.name;
  const position = part.total > 1 ? number(part.number) + ' / ' + number(part.total) : album.date.slice(0, 4);
  return {
    key: part.key, id: part.id, source: part.source, cover: part.cover, heading,
    label: (part.id === '30' ? album.name + ' · ' + heading : album.name) + ' · ' + position,
    get title() { return storyText(part.title); },
    get text() { return storyText(part.text); },
    get more() { return storyText(part.more); },
    sources: sources[part.source],
  };
});

// Resolve the recording within its chapter before considering the default illustration.
export function chapterPage(key: StoryChapterKey, pages: readonly AtlasPage[], songTitle?: string) {
  const chapter = chapters.find(item => item.key === key);
  if (!chapter) return;
  const songs = pages.filter(page => page.chapterKey === key && page.album.id === chapter.id);
  const title = songTitle && songKey(songTitle);
  if (title) {
    const match = songs.find(page => page.track === songTitle) ?? songs.find(page => page.aliases.includes(title));
    if (match) return match;
  }
  return songs.find(page => page.index + 1 === chapter.cover);
}

export function readableEchoes(
  page: AtlasPage, pages: readonly AtlasPage[], state: ReturnType<typeof loadStoryUnlockState>, preview: boolean,
) {
  const readable = ({ chapterKey }: AtlasPage) => chapterKey && (preview || canReadChapter(state, chapterKey));
  if (!readable(page)) return [];
  return songEchoes(page, pages).filter(link => readable(link.target));
}
