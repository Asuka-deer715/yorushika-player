import {matchesNarratedRecording} from './recording-credits.js';
import {platformTitleKey} from './platform-title.js';
import {matchOnlineTrack} from './playback-fallback.js';
import type {NeteaseTrack} from '../../shared/netease.js';
import {titleAliases} from '../../shared/song-aliases.js';
import {releases} from '../catalog/catalog-data.js';
import {distinctRecordingAlbum,verifiedYuudachiInstrumental,verifiedEditionTrack} from './track-editions.js';
const key=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
/** 只使用仓库已核对的曲名别名；不做模糊翻译或编辑距离猜测。 */
function canonicalTitle(value:string):string{
 const clean=value.trim().replace(/^[《「『](.*)[》」』]$/u,'$1');
 const aliases=new Set(titleAliases(clean).map(key));
 const known=[...new Set(releases.flatMap(row=>row.tracks).filter(title=>aliases.has(key(title))))];
 return known.length===1?known[0]:clean;
}
const identity=(title:string,artist:string)=>({title:canonicalTitle(title),artist});
/** 只剥离制作/画质标签，保留 live/remix 等版本信息；未知纯曲名不猜歌手。 */
export function trackIdentity(name:string):{title:string;artist:string}|null{
 const clean=name.replace(/\.(mp3|flac|wav|m4a|mp4|mkv|webm)$/i,'').replace(/[\[【(（](?:official\s*(?:music\s*)?(?:video|mv)|mv|music video|\d{3,4}p|4k|8k|高清|中字)[\]】)）]/gi,'').trim();
 const known=(title:string)=>{const canonical=key(canonicalTitle(title));const found=releases.filter(r=>r.tracks.some(t=>key(t)===canonical));const artists=[...new Set(found.map(r=>r.artist??(r.category==='band'?'ヨルシカ':r.category==='nbuna'?'n-buna':r.category==='suis'?'suis':'')))].filter(Boolean);return artists.length===1?artists[0]:null;};
 const author=known(clean);if(author)return identity(clean,author);
 // 平台合作署名可能含“ / ”：优先按带空格的横线分开歌手和歌名。
 const credited=/^(.+?)\s+[-—]\s+(.+)$/.exec(clean);
 if(credited&&/[\/／、&,，×]/u.test(credited[1]))return identity(credited[2],credited[1]);
 const named=/^(ヨルシカ|夜鹿|Yorushika|n-buna|suis)\s*[-—/]\s*(.+)$/i.exec(clean);if(named)return identity(named[2],named[1]);
 const reversed=/^(.+?)\s*[-—/]\s*(ヨルシカ|夜鹿|Yorushika|n-buna|suis)$/i.exec(clean);if(reversed)return identity(reversed[1],reversed[2]);
 const parts=clean.split(/\s+[-—/]\s+|(?<=[^0-9])[-—/](?=[^0-9])/).map(s=>s.trim()).filter(Boolean);
 if(parts.length===2){const a=known(parts[0]),b=known(parts[1]);if(a)return identity(parts[0],parts[1]);if(b)return identity(parts[1],parts[0]);return identity(parts[1],parts[0]);}
 return null;
}

/**
 * 恢复用的在线候选列表：歌手、曲名及版本先逐条严格核对，再按稳定顺序尝试。
 * 单曲/正式专辑只是发行差异，不能直接视为歧义；保留不同ID，供真实取流失败后重试。
 * 此策略只用于在线恢复，不放宽本地同名文件或用户明确选源的保护。
 */
export function recoveryTrackCandidates(tracks:NeteaseTrack[],title:string,artist:string,albumHint?:string):NeteaseTrack[]{
 const instrumental=(value:string)=>/\b(?:instrumental|inst|karaoke)\b|伴奏|纯音乐|純音樂|純音楽|カラオケ|オフ[・\s-]*ボーカル|off[\s-]*vocal/i.test(value.normalize('NFKC'));
 const versions=(value:string,instrumentalAlbum='')=>[
  /\blive\b|ライブ|现场|現場/i.test(value),
  /\bremix\b|混音/i.test(value),
  /\bacoustic\b|アコースティック|不插电/i.test(value),
  instrumental(value+' '+instrumentalAlbum),
  /\bcover\b|翻唱|カバー/i.test(value),
  /\b(?:remaster(?:ed)?|re[ -]?record(?:ed|ing)?|edit)\b|重录|重錄|再録|再录/i.test(value)
 ];
 const wanted=versions(title,albumHint),seen=new Set<string>(),canonical=canonicalTitle(title);
 // 每轮只计算一次目录优先级，避免在filter/sort内部反复扫描与规范化整份目录。
 const formalAlbums=new Set(releases.filter(row=>row.tracks.length>1&&row.tracks.some(song=>key(song)===key(canonical))).map(row=>key(row.name)));
 const requiredAlbum=distinctRecordingAlbum(canonical,albumHint);
 const advance = albumHint && releases.find(row=>row.advanceSingleOf && key(row.album??'')===key(albumHint) && key(row.name)===key(canonical));
 const bareAdvance = advance && key(releases.find(row=>row.id===advance.advanceSingleOf)?.name??'')!==key(advance.name);
 const candidates=tracks.filter(track=>{
  if(requiredAlbum&&key(track.album??'')!==key(requiredAlbum))return false;
  if(advance && key(track.album??'')!==key(advance.album??'') && !(bareAdvance && key(track.album??'')===key(advance.name)))return false;
  // 平台有时将曲名写成原名，只在专辑标注钢琴演奏；不能当作原版自动播放。
  const piano=/(?:\bpiano\b|ピアノ|钢琴|鋼琴)/i;
  if(piano.test(track.title+' '+(track.album??''))&&!piano.test(title+' '+(albumHint??'')))return false;
  // 游戏剪辑版和完整原曲不可互相替换。
  const game=/(?:game\s*(?:ver(?:sion)?\.?|edit)|ゲーム版|游戏版|遊戲版)/i;
  if(game.test(track.title)&&!game.test(title))return false;
  // A TV opening edit or explicit short version is not the full recording.
  const short=/(?:\btv[\s.-]*(?:ver(?:sion)?\b|size\b|edit\b)|\bshort[\s.-]*(?:ver(?:sion)?\b|edit\b)|电视版|動畫版)/i;
  if(short.test(track.title+' '+(track.album??''))&&!short.test(title+' '+(albumHint??'')))return false;
  const actual=versions(track.title+' '+(track.album??''));
  const verifiedInstrumental=verifiedYuudachiInstrumental(track,canonical,artist,albumHint);
  if(actual.some((flag,index)=>flag!==wanted[index]&&!(index===3&&verifiedInstrumental)))return false;
  // 每个候选单独核对身份，不让多个合法发行ID触发唯一匹配函数的歧义分支。
  const equivalent=formalAlbums.has(key(track.album??'')) && platformTitleKey(track.title)===platformTitleKey(canonical);
  if(!verifiedEditionTrack(track,canonical,artist,albumHint)&&!matchesNarratedRecording(track,canonical,artist,albumHint)&&!matchOnlineTrack([{...track,title:equivalent||verifiedInstrumental?canonical:canonicalTitle(track.title)}],canonical,artist))return false;
  if(seen.has(track.id))return false;seen.add(track.id);return true;
 });
 const rank=(track:NeteaseTrack)=>{
  if(albumHint&&key(track.album??'')===key(albumHint))return 0;
  if(formalAlbums.has(key(track.album??'')))return 1;
  return /精选|精選|best|greatest|compilation/i.test(track.album??'')?3:2;
 };
 // ECMAScript稳定排序保持同档候选的接口原序，不随机切换发行。
 return candidates.sort((a,b)=>rank(a)-rank(b));
}

export function matchRecoveryTrack(tracks:NeteaseTrack[],title:string,artist:string,albumHint?:string):NeteaseTrack|null{
 return recoveryTrackCandidates(tracks,title,artist,albumHint)[0]??null;
}
