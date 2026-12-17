import { samePack,validPack,type ThemePack } from '../../shared/theme-pack.js';

export type HubSource='bundled'|'community'|'installed'|'imported';
export type HubType='all'|'palette'|'scene';
export interface ThemeEntry {pack:ThemePack;sources:HubSource[]}
export const normalizeHubText=(text:string)=>text.normalize('NFKC').trim().toLowerCase();

export function hubMatches(query:string,...fields:string[]) {
  const terms=normalizeHubText(query).split(/\s+/u).filter(Boolean);
  const values=fields.map(normalizeHubText);
  return terms.every(term=>values.some(value=>value.includes(term)));
}

export function themeEntries(sources: readonly (readonly [HubSource,readonly ThemePack[]])[]):ThemeEntry[] {
  const entries:ThemeEntry[]=[];
  for(const [origin,packs] of sources){
    for(const pack of packs){
      if(!validPack(pack))continue;
      const found=entries.find(value=>samePack(value.pack,pack));
      if(found){if(!found.sources.includes(origin))found.sources.push(origin);}
      else entries.push({pack,sources:[origin]});
    }
  }
  return entries;
}

export function browseThemes(entries:readonly ThemeEntry[],source:HubSource|'all',kind:HubType,query:string,
  title:(pack:ThemePack)=>string, keywords:(entry:ThemeEntry)=>string[]=()=>[]) {
  return entries.filter(entry=>(source==='all'||entry.sources.includes(source))&&
    (kind==='all'||entry.pack.version===(kind==='palette'?1:2))&&
    hubMatches(query,title(entry.pack),entry.pack.name,entry.pack.author,entry.pack.license,...keywords(entry)));
}

export function timingSongCandidate(song:{title:string;artist?:string},candidate:{title:string;artist:string}) {
  return normalizeHubText(song.title)===normalizeHubText(candidate.title) &&
    (!song.artist || normalizeHubText(song.artist)===normalizeHubText(candidate.artist));
}
