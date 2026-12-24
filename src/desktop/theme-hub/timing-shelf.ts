import {maxTimingBytes, timingPackProblem, validTimingPack, type TimingPack} from '../../shared/lyric-timing-pack.js';

// An imported file belongs to the local shelf, never to an active song until confirmed.
const key='community-timing-shelf-v1';
const maxEntries=32;
const maxShelfBytes=1024*1024;

export async function readTimingFile(file:File) {
  if(file.size>maxTimingBytes || !/\.json$/i.test(file.name))throw Error('size');
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  const pack:unknown=JSON.parse(raw);
  if(!validTimingPack(pack))throw Error(timingPackProblem(pack)??'fields');
  return pack;
}

export function readTimingShelf(storage:Storage):TimingPack[] {
  const raw=storage.getItem(key);
  if(!raw)return [];
  if(raw.length>maxShelfBytes)throw Error('storage');
  const packs:unknown=JSON.parse(raw);
  if(!Array.isArray(packs) || packs.length>maxEntries || !packs.every(validTimingPack))throw Error('storage');
  return packs;
}

function same(a:TimingPack,b:TimingPack) {
  return a.name===b.name && a.author===b.author && a.track.title===b.track.title &&
    a.track.artist===b.track.artist && a.track.durationMs===b.track.durationMs &&
    a.track.lyricsFingerprint===b.track.lyricsFingerprint && a.lines.length===b.lines.length &&
    a.lines.every(({index,anchors},i)=>index===b.lines[i].index && anchors.length===b.lines[i].anchors.length &&
      anchors.every(({at,ms},j)=>at===b.lines[i].anchors[j].at && ms===b.lines[i].anchors[j].ms));
}

export function updateTimingShelf(storage:Storage,pack:TimingPack,remove=false) {
  if(!validTimingPack(pack))throw Error('fields');
  const next=readTimingShelf(storage).filter(p=>!same(p,pack));
  if(!remove)next.unshift(pack);
  const raw=JSON.stringify(next);
  if(next.length>maxEntries || new TextEncoder().encode(raw).length>maxShelfBytes)throw Error('capacity');
  storage.setItem(key,raw);
  return next;
}

export function timingDuration(ms:number) {
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}
