import type { VideoCategory, MediaRecord } from '../../shared/library.js';
import type { BilibiliClassification, OnlineSource } from '../../shared/online-sources.js';
import { releases } from '../catalog/catalog-data.js';
import { releaseArtist } from '../catalog/catalog-match-keys.js';
import { titleAliases, catalogCharacterKey } from '../../shared/song-aliases.js';
import { canonicalArtist } from './track-editions.js';
import { trackIdentity } from './track-identity.js';

const live=/\b(?:live|concert)\b|ライブ|现场|現場|演唱会|演唱會/iu;
const mv=/\b(?:mv|pv|music\s*video|official\s+(?:music\s+)?video)\b|ミュージックビデオ|音乐录像|音樂錄像/iu;
const alternate=/\b(?:cover|remix|instrumental|karaoke|reaction|tutorial|short|tv\s*size)\b|翻唱|翻奏|混音|伴奏|教程|教学|教學|反应|反應|切片|解说|解說/iu;
const key=(s:string)=>catalogCharacterKey(s);
const normalize=(s:string)=>s.normalize('NFKC').replace(/^\s*P\d+[.、:：\s-]*/i,'')
 .replace(/(?:\[|【|\(|（)(?:高清|中字|中日字幕|双语字幕|雙語字幕|4K|1080P|官方|official|MV|PV)(?:\]|】|\)|）)/gi,' ')
 .replace(/\b(?:official\s+(?:music\s+)?video|music\s+video|official|mv|pv|live|concert)\b|ライブ|现场版|現場版|现场|現場/giu,' ')
 .replace(/[【】「」『』《》]/g,' ').trim();
const aliases=(t:string)=>[...new Set(titleAliases(t).map(key))].filter(Boolean);
export function classifyBilibiliVideo(source:OnlineSource,records:readonly MediaRecord[]):BilibiliClassification{
 const headline=source.title, parent=source.videoTitle??'';
 const text=headline+' '+parent;
 const category:VideoCategory=live.test(text)?'live':mv.test(text)?'official':'unclassified';
 if(alternate.test(text))return {key:source.key,category:category==='live'?'live':'unclassified'};
 const n=normalize(headline), folded=key(n), fragments=n.split(/[|｜/–—-]/).map(key);
 if(!folded)return {key:source.key,category};
 const byIdentity=new Map<string,{title:string;artist:string;audioIds:Set<string>}>();
 function put(title:string,artist:string,id?:string){
  if(!title||!artist)return;
  const artistKey=key(artist),canonical=canonicalArtist(artist);
  const keys=aliases(title);
  const explicit=keys.some(k=>folded===artistKey+k||folded===k+artistKey||canonical==='ヨルシカ'&&['yorushika','夜鹿','ヨルシカ'].some(a=>folded===key(a)+k||folded===k+key(a)));
  const quoted=Array.from(headline.matchAll(/[「『《]([^」』》]+)[」』》]/g),m=>key(m[1])).some(k=>keys.includes(k));
  const artistEvidence=key(text).includes(artistKey)||canonical==='ヨルシカ'&&/ヨルシカ|yorushika|夜鹿/i.test(text);
  const fragmentMatch=artistEvidence&&keys.some(k=>fragments.includes(k));
  const parentArtist=artistKey.length>=3&&key(parent).includes(artistKey);
  const onlyTitle=keys.includes(folded)&&(parentArtist||canonical==='ヨルシカ'&&/ヨルシカ|yorushika|夜鹿/i.test(parent)||category!=='unclassified');
  if(!(explicit||fragmentMatch||onlyTitle||quoted&&artistEvidence))return;
  const identityKey=canonical+'\0'+key(titleAliases(title)[0]??title),existing=byIdentity.get(identityKey)??{title,artist,audioIds:new Set<string>()};if(id)existing.audioIds.add(id);byIdentity.set(identityKey,existing);
 }
 for(const release of releases)for(const title of release.tracks)put(title,releaseArtist(release));
 for(const row of records){if(row.kind!=='audio'||row.missing)continue;const identity=row.catalogTags??row.actualTrack??trackIdentity(row.name);if(identity)put(identity.title,identity.artist,row.id);}
 if(byIdentity.size!==1)return {key:source.key,category};
 const found=[...byIdentity.values()][0],audioId=found.audioIds.size===1?[...found.audioIds][0]:undefined;
 return {key:source.key,category:category==='unclassified'?'official':category,match:{title:found.title,artist:found.artist,...(audioId?{audioId}:{})}};
}
