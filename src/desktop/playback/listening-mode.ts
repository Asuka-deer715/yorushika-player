/** One visible control coordinates existing story/train lifecycles. */
export function mountListeningMode(page:HTMLElement){
 const heading=page.querySelector<HTMLElement>('.section-heading');
 if(!heading)return;
 const story=heading.querySelector<HTMLButtonElement>('.story-cue');
 const train=page.querySelector<HTMLButtonElement>('.train-scene-toggle');
 if(!story&&!train)return;
 const button=document.createElement('button');button.type='button';button.className='quiet listening-mode-cycle';
 for(const trigger of [story,train])if(trigger){trigger.hidden=true;trigger.tabIndex=-1;}
 const mode=()=>train?.getAttribute('aria-pressed')==='true'?'train':story?.getAttribute('aria-expanded')==='true'?'story':'default';
 const order=['default',...(story?['story']:[]),...(train?['train']:[])];
 const names:Record<string,string>={default:'默认',story:'故事',train:'窗边'};
 const sync=()=>{const active=mode();const next=order[(order.indexOf(active)+1)%order.length];button.textContent=names[active]+' ↻';button.title=`当前：${names[active]}；点击切换到${names[next]}`;button.setAttribute('aria-label',button.title);};
 button.onclick=()=>{const active=mode(),next=order[(order.indexOf(active)+1)%order.length];if(active==='train')train?.click();if(active==='story')story?.click();if(next==='train')train?.click();if(next==='story')story?.click();sync();};
 heading.append(button);sync();
 const observer=new MutationObserver(()=>{if(!page.isConnected){observer.disconnect();return;}sync();});
 for(const trigger of [story,train])if(trigger)observer.observe(trigger,{attributes:true,attributeFilter:['aria-pressed','aria-expanded']});
 page.querySelector('.story-reading-header')?.remove();
}
