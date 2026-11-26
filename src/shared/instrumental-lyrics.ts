import type {LyricLine,Lyrics} from './collection';

/** A standalone instrumental notice can be accompanied by ordinary credits. */
export function isInstrumentalPlaceholder(lines:LyricLine[]):boolean{
 const notice=(text:string)=>/^(?:纯音乐(?:请欣赏)?|純音樂(?:請欣賞)?|純音楽(?:お楽しみください)?|instrumental|instrumentalpleaseenjoy)$/.test(text.normalize('NFKC').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu,''));
 const credit=(text:string)=>/^(?:作词|作詞|作曲|编曲|編曲|演唱|作曲者|作詞者|composer|lyricist|arranger|vocal|vocals)\s*[:：]\s*\S/u.test(text.trim());
 return lines.some(line=>notice(line.text))&&lines.every(line=>notice(line.text)||credit(line.text));
}
export function displayLyricTracks(tracks:Lyrics['tracks']):Lyrics['tracks']{
 return isInstrumentalPlaceholder(tracks.original)?{original:tracks.original,translation:[],romaji:[]}:tracks;
}
