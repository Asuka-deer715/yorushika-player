import {translateMarkup} from '../localization/i18n.js';
import type {Player} from '../playback/player.js';
import type {ThemeManager} from '../settings/theme.js';
import {mountThemeHub} from './theme-hub.js';
import {mountTimingHub} from './timing-hub.js';

// Keep the old route ID and selected category when returning from playback.
let selected:'themes'|'timing'='themes';

export function mountCommunityHub(host:HTMLElement, player:Player, themes:ThemeManager, edit:()=>void) {
  if(!document.querySelector('link[data-community-hub]')){
    const style=document.createElement('link');
    style.rel='stylesheet';style.href='theme-hub/community-hub.css';style.dataset.communityHub='';
    document.head.append(style);
  }
  host.className='theme-hub';
  host.innerHTML=translateMarkup(`
    <header class="hub-heading">
      <h1>社区广场</h1>
      <div class="catalog-tabs" role="group" aria-label="广场分类">
        <button type="button" class="secondary" data-section="themes">主题</button>
        <button type="button" class="secondary" data-section="timing">歌词时间轴</button>
      </div>
    </header>
  `);
  const buttons=host.querySelectorAll<HTMLButtonElement>('[data-section]');
  let stop=()=>{};
  function show() {
    stop();
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.section===selected));
    const section=document.createElement('section');
    section.className='hub-section';
    host.append(section);
    const dispose=selected==='timing'?mountTimingHub(section,player):mountThemeHub(section,themes,edit);
    stop=()=>{dispose();section.remove();};
  }
  for(const b of buttons)b.onclick=()=>{
    if(selected===b.dataset.section)return;
    selected=b.dataset.section==='timing'?'timing':'themes';
    show();
  };
  show();
  return ()=>stop();
}
