import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import type {OnlineSource,OnlineSourcesApi,VideoBounds,BilibiliVideoState} from '../../shared/online-sources.js';
/** 使用同会话官方完整视频页，不再落入外链 iframe 的低清播放路径。 */
export function officialVideoUrl(source:OnlineSource):string{
 if(source.platform!=='bilibili'||!/^BV[0-9a-z]{10}$/i.test(source.remoteId)||!Number.isSafeInteger(source.part)||source.part<1||source.part>10000)throw Error('无效的B站视频');
 return `https://www.bilibili.com/video/${source.remoteId}/?p=${source.part}`;
}
/** 恢复播放后清除旧超时提示，正常播放时不在画面下方堆放说明。 */
export function videoStatusText(state:BilibiliVideoState):string{return state.ready?'':state.error||(state.loading?'正在连接B站播放器…':'');}
export function mountOfficialVideo(host:HTMLElement,source:OnlineSource,api:OnlineSourcesApi,back?:()=>void):()=>void{
 officialVideoUrl(source);
 const panel=document.createElement('section');panel.className='bili-video-page';
 const header=document.createElement('div');header.className='section-heading bili-video-heading';
 const close=document.createElement('button');close.type='button';close.className='icon-button';close.textContent='⌄';close.title=uiTextTW('收起播放页');close.setAttribute('aria-label',uiTextTW('收起播放页'));close.onclick=()=>back?.();
 const title=document.createElement('h1');title.textContent=source.title;
 const account=document.createElement('button');account.type='button';account.className='bili-account-button';account.textContent=uiTextTW('登录B站');
 header.append(close,title,account);
 const surface=document.createElement('div');surface.className='bili-video-surface';surface.textContent=uiTextTW('正在连接B站播放器…');
 const status=document.createElement('p');status.className='bili-video-status';status.setAttribute('role','status');status.textContent='';
 const retry=document.createElement('button');retry.type='button';retry.className='icon-button';retry.textContent='↻';retry.title=uiTextTW('重新加载视频');retry.setAttribute('aria-label',uiTextTW('重新加载视频'));retry.onclick=()=>{void api.bilibiliVideoControl('reload').catch(()=>status.textContent=uiTextTW('重新加载失败，请检查网络。'));};
 const danmaku=document.createElement('button');danmaku.type='button';danmaku.className='bili-account-button';danmaku.textContent=uiTextTW('弹幕');danmaku.title=uiTextTW('切换画面弹幕');danmaku.onclick=()=>{void api.bilibiliVideoControl('danmaku').then(ok=>{if(!ok)status.textContent=uiTextTW('弹幕开关暂未就绪，请稍后重试。');}).catch(()=>status.textContent=uiTextTW('暂时无法切换弹幕。'));};
 header.insertBefore(danmaku,account);header.insertBefore(retry,account);panel.append(header,surface,status);host.replaceChildren(panel);
 let destroyed=false,loggedIn=false;
 const accountLabel=()=>{account.textContent=loggedIn?uiTextTW('B站已登录'):uiTextTW('登录B站');account.title=loggedIn?uiTextTW('退出B站登录'):uiTextTW('使用B站账号登录');};
 void api.bilibiliStatus().then(state=>{loggedIn=state.loggedIn;accountLabel();}).catch(()=>{status.textContent=uiTextTW('暂时无法确认B站登录状态，可点击登录后重试。');});
 account.onclick=()=>{account.disabled=true;void (loggedIn?api.bilibiliLogout():api.bilibiliLogin()).then(state=>{loggedIn=state.loggedIn;accountLabel();return api.bilibiliVideoControl('reload');}).catch(()=>{status.textContent=uiTextTW('登录未完成，请检查网络并使用B站账号确认登录。');}).finally(()=>account.disabled=false);};
 const unsubscribe=api.onBilibiliVideoState(state=>{if(state.key!==source.key||!state.active||destroyed)return;if(state.title)title.textContent=state.title;surface.textContent=state.ready?'':state.error??uiTextTW('正在连接B站播放器…');status.textContent=videoStatusText(state);});
 const rect=():VideoBounds=>{const r=surface.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
 let raf=0;
 const layout=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(!destroyed)void api.bilibiliVideoBounds(rect()).catch(()=>{});});};
 const resize=new ResizeObserver(layout);resize.observe(surface);window.addEventListener('scroll',layout,true);
 void api.bilibiliVideoOpen(source.key,rect()).catch(()=>{status.textContent=uiTextTW('B站播放器连接失败，请重新加载或检查网络。');});
 return ()=>{destroyed=true;cancelAnimationFrame(raf);resize.disconnect();unsubscribe();window.removeEventListener('scroll',layout,true);void api.bilibiliVideoBounds({x:0,y:0,width:0,height:0}).catch(()=>{});};
}
