import type {LyricLanguage,LyricLine,Lyrics} from '../../shared/collection.js';

type AuxiliaryLanguage='translation'|'romaji';
type TimedLine=LyricLine & {time:number;baseTime?:number};
type Group={time:number;lines:TimedLine[]};
type Candidate={index:number;anchor:number;delta:number;bracketed:boolean};
export interface PlaybackLyricRow {
  time:number;
  tracks:Lyrics['tracks'];
  /** Visible context only; must never seek, activate, bookmark, or drive scrolling. */
  secondary:boolean;
}

const TIGHT=.30; // Same tolerance as the single-line timing adjustment.
const WIDE=1.55; // Only with neighboring or cross-track corroboration.
const EPS=1e-7;
const aux=['translation','romaji'] as const;
const isTimed=(line:LyricLine):line is TimedLine=>line.time!==null&&Number.isFinite(line.time)&&line.time>=0;
const baseTime=(line:TimedLine)=>typeof line.baseTime==='number'&&Number.isFinite(line.baseTime)&&line.baseTime>=0
  ?line.baseTime:line.time;
const emptyTracks=():Lyrics['tracks']=>({original:[],translation:[],romaji:[]});

function nearby(times:readonly number[],time:number,bound:number,separation:number) {
  let lo=0,hi=times.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(times[mid]<time)lo=mid+1;else hi=mid;}
  const low=lo>0?time-times[lo-1]:Infinity;
  const high=lo<times.length?times[lo]-time:Infinity;
  const distance=Math.min(low,high);
  if(distance>bound+EPS || Math.abs(low-high)<separation-EPS)return undefined;
  return {anchor:low<high?lo-1:lo,distance};
}

function alignedCandidates(lines:readonly LyricLine[],times:readonly number[]) {
  const byTime=new Map<number,TimedLine[]>();
  for(const line of lines)if(isTimed(line)){
    const time=baseTime(line);
    const group=byTime.get(time);
    if(group)group.push(line);
    else byTime.set(time,[line]);
  }
  const groups=[...byTime].map(([time,lines]):Group=>({time,lines})).sort((a,b)=>a.time-b.time);
  const anchors=new Map(times.map((time,index)=>[time,index]));
  const locked=new Map<number,number>();
  const used=new Set<number>();
  const take=(index:number,anchor:number)=>{locked.set(index,anchor);used.add(anchor);};
  groups.forEach((group,index)=>{
    const anchor=anchors.get(group.time);
    if(anchor!==undefined)take(index,anchor);
  });
  const close=new Map<number,{index:number;distance:number;ambiguous:boolean}>();
  groups.forEach((group,index)=>{
    if(locked.has(index))return;
    const hit=nearby(times,group.time,TIGHT,.02);
    if(!hit||used.has(hit.anchor))return;
    const old=close.get(hit.anchor);
    if(!old || hit.distance<old.distance-EPS)close.set(hit.anchor,{index,distance:hit.distance,ambiguous:false});
    else if(Math.abs(hit.distance-old.distance)<=EPS)old.ambiguous=true;
  });
  for(const [anchor,hit] of close)if(!hit.ambiguous)take(hit.index,anchor);

  const wide=new Map<number,Candidate>();
  const certain: [number,number][]=[[-1,-1],...[...locked].sort(([a],[b])=>a-b),[groups.length,times.length]];
  for(let block=1;block<certain.length;block++){
    const [first,left]=certain[block-1], [last,right]=certain[block];
    const count=last-first-1;
    if(!count||right-left<2)continue;
    // Two reliable anchors plus an equal ordered gap can establish correspondence.
    if(first>=0&&last<groups.length&&right-left-1===count){
      const candidates=Array.from({length:count},(_,i)=>{
        const index=first+1+i,anchor=left+1+i;
        return {index,anchor,delta:groups[index].time-times[anchor],bracketed:true};
      });
      const shift=candidates.map(p=>p.delta);
      if(shift.every(d=>Math.abs(d)<=WIDE+EPS)&&Math.max(...shift)-Math.min(...shift)<=.44+EPS
          &&candidates.every(c=>nearby(times,groups[c.index].time,WIDE,.14)?.anchor===c.anchor)){
        for(const hit of candidates)wide.set(hit.index,hit);
        continue;
      }
    }
    // With only a nearby clue, reject competing or non-unique targets rather than guessing.
    const collisions=new Map<number,Candidate[]>();
    for(let index=first+1;index<last;index++){
      const hit=nearby(times,groups[index].time,WIDE,.14);
      if(!hit||hit.anchor<=left||hit.anchor>=right)continue;
      const candidate={index,anchor:hit.anchor,delta:groups[index].time-times[hit.anchor],bracketed:false};
      const bucket=collisions.get(hit.anchor);
      if(bucket)bucket.push(candidate);else collisions.set(hit.anchor,[candidate]);
    }
    for(const bucket of collisions.values())if(bucket.length===1)wide.set(bucket[0].index,bucket[0]);
  }
  return {groups,locked,wide};
}

type Plan=ReturnType<typeof alignedCandidates>;
function confirmedMatches(plan:Plan,peer:Plan) {
  const accepted=new Map(plan.locked);
  const corroboration=new Map<number,number>();
  for(const [i,anchor] of peer.locked)corroboration.set(anchor,peer.groups[i].time);
  for(const c of peer.wide.values())corroboration.set(c.anchor,peer.groups[c.index].time);
  const supported=(c:Candidate)=>{
    const other=corroboration.get(c.anchor);
    return other!==undefined&&Math.abs(plan.groups[c.index].time-other)<=.24+EPS;
  };
  const candidates=[...plan.wide.values()].sort((a,b)=>a.index-b.index);
  for(let i=0;i<candidates.length;){
    const first=candidates[i];
    if(first.bracketed){accepted.set(first.index,first.anchor);i++;continue;}
    let end=i+1;
    while(end<candidates.length){
      const before=candidates[end-1],next=candidates[end];
      if(next.bracketed||next.index!==before.index+1||next.anchor!==before.anchor+1
          ||Math.sign(next.delta)!==Math.sign(first.delta)||Math.abs(next.delta-first.delta)>.44+EPS)break;
      end++;
    }
    const last=candidates[end-1], run=candidates.slice(i,end);
    const adjacent=plan.locked.get(first.index-1)===first.anchor-1 || plan.locked.get(last.index+1)===last.anchor+1;
    if((run.length>=2&&(adjacent||run.every(supported))) || (adjacent&&supported(first))){
      for(const hit of run)accepted.set(hit.index,hit.anchor);
    }
    i=end;
  }
  return accepted;
}

/** Ordinary reading only. Never rewrite original objects, raw time, offset, or word timing. */
export function playbackLyricRows(tracks:Lyrics['tracks'],enabled:readonly LyricLanguage[]):PlaybackLyricRow[] {
  const rows=new Map<number,PlaybackLyricRow>(),secondary=new Map<number,PlaybackLyricRow>();
  const rowAt=(time:number,quiet=false)=>{
    const set=quiet?secondary:rows,known=set.get(time);
    if(known)return known;
    const made:PlaybackLyricRow={time,tracks:emptyTracks(),secondary:quiet};
    set.set(time,made);
    return made;
  };
  const originals=tracks.original.filter(isTimed);
  if(originals.length){
    const anchors=new Map<number,PlaybackLyricRow>();
    for(const line of originals){
      const row=rowAt(line.time);
      row.tracks.original.push(line);
      // Match using source time so a user adjustment cannot reassign another language.
      anchors.set(baseTime(line),row);
    }
    const times=[...anchors.keys()].sort((a,b)=>a-b);
    const plans={translation:alignedCandidates(tracks.translation,times),romaji:alignedCandidates(tracks.romaji,times)};
    for(const language of aux)if(enabled.includes(language)){
      const plan=plans[language],other=plans[language==='translation'?'romaji':'translation'];
      const assigned=confirmedMatches(plan,other);
      plan.groups.forEach((group,index)=>{
        const anchor=assigned.get(index);
        if(anchor!==undefined)anchors.get(times[anchor])!.tracks[language].push(...group.lines);
        else for(const line of group.lines)rowAt(line.time,true).tracks[language].push(line);
      });
      for(const line of tracks[language])if(line.time!==null&&!isTimed(line))rowAt(Infinity,true).tracks[language].push(line);
    }
  }else{
    // Without a timed original, preserve the existing auxiliary-only playback rows.
    for(const language of enabled)for(const line of tracks[language]){
      if(isTimed(line))rowAt(line.time).tracks[language].push(line);
      else if(language!=='original'&&line.time!==null)rowAt(Infinity,true).tracks[language].push(line);
    }
  }
  return [...rows.values(),...secondary.values()].sort((a,b)=>(a.time-b.time)||Number(a.secondary)-Number(b.secondary));
}
