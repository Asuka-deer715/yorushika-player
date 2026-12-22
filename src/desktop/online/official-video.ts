import { formatText, traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type {CollectionApi} from '../../shared/collection.js';
import type {MediaRecord} from '../../shared/library.js';
import {mountBilibiliDetails} from './bilibili-details.js';
import type {OnlineSource,OnlineSourcesApi,VideoBounds,BilibiliVideoState} from '../../shared/online-sources.js';
/** 使用同会话官方完整视频页，不再落入外链 iframe 的低清播放路径。 */
export function officialVideoUrl(source:OnlineSource):string{
 if(source.platform!=='bilibili'||!/^BV[0-9a-z]{10}$/i.test(source.remoteId)||!Number.isSafeInteger(source.part)||source.part<1||source.part>10000)throw Error('无效的B站视频');
 return `https://www.bilibili.com/video/${source.remoteId}/?p=${source.part}`;
}
/** 恢复播放后清除旧超时提示，正常播放时不在画面下方堆放说明。 */
export function videoStatusText(state:BilibiliVideoState):string{return state.ready?'':state.error||(state.loading?'正在连接B站播放器…':'');}
export function mountOfficialVideo(host:HTMLElement,source:OnlineSource,api:OnlineSourcesApi,back?:()=>void,initialQueue:readonly OnlineSource[]=[],selectEntry?:(key:string)=>void,collection?:CollectionApi,records:readonly MediaRecord[]=[]):()=>void{
 officialVideoUrl(source);
 const panel=document.createElement('section');panel.className='bili-video-page';
 const header=document.createElement('div');header.className='section-heading bili-video-heading';
 const close=document.createElement('button');close.type='button';close.className='icon-button';close.textContent='⌄';close.title=uiTextTW('收起播放页');close.setAttribute('aria-label',uiTextTW('收起播放页'));close.onclick=()=>back?.();
 const title=document.createElement('h1');title.textContent=source.title;
 const account=document.createElement('button');account.type='button';account.className='bili-account-button';account.textContent=uiTextTW('登录B站');
 header.append(close,title,account);
 const surface=document.createElement('div');surface.className='bili-video-surface';surface.textContent=uiTextTW('正在连接B站播放器…');
 const stage=document.createElement('div');stage.className='bili-video-stage';
 const queue=document.createElement('section');queue.className='bili-queue';queue.hidden=true;queue.setAttribute('aria-label',uiTextTW('视频选集'));
 const queueHeading=document.createElement('h2');queueHeading.className='bili-queue-heading';
 const queueList=document.createElement('div');queueList.className='bili-queue-list';queue.append(queueHeading,queueList);
 let queueRows=initialQueue,queueSignature='';
 const showQueue=(rows:readonly OnlineSource[])=>{
  queueRows=rows;const items=rows.filter(row=>row.platform==='bilibili');const i=items.findIndex(row=>row.key===source.key);const visible=items.length>1&&i>=0;queue.hidden=!visible;stage.classList.toggle('has-bili-queue',visible);if(!visible)return;
  const sig=JSON.stringify(items);if(sig===queueSignature)return;queueSignature=sig;queueHeading.textContent=formatText('视频选集（{1}/{2}）',i+1,items.length);queueList.replaceChildren();
  for(const [index,item] of items.entries()){const button=document.createElement('button');button.type='button';button.className='bili-queue-row';button.dataset.biliQueueKey=item.key;button.setAttribute('aria-current',String(item.key===source.key));const number=document.createElement('span');number.className='bili-queue-number';number.textContent=String(index+1).padStart(2,'0');const name=document.createElement('span');name.className='bili-queue-name';name.textContent=item.title;name.title=item.title;button.append(number,name);button.onclick=()=>selectEntry?.(item.key);queueList.append(button);}
  const current=queueList.querySelector<HTMLElement>('[aria-current=true]');if(current)queueList.scrollTop=Math.max(0,current.offsetTop-queueList.offsetTop-queueList.clientHeight/3);
 };
 stage.append(surface,queue);showQueue(initialQueue);
 const status=document.createElement('p');status.className='bili-video-status';status.setAttribute('role','status');status.textContent='';
 const retry=document.createElement('button');retry.type='button';retry.className='icon-button';retry.textContent='↻';retry.title=uiTextTW('重新加载视频');retry.setAttribute('aria-label',uiTextTW('重新加载视频'));retry.onclick=()=>{void api.bilibiliVideoControl('reload').catch(()=>status.textContent=uiTextTW('重新加载失败，请检查网络。'));};
 const danmaku=document.createElement('button');danmaku.type='button';danmaku.className='bili-account-button';danmaku.textContent=uiTextTW('弹幕');danmaku.title=uiTextTW('切换画面弹幕');danmaku.onclick=()=>{void api.bilibiliVideoControl('danmaku').then(ok=>{if(!ok)status.textContent=uiTextTW('弹幕开关暂未就绪，请稍后重试。');}).catch(()=>status.textContent=uiTextTW('暂时无法切换弹幕。'));};
 header.insertBefore(danmaku,account);header.insertBefore(retry,account);panel.append(header,stage,status);const details=collection?mountBilibiliDetails(source,api,collection,records):undefined;if(details)panel.append(details.element);host.replaceChildren(panel);
 let destroyed=false,loggedIn=false;
 const accountLabel=()=>{
  account.textContent=loggedIn?uiTextTW('B站已登录'):uiTextTW('登录B站');
  account.classList.toggle('is-logged-in',loggedIn);
  account.title=loggedIn?uiTextTW('退出B站登录'):uiTextTW('使用B站账号登录');
 };
 void api.bilibiliStatus().then(state=>{loggedIn=state.loggedIn;accountLabel();}).catch(()=>{status.textContent=uiTextTW('暂时无法确认B站登录状态，可点击登录后重试。');});
 account.onclick=()=>{account.disabled=true;void (loggedIn?api.bilibiliLogout():api.bilibiliLogin()).then(state=>{loggedIn=state.loggedIn;accountLabel();return api.bilibiliVideoControl('reload');}).catch(()=>{status.textContent=uiTextTW('登录未完成，请检查网络并使用B站账号确认登录。');}).finally(()=>account.disabled=false);};
 const unsubscribe=api.onBilibiliVideoState(state=>{if(state.key!==source.key||!state.active||destroyed)return;details?.update(state);if(state.queue)showQueue(state.queue);const selected=queueRows.length>1?queueRows.find(row=>row.key===source.key):undefined;if(state.title||selected)title.textContent=selected?.title||state.title||source.title;surface.textContent=state.ready?'':state.error??uiTextTW('正在连接B站播放器…');status.textContent=videoStatusText(state);});
 // Clip the native view to the scrolled content viewport so lyric and download controls remain usable.
 const rect=():VideoBounds=>{const r=surface.getBoundingClientRect(),viewport=host.closest('main')?.getBoundingClientRect();const x=Math.max(0,r.left,viewport?.left??0),y=Math.max(0,r.top,viewport?.top??0),right=Math.min(window.innerWidth,r.right,viewport?.right??window.innerWidth),bottom=Math.min(window.innerHeight,r.bottom,viewport?.bottom??window.innerHeight);return {x,y,width:Math.max(0,right-x),height:Math.max(0,bottom-y)};};
 let raf=0;
 const layout=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(!destroyed)void api.bilibiliVideoBounds(rect()).catch(()=>{});});};
 const resize=new ResizeObserver(layout);resize.observe(surface);window.addEventListener('scroll',layout,true);
 void api.bilibiliVideoOpen(source.key,rect()).catch(()=>{status.textContent=uiTextTW('B站播放器连接失败，请重新加载或检查网络。');});
 return ()=>{destroyed=true;details?.destroy();cancelAnimationFrame(raf);resize.disconnect();unsubscribe();window.removeEventListener('scroll',layout,true);void api.bilibiliVideoBounds({x:0,y:0,width:0,height:0}).catch(()=>{});};
}
