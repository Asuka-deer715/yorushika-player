import {t} from '../localization/i18n.js';

export function greetingAt(date = new Date()): string {
 const hour = date.getHours();
 if (hour < 5) return t('夜深了');
 if (hour < 11) return t('早上好');
 if (hour < 14) return t('中午好');
 if (hour < 18) return t('下午好');
 return t('晚上好');
}

export function updateHomeGreeting(): void {
 const greeting = document.querySelector<HTMLElement>('[data-home-greeting]');
 const text = greeting?.querySelector('span');
 if (text) text.textContent = greetingAt();
}

/** 自身承担折叠动画，不依赖旧首页 .feature 的选择器；高度和间距同步归零后再移除。 */
export async function collapseHomeGreeting(greeting:HTMLElement):Promise<void>{
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){greeting.remove();return;}
 const style=getComputedStyle(greeting),height=greeting.getBoundingClientRect().height;
 const start={height:`${height}px`,opacity:1,transform:'translateY(0)',marginTop:style.marginTop,marginBottom:style.marginBottom,
  paddingTop:style.paddingTop,paddingBottom:style.paddingBottom,borderTopWidth:style.borderTopWidth,borderBottomWidth:style.borderBottomWidth};
 // 固定当前实际尺寸，避免 class 切换先改变内在高度；flex 容器也不能把它挤回自动高度。
 Object.assign(greeting.style,{height:`${height}px`,minHeight:'0',overflow:'hidden',boxSizing:'border-box',flexShrink:'0'});
 greeting.classList.add('is-leaving');
 const animation=greeting.animate([start,{height:'0px',opacity:0,transform:'translateY(-6px)',marginTop:'0px',marginBottom:'0px',
  paddingTop:'0px',paddingBottom:'0px',borderTopWidth:'0px',borderBottomWidth:'0px'}],{duration:700,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});
 try{await animation.finished;}catch{/* 页面重绘取消动画时，旧问候语同样可以释放。 */}
 greeting.remove();
}

let greetingUntil = 0;
const mounted=new WeakSet<HTMLElement>();
export function mountHomeGreeting(): void {
 const greeting = document.querySelector<HTMLElement>('[data-home-greeting]');
 if (!greeting||mounted.has(greeting)) return;
 mounted.add(greeting);
 if (!greetingUntil) greetingUntil = Date.now() + 4000;
 const remaining = greetingUntil - Date.now();
 if (remaining <= 0) { greeting.remove(); return; }
 window.setTimeout(() => {
  if (greeting.isConnected) void collapseHomeGreeting(greeting);
 }, remaining);
}
