import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
/** One visible control coordinates existing story/train/film/inkflow/tsuki/fire451 lifecycles. */
export function mountListeningMode(page:HTMLElement){
 const heading=page.querySelector<HTMLElement>('.section-heading');
 if(!heading)return;
 const story=heading.querySelector<HTMLButtonElement>('.story-cue');
 const train=page.querySelector<HTMLButtonElement>('.train-scene-toggle');
 const film=page.querySelector<HTMLButtonElement>('.film-scene-toggle');
 const inkflow=page.querySelector<HTMLButtonElement>('.inkflow-scene-toggle');
 const tsuki=page.querySelector<HTMLButtonElement>('.tsuki-scene-toggle');
 const fire451=page.querySelector<HTMLButtonElement>('.fire451-scene-toggle');
 if(!story&&!train&&!film&&!inkflow&&!tsuki&&!fire451)return;
 const button=document.createElement('button');button.type='button';button.className='quiet listening-mode-cycle';
 for(const trigger of [story,train,film,inkflow,tsuki,fire451])if(trigger){trigger.hidden=true;trigger.tabIndex=-1;}
 const mode=()=>fire451?.getAttribute('aria-pressed')==='true'?'fire451':tsuki?.getAttribute('aria-pressed')==='true'?'tsuki':inkflow?.getAttribute('aria-pressed')==='true'?'inkflow':film?.getAttribute('aria-pressed')==='true'?'film':train?.getAttribute('aria-pressed')==='true'?'train':story?.getAttribute('aria-expanded')==='true'?'story':'default';
 const order=['default',...(story?['story']:[]),...(train?['train']:[]),...(film?['film']:[]),...(inkflow?['inkflow']:[]),...(tsuki?['tsuki']:[]),...(fire451?['fire451']:[])];
 const names:Record<string,string>={default:'默认',story:'故事',train:'窗边',film:'胶片',inkflow:'墨流',tsuki:'月步',fire451:'451'};
 const sync=()=>{const active=mode();const next=order[(order.indexOf(active)+1)%order.length];button.textContent=names[active]+' ↻';button.title=`${uiTextTW("当前：")}${names[active]}${uiTextTW("；点击切换到")}${names[next]}`;button.setAttribute('aria-label',button.title);};
 button.onclick=()=>{const active=mode(),next=order[(order.indexOf(active)+1)%order.length];if(active==='train')train?.click();if(active==='story')story?.click();if(active==='film')film?.click();if(active==='inkflow')inkflow?.click();if(active==='tsuki')tsuki?.click();if(active==='fire451')fire451?.click();if(next==='train')train?.click();if(next==='story')story?.click();if(next==='film')film?.click();if(next==='inkflow')inkflow?.click();if(next==='tsuki')tsuki?.click();if(next==='fire451')fire451?.click();sync();};
 heading.append(button);sync();
 const observer=new MutationObserver(()=>{if(!page.isConnected){observer.disconnect();return;}sync();});
 for(const trigger of [story,train,film,inkflow,tsuki,fire451])if(trigger)observer.observe(trigger,{attributes:true,attributeFilter:['aria-pressed','aria-expanded']});
 page.querySelector('.story-reading-header')?.remove();
}
