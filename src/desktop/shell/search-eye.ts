export function animateSearchEye():void {
 const lid=document.querySelector<SVGPathElement>('.search-eye-lid');
 const clip=document.querySelector<SVGPathElement>('.search-eye-clip');
 const search=document.querySelector<HTMLElement>('#title-search');
 if(!lid||!clip||!search)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const draw=(level:number)=>{
  if(level<=-1){lid.setAttribute('d','');clip.setAttribute('d','M 0 0 H 206.27 V 138.26 H 0 Z');return;}
  if(level>=1){lid.setAttribute('d','');clip.setAttribute('d','');return;}
  const centerX=103.14, centerY=69.13, radiusX=65.7, radiusY=69.13;
  const y=centerY+level*radiusY;
  const dx=radiusX*Math.sqrt(Math.max(0,1-level*level));
  const left=centerX-dx,right=centerX+dx;
  const curve=level<0?-Math.min(46,dx*.85,2*(y-(centerY-radiusY))):Math.min(18,dx*.29,2*(radiusY-(y-centerY)));
  const edge=`M ${left.toFixed(2)} ${y.toFixed(2)} Q ${centerX} ${(y+curve).toFixed(2)} ${right.toFixed(2)} ${y.toFixed(2)}`;
  lid.setAttribute('d',edge);
  clip.setAttribute('d',`${edge} L 180 145 L 25 145 Z`);
 };
 const smooth=(value:number)=>value*value*(3-2*value);
 let started=performance.now();
 const frame=(now:number)=>{
  if(reduced.matches||search.dataset.open==='true'||document.hidden){draw(-1);started=now;}
  else {
   const t=((now-started)%6000)/1000;
   const level=t<.22?-1+2*smooth(t/.22):t<.32?1:t<.72?1-2*smooth((t-.32)/.4):-1;
   draw(level);
  }
  requestAnimationFrame(frame);
 };
 requestAnimationFrame(frame);
}
