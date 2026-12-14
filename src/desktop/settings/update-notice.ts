import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
/** 启动后安静检查稳定版；只有发现更新才展示，不自动下载或退出播放。 */
export function scheduleUpdateNotice(openSettings:()=>void):void {
 if(!window.updates)return;
 window.setTimeout(()=>{
  const next=typeof window.updates.state==='function'
   ?window.updates.state().then(current=>current.supported===false?null:window.updates.check('stable'))
   :window.updates.check('stable');
  void next.then(state=>{
   if(!state||state.status!=='available'||!state.version)return;
   const bar=document.createElement('div');bar.className='update-notice';bar.setAttribute('role','status');
   const label=document.createElement('span');label.textContent=`${uiTextTW("发现新版本 ")}${state.version}`;
   const open=document.createElement('button');open.type='button';open.className='quiet';open.textContent=uiTextTW('查看更新');open.onclick=()=>{bar.remove();openSettings();};
   const close=document.createElement('button');close.type='button';close.className='quiet';close.textContent=uiTextTW('稍后');close.onclick=()=>bar.remove();
   bar.append(label,open,close);document.body.append(bar);
  }).catch(()=>{});
 },15000);
}
