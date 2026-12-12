import type {UpdateState} from '../../shared/updates.js';
import {enhanceSelect} from '../components/soft-select.js';
/** 更新下载由主进程负责；界面只展示状态，不接触下载URL或文件路径。 */
export function mountUpdateSettings(host:HTMLElement):()=>void {
 const section=document.createElement('section');section.className='setting';
 const copy=document.createElement('span');copy.textContent='版本与更新';const status=document.createElement('small');status.setAttribute('role','status');status.textContent='正在读取版本…';copy.append(status);
 const actions=document.createElement('div');actions.className='row-actions';const channel=document.createElement('select');channel.setAttribute('aria-label','更新通道');for(const [value,label]of [['stable','稳定版'],['preview','包含测试版']]){const option=document.createElement('option');option.value=value;option.textContent=label;channel.append(option);}
 const button=document.createElement('button');button.type='button';button.className='quiet';button.textContent='检查更新';const cancel=document.createElement('button');cancel.type='button';cancel.className='quiet';cancel.textContent='取消下载';cancel.hidden=true;actions.append(channel,button,cancel);section.append(copy,actions);host.append(section);
 enhanceSelect(channel);
 const notes=document.createElement('details');const summary=document.createElement('summary');summary.textContent='更新说明';const text=document.createElement('p');text.style.whiteSpace='pre-wrap';notes.append(summary,text);notes.hidden=true;host.append(notes);
 let state:UpdateState={status:'idle',currentVersion:''},closed=false;let unsubscribe=()=>{};
 const render=(next:UpdateState)=>{if(closed)return;if(!host.isConnected){unsubscribe();closed=true;return;}state=next;const busy=['checking','downloading'].includes(state.status);button.disabled=busy;channel.disabled=busy;const trigger=channel.parentElement?.querySelector<HTMLButtonElement>('.soft-select-trigger');if(trigger)trigger.disabled=busy;cancel.hidden=state.status!=='downloading';notes.hidden=!state.notes;text.textContent=state.notes??'';
  const current=`当前 ${state.currentVersion}`;
  status.textContent=state.status==='checking'?current+' · 正在检查…':state.status==='available'?`${current} · 可更新至 ${state.version}（${((state.size??0)/1048576).toFixed(1)} MiB）`:state.status==='downloading'?`${current} · 已下载 ${((state.received??0)/1048576).toFixed(1)} / ${((state.size??0)/1048576).toFixed(1)} MiB`:state.status==='ready'?`${current} · ${state.version} 已校验。安装将退出播放器并保留个人数据。`:state.status==='error'?current+' · '+state.error:current+(state.checked?' · 未发现所选通道的新版本':' · 点击检查更新');
  button.textContent=state.status==='ready'?'退出并安装':state.status==='available'?'下载更新':'检查更新';
 };
 button.onclick=async()=>{button.disabled=true;try{if(state.status==='ready')await window.updates.install();else render(await (state.status==='available'?window.updates.download():window.updates.check(channel.value as 'stable'|'preview')));}catch(error){status.textContent=(error as Error).message;button.disabled=false;}};
 channel.onchange=()=>{void window.updates.check(channel.value as 'stable'|'preview').then(render).catch(error=>{status.textContent=error.message;});};
 cancel.onclick=()=>{void window.updates.cancel().then(render);};
 if(!window.updates){status.textContent='请重启播放器以加载更新模块';button.disabled=true;return ()=>{};}
 unsubscribe=window.updates.onState(render);void window.updates.state().then(render).catch(()=>{status.textContent='无法读取版本信息，请重启后重试';});return ()=>{closed=true;unsubscribe();};
}
