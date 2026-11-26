/** Place each image after the shortest row, without forcing unrelated rows into columns. */
export function mountFanartCanvasLayout(grid:HTMLElement){
 let frame=0;
 const layout=()=>{
  frame=0;const cards=[...grid.querySelectorAll<HTMLElement>(':scope > .gallery-card')];
  if(!grid.classList.contains('fanart-horizontal')){grid.style.removeProperty('height');for(const card of cards){card.style.removeProperty('left');card.style.removeProperty('top');card.style.removeProperty('width');}return;}
  const rows=Math.min(3,cards.length);if(!rows){grid.style.removeProperty('height');return;}
  const showNames=localStorage.getItem('fanart-show-names')==='true';const rowHeight=200+(showNames?36:0),gap=16;const ends=Array<number>(rows).fill(0);const maxWidth=Math.max(90,grid.clientWidth||720);
  for(const card of cards){const row=ends.indexOf(Math.min(...ends));const basis=Number.parseFloat(card.style.getPropertyValue('--fanart-basis'))||200;const width=Math.min(maxWidth,Math.max(90,basis));card.style.left=ends[row]+'px';card.style.top=row*(rowHeight+gap)+'px';card.style.width=width+'px';ends[row]+=width+gap;}
  grid.style.height=(rows*rowHeight+(rows-1)*gap+14)+'px';
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(layout);};grid.addEventListener('fanart-layout',schedule);const observer=new ResizeObserver(schedule);observer.observe(grid);schedule();
 return ()=>{cancelAnimationFrame(frame);observer.disconnect();grid.removeEventListener('fanart-layout',schedule);};
}
