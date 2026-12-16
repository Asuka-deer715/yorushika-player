import { fitInkflowMenu, inkflowMenuBounds } from './inkflow-menu-layout.js';
import { t } from '../localization/i18n.js';

export function inkflowMore(actions: HTMLButtonElement[]): {element:HTMLElement; dispose():void} {
  if (!document.querySelector('link[data-inkflow-tools]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = 'playback/inkflow-tools.css'; link.dataset.inkflowTools = '';
    document.head.append(link);
  }
  const element = document.createElement('div');
  element.className = 'inkflow-more';
  const button = document.createElement('button');
  button.className = 'inkflow-ctrl'; button.type = 'button'; button.textContent = t('更多');
  const panel = document.createElement('div');
  panel.id = 'inkflow-more-actions'; panel.className = 'inkflow-more-actions';
  panel.setAttribute('role','group'); panel.setAttribute('aria-label',t('更多'));
  button.setAttribute('aria-controls',panel.id);
  button.setAttribute('aria-expanded','false');
  panel.hidden = true;

  let listeners:AbortController|undefined;
  let resize:ResizeObserver|undefined;
  function close(restore = false) {
    listeners?.abort();
    resize?.disconnect();
    resize=undefined;
    listeners = undefined;
    panel.hidden = true;
    button.setAttribute('aria-expanded','false');
    if (restore) button.focus({preventScroll:true});
  }
  const visibleActions = () => actions.filter(action => !action.hidden && !action.disabled);
  function position() {
    const viewport={width:document.documentElement.clientWidth,height:document.documentElement.clientHeight};
    const stage=element.closest<HTMLElement>('.inkflow-scene');
    const bounds=inkflowMenuBounds(stage?.getBoundingClientRect()??{left:0,top:0,right:viewport.width,bottom:viewport.height},viewport);
    panel.style.setProperty('--inkflow-menu-max-width',Math.max(0,bounds.right-bounds.left)+'px');
    panel.style.maxHeight='none';
    const host=element.getBoundingClientRect();
    const menu=fitInkflowMenu(bounds,button.getBoundingClientRect(),{
      width:panel.offsetWidth,height:panel.offsetHeight,
    },getComputedStyle(button).direction==='rtl');
    panel.style.left=(menu.left-host.left)+'px';
    panel.style.top=(menu.top-host.top)+'px';
    panel.style.maxHeight=menu.height+'px';
    panel.dataset.opens=menu.opensAbove?'above':'below';
  }
  function focusItem(item:HTMLButtonElement|undefined) {
    if(!item)return;
    item.focus({preventScroll:true});
    const menu=panel.getBoundingClientRect(),line=item.getBoundingClientRect();
    if(line.top<menu.top+5)panel.scrollTop-=menu.top+5-line.top;
    else if(line.bottom>menu.bottom-5)panel.scrollTop+=line.bottom-menu.bottom+5;
  }
  function open() {
    panel.hidden = false;
    position();
    button.setAttribute('aria-expanded','true');
    listeners = new AbortController();
    const signal = listeners.signal;
    const outside = (event:Event) => { if (!element.contains(event.target as Node)) close(); };
    window.addEventListener('pointerdown',outside,{capture:true,signal});
    window.addEventListener('focusin',outside,{capture:true,signal});
    window.addEventListener('resize',()=>position(),{signal});
    const stage=element.closest('.inkflow-scene');
    if(stage && typeof ResizeObserver==='function'){
      resize=new ResizeObserver(position);
      resize.observe(stage);
    }
    window.addEventListener('keydown',event=>{
      if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229) return;
      event.stopPropagation();
      event.preventDefault();
      close(true);
    },{capture:true,signal});
    focusItem(visibleActions()[0]);
  }
  button.onclick = () => panel.hidden ? open() : close(true);
  button.onkeydown = event => {
    if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && panel.hidden) {
      event.preventDefault();
      open();
      if (event.key === 'ArrowUp') focusItem(visibleActions().at(-1));
    }
  };
  panel.onkeydown = event => {
    const available = visibleActions();
    const active = available.indexOf(document.activeElement as HTMLButtonElement);
    if (active < 0) return;
    let next = -1;
    if (event.key === 'ArrowUp') next = (active + available.length - 1) % available.length;
    if (event.key === 'ArrowDown') next = (active + 1) % available.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = available.length - 1;
    if (next >= 0) { event.preventDefault(); focusItem(available[next]); }
  };
  // Close before the existing calibration/search/recording callback opens its own UI.
  panel.addEventListener('click',event=>{
    if (event.target instanceof Element && actions.includes(event.target.closest('button')!)) close(true);
  },true);
  panel.append(...actions);
  element.append(button,panel);
  return {element,dispose:()=>close()};
}
