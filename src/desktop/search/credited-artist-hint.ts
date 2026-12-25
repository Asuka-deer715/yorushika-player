
import type { UnifiedOnlineTrack } from '../shell/unified-search.js';

const key=(value:string)=>value.normalize('NFKC').trim().toLowerCase().replace(/[。.!！]+$/u,'');

/** A partial query needs corroboration across recordings, not a single ranked hit. */
export function creditedArtistCandidates(tracks:ReadonlyArray<UnifiedOnlineTrack>):string[]{
  const artistCounts=new Map<string,{name:string;tracks:Set<string>}>();
  for(const track of tracks.slice(0,20))for(const name of track.artist.split(/\s+\/\s+/u).map(x=>x.trim()).filter(Boolean)){
    const k=key(name);if(!k)continue;
    const group=artistCounts.get(k)??{name,tracks:new Set<string>()};group.tracks.add(key(track.title));artistCounts.set(k,group);
  }
  return [...artistCounts.values()].sort((a,b)=>b.tracks.size-a.tracks.size).slice(0,4).map(x=>x.name);
}
export function creditedArtistHint(query:string,tracks:ReadonlyArray<UnifiedOnlineTrack>):string|undefined{
  const term=key(query);
  if([...term.replace(/\s/g,'')].length<3)return;
  const seen=new Set<string>(), byArtist=new Map<string,{name:string;count:number}>();
  for(const track of tracks.slice(0,20)){
    const id=key(track.artist)+'\0'+key(track.title);
    if(seen.has(id))continue;
    seen.add(id);
    const unique=new Set<string>();
    for(const name of track.artist.split(/\s+\/\s+/u).map(text=>text.trim()).filter(Boolean)){
      const candidate=key(name);
      if(candidate===term||!candidate.includes(term)||unique.has(candidate))continue;
      unique.add(candidate);
      const row=byArtist.get(candidate)??{name,count:0};
      row.count++;
      byArtist.set(candidate,row);
    }
  }
  const [best,runner]=[...byArtist.values()].sort((a,b)=>b.count-a.count);
  if(!best||best.count<3||best.count/seen.size<.6||runner&&best.count<runner.count*2)return;
  return best.name;
}
