import type { CatalogTags } from '../../shared/library.js';
import { titleAliases, catalogCharacterKey } from '../../shared/song-aliases.js';
import { toTraditional } from '../localization/i18n.js';
import { artistTerms, albumTerms } from '../search/catalog-terms.js';
import type { Release } from './catalog-data.js';
import {catalogLocalVariant} from './catalog-local-variants.js';

export const nameKey = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
export function nameKeys(text: string): string[] {
 const normalized = text.normalize('NFKC').trim();
 return [...new Set([nameKey(normalized), nameKey(toTraditional(normalized)), catalogCharacterKey(normalized)].filter(Boolean))];
}
const intersects = (a: readonly string[], b: readonly string[]) => a.some(item => b.includes(item));

const artistAliases = new Map<string, string | null>();
for (const [canonical, terms] of Object.entries(artistTerms)) {
 const target = nameKey(canonical);
 for (const term of [canonical, ...terms]) {
  for (const key of nameKeys(term)) {
   artistAliases.set(key, artistAliases.has(key) && artistAliases.get(key) !== target ? null : target);
  }
 }
}

function artistComponent(value: string) {
 const keys = nameKeys(value);
 if (!keys.length || keys.some(key => artistAliases.get(key) === null)) return '';
 const known = [...new Set(keys.map(key => artistAliases.get(key)).filter(Boolean))];
 return known.length === 1 ? known[0]! : known.length ? '' : keys[1] ?? keys[0];
}

export function artistSignature(value: string): string {
 // An alias such as "suis from ヨルシカ" must remain a single credit.
 const normalized = value.normalize('NFKC').trim();
 const components = normalized.split(/\s*(?:×|&|\/|、|[,，])\s*/u);
 const keys = components.map(credit => {
  // Distributor bilingual credits are one artist only if *both* spellings are
  // known aliases for the same artist. Never erase a collaborator or cover note.
  const dual=credit.match(/^([^()]+?)\s*\(([^()]+)\)$/u);
  if (dual) {
   const known=(text:string)=>nameKeys(text).map(key=>artistAliases.get(key)).filter(Boolean);
   const identities=[...new Set(known(dual[1]))];
   if (identities.length===1 && known(dual[2]).includes(identities[0])) return identities[0];
  }
  return artistComponent(credit);
 });
 return keys.length && keys.every(Boolean) ? [...new Set(keys)].sort().join('|') : '';
}

export function releaseArtist(release: Release): string {
 return release.artist ?? (release.category === 'band' ? 'ヨルシカ' : release.category === 'nbuna' ? 'n-buna' : release.category === 'suis' ? 'suis' : '');
}

const editionNote = /\b(?:instrumental|inst|karaoke|off[\s-]*vocal|live|demo|remix|cover|acoustic|piano\s+ver(?:sion)?|sped[\s-]*up|slowed|re[\s-]*recording|radio\s+edit|ver(?:sion)?)\b|TV[\s-]*(?:size|サイズ|版)|インスト|伴奏|纯音乐|純音樂|純音楽|卡拉(?:OK|欧可)|カラオケ|オフ[・\s-]*ボーカル|现场|現場|ライブ|演唱會|演唱会|翻唱|翻奏|钢琴版|鋼琴版|試唱|试唱/iu;
export const hasEditionNote = (input: string) => editionNote.test(input.normalize('NFKC'));
const stripEp = (value: string) => value.normalize('NFKC').trim().replace(/\s*(?:[-–—:]\s*|\s+|\(\s*)EP\)?\s*$/iu, '');

// Only full album tags can restore a shortened track title. Never expand bare filenames.
const exhibitionRemix = 'unravel (n-buna from ヨルシカ Remix Exhibition edit)';
const lucaSoundtrack = 'あの夏のルカ (オリジナル・サウンドトラック)';
const lucaSong = '少年時代 (あの夏のルカ ver.)';
export function taggedTitle({title,album,artist}: CatalogTags) {
 if (nameKey(title)==='unravel' && nameKey(album)===nameKey(exhibitionRemix) &&
     artistSignature(artist)===artistSignature('TK from 凛として時雨')) return exhibitionRemix;
 if (nameKey(title)==='少年時代' && nameKey(album)===nameKey(lucaSoundtrack) &&
     artistSignature(artist)===artistSignature('suis')) return lucaSong;
 return title;
}

const songKeyForSingle=(release:Release)=>nameKey(release.name)===nameKey(release.tracks[0]??'');
export function albumKeys(release: Release) {
 const published = release.album ?? release.name;
 if(release.id==='collab-band-unravel') return {direct:nameKeys(published),aliases:['unravel','unravel - Single'].flatMap(nameKeys)};
 if(release.advanceSingleOf) return {direct:nameKeys(published),aliases:nameKeys(release.name)};
 return {
  direct: nameKeys(published),
  aliases: !release.album || release.album === release.name ? [
   ...(release.id==='suis-'+lucaSong ? [lucaSoundtrack] : []),
   ...(albumTerms[release.id] ?? []),
   ...(release.tracks.length===1 && songKeyForSingle(release) ? titleAliases(release.name).flatMap(name=>[name,name+' - Single']) : []),
  ].flatMap(nameKeys) : [],
 };
}

export function matchedAlbumRank(alias: {direct: string[]; aliases: string[]}, title: string) {
 if (hasEditionNote(title) && nameKey(title)!==nameKey(exhibitionRemix)) return 0;
 const keys = nameKeys(stripEp(title));
 return intersects(keys, alias.direct) ? 2 : intersects(keys, alias.aliases) ? 1 : 0;
}

const isCjk = /^\p{Script=Han}$|^\p{Script=Hiragana}$|^\p{Script=Katakana}$/u;
const latinWords = (value: string) => value.normalize('NFKC').toLowerCase().match(/[\p{Script=Latin}\p{M}\p{Nd}]+/gu) ?? [];
const fillers = new Set(['a','an','and','the','at','of','for','in','on','to','with','by','from','or','no','is','it','my','your']);
const allLatin = /^[\p{Script=Latin}\p{M}\p{N}\p{P}\p{S}\s]+$/u;

function prefixLength(a: string, b: string): number {
 const left = [...a], right = [...b];
 let shared = 0;
 while (shared < left.length && shared < right.length && left[shared] === right[shared]) shared++;
 if (shared < 3 || !left.slice(0, 3).every(character => isCjk.test(character))) return 0;
 // Three may only complete a genuinely abbreviated source title. Four or
 // more may share a leading Japanese/Chinese title even if the tail differs.
 return shared === 3 && left.length !== 3 ? 0 : shared;
}

type Label = {value: string; keys: string[]; latin: string[]};
const label = (value: string): Label => ({value, keys: nameKeys(value), latin: allLatin.test(value) ? latinWords(value) : []});
const exactLiteral = (value: string)=>value.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,'');
export function preparedTrackTitle(track: string, release: Release) {
 const local=catalogLocalVariant(release,track);
 return {
  printed: label(track), equivalents: titleAliases(track).filter(value => value !== track).map(label),
  localSpellings: local?.spellings?.map(exactLiteral) ?? [],
  localTranslations: local?.translations?.flatMap(nameKeys) ?? [],
  editionNames: local?.editionNames?.map(exactLiteral) ?? [],
  dateTitle: /^\d{1,2}\/\d{1,2}$/u.test(track),
 };
}
export function preparedSourceTitle(title: string) {
 const published = title.normalize('NFKC').trim();
 // Any bracketed addendum must match a known title/translation or exact
 // edition. Never let a fuzzy prefix erase unknown recording information.
 const annotated = published.match(/^(.+?)\s*(?:\(([^()]+)\)|\[([^\[\]]+)\]|【([^【】]+)】)\s*$/u);
 return {
  exact: label(published), literal:exactLiteral(published),
  prefix: hasEditionNote(published) || /[()[\]【】]/u.test(published) ? null : label(published),
  annotated: annotated ? {title: nameKeys(annotated[1]), translation: nameKeys(annotated[2] ?? annotated[3] ?? annotated[4])} : null,
 };
}

export function exactTitleRank(track: ReturnType<typeof preparedTrackTitle>, input: ReturnType<typeof preparedSourceTitle>): number {
 if (track.editionNames.includes(input.literal)) return 3;
 if (track.dateTitle) return exactLiteral(track.printed.value)===input.literal ? 2 : track.localSpellings.includes(input.literal) ? 1 : 0;
 if (intersects(input.exact.keys, track.printed.keys)) return 2;
 if (track.equivalents.some(item => intersects(input.exact.keys, item.keys))) return 1;
 const pair = input.annotated;
 if (pair && !hasEditionNote(input.exact.value)) {
  const titles=[track.printed,...track.equivalents];
  if (titles.some(item => intersects(pair.title,item.keys)) &&
      (intersects(pair.translation,track.localTranslations)||titles.some(item => intersects(pair.translation,item.keys)))) return 1;
 }
 return 0;
}

export function prefixTitleRank(track: ReturnType<typeof preparedTrackTitle>, source: NonNullable<ReturnType<typeof preparedSourceTitle>['prefix']>): number {
 let strongest = 0;
 for (const target of [track.printed, ...track.equivalents]) {
  for (const a of source.keys) for (const b of target.keys) strongest = Math.max(strongest, prefixLength(a,b));
  const words = source.latin;
  // No "the", short root fragments, or one generic English word. Only a
  // complete-word truncation of a verified translated title is eligible.
  if (words.length < 2 || words.length >= target.latin.length ||
      words.filter(word => word.length > 1 && !fillers.has(word)).length < 2 ||
      !words.every((word, i) => target.latin[i] === word)) continue;
  if (words.join('').length >= 6) strongest = Math.max(strongest, words.join('').length);
 }
 return strongest;
}
