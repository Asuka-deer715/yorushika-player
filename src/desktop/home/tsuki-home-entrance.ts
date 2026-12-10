import {applyTsukiHandwriting} from './tsuki-handwriting.js';
const easing = 'cubic-bezier(.22,1,.36,1)';
let played = false;
/** 首次月夜入场总长 1.2 秒；仅人物整体 translateX，不改变脚底、肢体或图像。 */
export function mountTsukiHomeEntrance(root: HTMLElement): void {
  const title = root.querySelector<HTMLElement>('.tsuki-home-vtitle')!;
  const line = root.querySelector<HTMLElement>('.tsuki-horizon-line')!;
  const girl = root.querySelector<HTMLElement>('.tsuki-home-poster')!;
  const quote = root.querySelector<HTMLElement>('.tsuki-home-quote')!;
  const chars = [...title.querySelectorAll<HTMLElement>('.tsuki-home-vchar')];
  for (const char of chars) applyTsukiHandwriting(char);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (played || motion.matches) return;
  // 等待启动遮罩期间也必须保持入场前状态，不能先显示终态再倒回动画。
  root.classList.add('is-tsuki-entering');
  const animations: Animation[] = [];
  let observer: MutationObserver | undefined;
  const start = () => {
    observer?.disconnect(); if (!root.isConnected) return;
    if (motion.matches) {root.classList.remove('is-tsuki-entering'); played = true; return;}
    const finalTransform = girl.style.transform || 'translateX(0px)';
    // 原剪影面朝左，从轨道右端入场，避免脸朝左却向右倒退。
    const startX = Math.max(0, line.getBoundingClientRect().width - girl.getBoundingClientRect().width);
    const animate = (element: HTMLElement, frames: Keyframe[], delay: number, duration: number) =>
      animations.push(element.animate(frames, {delay, duration, easing, fill:'backwards'}));
    // 底层样式始终为可见终态，取消/减少动态效果不会留下空白。
    animate(title, [{opacity:0}, {opacity:getComputedStyle(title).opacity}], 0, 500);
    // 右列先显、左列承接：只揭开字形，不位移题字或改变原有笔迹。
    chars.forEach((char, index) => animate(char,
      [{opacity:0, clipPath:'inset(0 0 100% 0)'}, {opacity:1, clipPath:'inset(0)'}],
      chars.length > 1 ? index * 240 / (chars.length - 1) : 0, 260));
    animations.push(title.animate([{clipPath:'inset(0 100% 0 0)'}, {clipPath:'inset(0)'}], {duration:500, easing, pseudoElement:'::before'}));
    animate(line, [{transform:'scaleX(0)'}, {transform:'scaleX(1)'}], 200, 500);
    animate(girl, [{opacity:0, transform:`translateX(${startX}px)`}, {opacity:1, transform:finalTransform}], 400, 700);
    animate(quote, [{opacity:0}, {opacity:1}], 700, 500);
    // 先把所有带 backwards 的动画装好，再在同一帧解除等待隐藏。
    root.classList.remove('is-tsuki-entering');
    const stop = () => {animations.forEach(a => a.cancel()); motion.removeEventListener('change', stop);};
    motion.addEventListener('change', stop, {once:true});
    void Promise.all(animations.map(a => a.finished.catch(() => {}))).then(() => {
      // 初始化 load() 可能重建首页；旧树的动画不能令新树永久跳过入场。
      if (root.isConnected) played = true;
      motion.removeEventListener('change', stop);
    });
  };
  if (document.body.classList.contains('boot-pending') || document.querySelector('.intro')) {
    observer = new MutationObserver(() => {
      if (!root.isConnected) {observer?.disconnect(); return;}
      if (!document.body.classList.contains('boot-pending') && !document.querySelector('.intro')) start();
    });
    observer.observe(document.body, {attributes:true, attributeFilter:['class'], childList:true});
  } else start();
}
