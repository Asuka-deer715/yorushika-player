import type { Lyrics } from '../../shared/collection.js';
import type { MediaRecord } from '../../shared/library.js';
import { isInstrumentalPlaceholder } from '../../shared/instrumental-lyrics.js';
import { displayMediaName, removeTrackNumber } from '../../shared/media-name.js';
import { roomCues, type RoomCue } from './room-afterglow-model.js';
import { cleanToubouTitle, isToubouCreditLine } from './toubou-scene.js';

export interface ToubouPresentation {
  id: string;
  vocalTitle: string;
  titleOnly: string;
  instrumental: boolean;
}

const ext = /\.(?:mp3|flac|m4a|wav|ogg|aac|opus|alac|ape|aiff?|wma)$/iu;
const stem = (file: string) => file.split(/[\\/]/u).at(-1)?.replace(ext, '').trim() ?? '';
const visibleName = (value: string) => /^(?:[a-z]:[\\/]|[\\/]|file:)/iu.test(value.trim())
  ? stem(value.replace(/^file:\/+/iu, '')) : value.trim().replace(ext, '');
const afterCredit = (value: string) => {
  const separator = value.indexOf(' - ');
  return separator > 0 ? value.slice(separator + 3).trim() : value;
};
const importedName = (value: string) => removeTrackNumber(displayMediaName(value)).normalize('NFC');

const version = /^(?:(?:inst(?:rumental)?|karaoke|off[\s-]*vocals?|backing[\s-]+track|without[\s-]+vocals?)(?:[\s._-]*(?:ver(?:sion)?\.?|mix|版))?|(?:(?:[伴]奏|[纯純]音[乐樂楽]|カラオケ|インスト(?:ゥルメンタル)?|オフ[・\s-]*ボーカル)(?:\s*(?:ver(?:sion)?\.?|版|版本))?))\.?$/iu;
function markedInstrumental(value: string): boolean {
  const normalized = visibleName(value).normalize('NFKC').trim();
  // Require an actual version tag, not a single word somewhere in the song or album.
  for (const part of normalized.matchAll(/\(([^()]*)\)|\[([^\[\]]*)\]|【([^【】]*)】/gu)) {
    if (version.test((part[1] ?? part[2] ?? part[3]).trim())) return true;
  }
  const suffix = normalized.split(/\s+[-–—]\s+|[_・｜|]+/u);
  return (suffix.length > 1 && version.test(suffix.at(-1)!.trim())) ||
    /(?:[伴]奏|[纯純]音[乐樂楽]|カラオケ|インスト(?:ゥルメンタル)?|オフ[・\s-]*ボーカル)\s*(?:版|版本)$/iu.test(normalized);
}
export function toubouPresentationFor(track: MediaRecord | null): ToubouPresentation {
  if (!track || track.kind !== 'audio') return { id: '', vocalTitle: '', titleOnly: '', instrumental: false };
  const name = visibleName(track.name);
  const file = track.sourcePath ? stem(track.sourcePath) : '';
  const primaryTitle = track.actualTrack?.title || track.routing?.title || afterCredit(name);
  const nameOnly = afterCredit(name);
  const fileWithoutNumber = removeTrackNumber(file);
  const metadataTitle = track.catalogTags?.title?.trim().normalize('NFC');
  const filenameTitle = fileWithoutNumber !== file && metadataTitle !== file.normalize('NFC') &&
    (metadataTitle === fileWithoutNumber.normalize('NFC') || nameOnly === fileWithoutNumber || /^0[1-9](?:\s|[.、_-])/u.test(file))
      ? fileWithoutNumber : file;
  const autoName =
    !!file && (importedName(name) === importedName(file) || importedName(nameOnly) === importedName(file));
  return {
    id: track.id,
    vocalTitle: cleanToubouTitle(afterCredit(name)),
    // Local imports normally store a prefixed/name-normalized copy of the stem.
    // Respect a differing library name, but don't mistake that auto prefix for a rename.
    titleOnly: file ? (autoName ? filenameTitle : nameOnly || filenameTitle) : visibleName(primaryTitle),
    instrumental: (file || track.catalogTags)
      ? [track.catalogTags?.title, file].some(value => !!value && markedInstrumental(value))
      : markedInstrumental(primaryTitle),
  };
}

const noLyricsText = /^(?:暂无歌词|暫無歌詞|没有歌词|沒有歌詞|此歌曲暂无歌词|此歌曲沒有歌詞|此歌曲没有歌词|无歌词|無歌詞|歌詞なし|歌詞がありません|歌詞はありません|nolyrics|nolyricsavailable|lyricsunavailable|lyricnotavailable|lyricsnotavailable)$/iu;
const exactCredit = /^(?:作[词詞曲]|[词詞]曲|作词者|作詞者|作曲者|[编編]曲|演唱|主唱|歌手|歌名|制作|製作|录音|錄音|混音|发行|發行|title|artist|composer|lyricist|arranger|music|lyrics|vocal|vocals|producer|mixing|mastering)\s*[:：]\s*\S/iu;
const lrcLabel = /^\[(?:ar|al|ti|by|offset|re|ve)\s*:[^\]]*\]$/iu;
export function toubouOriginalCues(lyrics: Lyrics | undefined, instrumental: boolean): RoomCue[] {
  if (!lyrics || instrumental) return [];
  const original = lyrics.tracks.original.filter(row => {
    const text = row.text.trim();
    return /[\p{L}\p{N}]/u.test(text) && !noLyricsText.test(text.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu, ''))
      && !exactCredit.test(text) && !lrcLabel.test(text) && !isInstrumentalPlaceholder([row]);
  });
  // Keep existing opening-credit treatment and require real original timestamps.
  return roomCues({ ...lyrics, tracks: { ...lyrics.tracks, original } })
    .filter((cue, index) => !(index < 6 && cue.start < 12 && isToubouCreditLine(cue.text)));
}
