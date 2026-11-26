import type {CollectionApi} from '../../shared/collection.js';
import type {NeteaseTrack} from '../../shared/netease.js';
import {sameSongTitle} from '../../shared/song-aliases.js';
import {normalize,releases} from '../catalog/catalog-data.js';
import {releaseCover} from '../catalog/catalog-artwork.js';

const known=new Map<string,NeteaseTrack>();
const pending=new Map<string,Promise<string>>();
export function rememberOnlineTracks(tracks:NeteaseTrack[]){for(const track of tracks)known.set(track.id,track);}
export function onlineCover(api:CollectionApi,id:string,name:string):Promise<string>{
 const existing=pending.get(id);if(existing)return existing;
 const task=(async()=>{
  const key='netease-track-'+id;
  const saved=await window.catalogCoverCache.get(key);if(saved)return saved;
  const parts=name.split(' - ');let track=known.get(id)??{id,artist:parts.shift()??'',title:parts.join(' - ')};
  if(!track.cover){const results=await api.searchPlatformLyrics('netease',track.title,track.artist).catch(()=>[]);const exact=results.find(item=>item.id===id);if(exact)track=exact;}
  if(track.cover){try{const url=new URL(track.cover);if(['p1.music.126.net','p2.music.126.net','p3.music.126.net','p4.music.126.net'].includes(url.hostname)){url.protocol='https:';return await window.catalogCoverCache.save(key,url.href);}}catch{/* Try the catalog below. */}}
  const isBand=track.artist.split(/\s*\/\s*/).some(artist=>['ヨルシカ','yorushika','夜鹿'].includes(normalize(artist)));
  if(isBand){const matches=releases.filter(release=>release.category==='band'&&release.tracks.some(title=>sameSongTitle(title,track.title)));const byAlbum=matches.find(release=>track.album&&normalize(release.album??release.name)===normalize(track.album));const release=byAlbum??(matches.length===1?matches[0]:undefined);if(release)return releaseCover(api,release);}
  return '';
 })().catch(()=> '');pending.set(id,task);void task.then(()=>pending.delete(id));return task;
}
