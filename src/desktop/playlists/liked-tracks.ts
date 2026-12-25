import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type {CollectionApi} from '../../shared/collection.js';
import type {MediaRecord} from '../../shared/library.js';
import type {Player} from '../playback/player.js';

/** 只有列表里出现同名的不同录音时才补充专辑。找源时的发行提示不能替代实播署名。 */
export function savedTrackLabel(queue: readonly MediaRecord[]) {
  const albums = new Map<string, Set<string>>();
  for (const item of queue) {
    const name = item.name.normalize('NFKC').trim();
    if (!albums.has(name)) albums.set(name, new Set());
    albums.get(name)!.add(item.actualTrack?.album?.trim() ?? '');
  }
  return (item: MediaRecord, display = item.name) => {
    const album = item.actualTrack?.album?.trim();
    const count = albums.get(item.name.normalize('NFKC').trim())?.size ?? 0;
    return album && count > 1 ? display + ' · ' + album : display;
  };
}

const HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4l-1.35-1.23C5.4 14.36 2 11.28 2 7.5 2 4.42 4.42 2 7.5 2c1.74 0 3.41.81 4.5 2.09C13.09 2.81 14.76 2 16.5 2 19.58 2 22 4.42 22 7.5c0 3.78-3.4 6.86-8.65 11.68L12 20.4z"/></svg>';

/** 根据曲目 ID 返回简短来源标签，用于首页与我的主页的「我喜欢」列表。 */
export function likedSourceLabel(id: string): string {
  if (id.startsWith('netease:')) return '网易云';
  if (id.startsWith('qq:')) return 'QQ 音乐';
  if (id.startsWith('kugou:')) return '酷狗';
  return '本地';
}

/** 收藏独立于平台歌单；保存准确平台ID及版本，不按同名合并。 */
export function appendLikeButton(host:HTMLElement,api:CollectionApi,item:MediaRecord,report:(message:string)=>void,iconOnly=false){
 if(item.kind!=='audio'||!api.likedTracks||!api.setLikedTrack)return;
 const button=document.createElement('button');button.type='button';button.className=iconOnly?'icon-button listening-like':'quiet';button.textContent=iconOnly?'♡':uiTextTW('读取喜欢状态…');button.setAttribute('aria-label',uiTextTW('读取喜欢状态'));button.disabled=true;host.append(button);
 void api.likedTracks().then(rows=>{let liked=rows.some(row=>row.id===item.id);const sync=()=>{button.textContent=iconOnly?(liked?'♥':'♡'):(liked?uiTextTW('♥ 已喜欢'):uiTextTW('♡ 加入我喜欢'));button.title=liked?uiTextTW('取消喜欢'):uiTextTW('加入我喜欢');button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(liked));button.disabled=false;};sync();button.onclick=async()=>{button.disabled=true;try{await api.setLikedTrack!(item,!liked);liked=!liked;sync();window.dispatchEvent(new Event('liked-tracks-changed'));}catch(error){button.disabled=false;report((error as Error).message);}};}).catch(()=>{button.textContent=uiTextTW('暂时无法读取收藏');report('无法读取我喜欢，请稍后重试。');});
}

/**
 * 挂载底部播放栏左侧（曲名右侧）的「我喜欢」爱心按钮：
 * - 紧贴当前播放曲目名称右侧，全应用常驻可点；
 * - 播放本地/在线音频时显示，无曲目或播放视频/B站官方视频时自动隐藏；
 * - 监听切歌与全局 liked-tracks-changed 事件保持状态实时同步。
 */
export function mountPlayerLikeButton(
  openPlayerButton: HTMLElement,
  player: Player,
  api: CollectionApi,
  report: (message: string) => void,
  isBilibiliActive: () => boolean,
): () => void {
  if (!api.likedTracks || !api.setLikedTrack) return () => {};

  // Online quality may already have mounted its sibling controls. Reuse that
  // wrapper so the cover, title, source and heart remain in the same grid.
  let wrap = openPlayerButton.parentElement!;
  if (!wrap.classList.contains('player-current-wrap')) {
    wrap = document.createElement('div');
    wrap.className = 'player-current-wrap';
    openPlayerButton.before(wrap);
    wrap.append(openPlayerButton);
  }

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-button player-like-btn';
  button.innerHTML = HEART_SVG;
  button.hidden = true;
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', uiTextTW('加入我喜欢'));
  button.title = uiTextTW('加入我喜欢');
  wrap.append(button);

  let liked = false;
  let currentId: string | null = null;
  let generation = 0;

  const applyVisual = () => {
    button.setAttribute('aria-pressed', String(liked));
    button.title = liked ? uiTextTW('取消喜欢') : uiTextTW('加入我喜欢');
    button.setAttribute('aria-label', button.title);
  };

  const sync = async () => {
    const ticket = ++generation;
    const item = player.current;
    if (isBilibiliActive() || !item || item.kind !== 'audio') {
      currentId = null;
      liked = false;
      button.hidden = true;
      button.disabled = false;
      applyVisual();
      return;
    }
    currentId = item.id;
    button.hidden = false;
    try {
      const rows = await api.likedTracks!();
      if (ticket !== generation || player.current?.id !== item.id || isBilibiliActive()) return;
      liked = rows.some(row => row.id === item.id);
      button.disabled = false;
      applyVisual();
    } catch {
      if (ticket !== generation) return;
      button.disabled = false;
    }
  };

  button.onclick = async () => {
    const item = player.current;
    if (!item || item.kind !== 'audio' || isBilibiliActive()) return;
    button.disabled = true;
    const next = !liked;
    try {
      await api.setLikedTrack!(item, next);
      if (player.current?.id === item.id) {
        liked = next;
        applyVisual();
        if (next) {
          button.classList.remove('is-pop');
          void button.offsetWidth;
          button.classList.add('is-pop');
        }
      }
      button.disabled = false;
      window.dispatchEvent(new Event('liked-tracks-changed'));
    } catch (error) {
      button.disabled = false;
      report((error as Error).message);
    }
  };

  let lastSeenId: string | null = null;
  let lastBili = false;
  const onPlayerChange = () => {
    const bili = isBilibiliActive();
    const id = bili ? null : (player.current?.kind === 'audio' ? player.current.id : null);
    if (id !== lastSeenId || bili !== lastBili) {
      lastSeenId = id;
      lastBili = bili;
      void sync();
    }
  };
  const onLikedChanged = () => {
    if (currentId) void sync();
  };

  player.addEventListener('change', onPlayerChange);
  window.addEventListener('liked-tracks-changed', onLikedChanged);
  void sync();

  return () => void sync();
}

export function mountLikedTracks(host:HTMLElement,api:CollectionApi,records:MediaRecord[],play:(item:MediaRecord,queue:MediaRecord[])=>void,report:(message:string)=>void){
 if(!api.likedTracks)return;
 const section=document.createElement('section');
 section.className='pl-liked-drawer';

 const bar=document.createElement('div');
 bar.className='pl-liked-bar';

 const lead=document.createElement('button');
 lead.type='button';
 lead.className='pl-liked-lead';
 lead.setAttribute('aria-expanded','false');
 const heartMark=document.createElement('span');
 heartMark.className='pl-liked-mark';
 heartMark.textContent='♥';
 const titleWrap=document.createElement('span');
 titleWrap.className='pl-liked-titles';
 const heading=document.createElement('strong');
 heading.textContent=uiTextTW('我喜欢');
 const meta=document.createElement('small');
 meta.textContent=uiTextTW('点亮红心的曲目');
 titleWrap.append(heading,meta);
 lead.append(heartMark,titleWrap);

 const barActions=document.createElement('div');
 barActions.className='pl-liked-bar-actions';
 const playAllBtn=document.createElement('button');
 playAllBtn.type='button';
 playAllBtn.className='pl-liked-action';
 playAllBtn.textContent='▶ 播放全部';
 playAllBtn.hidden=true;
 const toggleBtn=document.createElement('button');
 toggleBtn.type='button';
 toggleBtn.className='pl-liked-action';
 toggleBtn.textContent=uiTextTW('展开 ▾');
 toggleBtn.setAttribute('aria-expanded','false');
 barActions.append(playAllBtn,toggleBtn);
 bar.append(lead,barActions);

 const body=document.createElement('div');
 body.className='pl-liked-body';
 body.hidden=true;
 section.append(bar,body);
 host.append(section);

 let expanded=false;
 let cachedQueue:MediaRecord[]=[];
 let ticket=0;

 const renderBody=()=>{
  body.replaceChildren();
  if(!cachedQueue.length){
   const empty=document.createElement('p');
   empty.className='pl-liked-empty';
   empty.textContent=uiTextTW('还没有点亮喜欢的歌曲。点击底部播放栏歌名旁的爱心即可收进这里。');
   body.append(empty);
   return;
  }
  const list=document.createElement('div');
  list.className='pl-liked-list';
  const label = savedTrackLabel(cachedQueue);
  cachedQueue.forEach((item,idx)=>{
   const row=document.createElement('div');
   row.className='pl-liked-row';

   const playRow=document.createElement('button');
   playRow.type='button';
   playRow.className='pl-liked-row-play';
   const no=document.createElement('span');
   no.className='pl-liked-no';
   no.textContent=String(idx+1).padStart(2,'0');
   const name=document.createElement('span');
   name.className='pl-liked-name';
   name.textContent=label(item);
   name.title=name.textContent;
   const src=document.createElement('span');
   src.className='pl-liked-src';
   src.textContent=likedSourceLabel(item.id);
   playRow.append(no,name,src);
   playRow.onclick=()=>play(item,cachedQueue);

   const unlike=document.createElement('button');
   unlike.type='button';
   unlike.className='pl-liked-unlike';
   unlike.textContent='♥';
   unlike.title=uiTextTW('取消喜欢');
   unlike.setAttribute('aria-label',uiTextTW('取消喜欢 ')+name.textContent);
   unlike.onclick=async()=>{
    if(!api.setLikedTrack)return;
    unlike.disabled=true;
    try{
     await api.setLikedTrack(item,false);
     window.dispatchEvent(new Event('liked-tracks-changed'));
    }catch(error){
     unlike.disabled=false;
     report((error as Error).message);
    }
   };

   row.append(playRow,unlike);
   list.append(row);
  });
  body.append(list);
 };

 const loadLiked=async()=>{
  const current=++ticket;
  try{
   const saved=await api.likedTracks!();
   if(!section.isConnected||current!==ticket)return;
   cachedQueue=saved.map(item=>records.find(row=>row.id===item.id)??item);
   meta.textContent=cachedQueue.length?`${cachedQueue.length}${uiTextTW(" 首 · 跨平台私藏红心")}`:uiTextTW('还没有喜欢的歌曲');
   playAllBtn.hidden=!cachedQueue.length;
   if(expanded)renderBody();
  }catch(error){
   if(section.isConnected&&current===ticket){
    meta.textContent=uiTextTW('读取失败，点击重试');
    report((error as Error).message);
   }
  }
 };

 const toggleExpand=()=>{
  expanded=!expanded;
  body.hidden=!expanded;
  lead.setAttribute('aria-expanded',String(expanded));
  toggleBtn.setAttribute('aria-expanded',String(expanded));
  toggleBtn.textContent=expanded?'收起 ▴':uiTextTW('展开 ▾');
  section.classList.toggle('is-open',expanded);
  if(expanded)renderBody();
 };

 lead.onclick=toggleExpand;
 toggleBtn.onclick=toggleExpand;
 playAllBtn.onclick=()=>{if(cachedQueue.length)play(cachedQueue[0],cachedQueue);};

 const onChanged=()=>{
  if(!section.isConnected){window.removeEventListener('liked-tracks-changed',onChanged);return;}
  void loadLiked();
 };
 window.addEventListener('liked-tracks-changed',onChanged);
 void loadLiked();
}
