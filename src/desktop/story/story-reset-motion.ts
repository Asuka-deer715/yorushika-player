/** Dismiss the actual cards once; reduced-motion users get an immediate reset. */
export async function scatterStoryCards(host:HTMLElement):Promise<void>{
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const nodes=[...host.querySelectorAll<HTMLElement>('.story-node-body,.story-keepsake-card')];
 const animations=nodes.map((node,i)=>node.animate([
  {opacity:1,transform:'translate(0,0) rotate(0deg)'},
  {opacity:.8,offset:.25,transform:`translate(${i%2?12:-12}px,-18px) rotate(${i%2?3:-3}deg)`},
  {opacity:0,transform:`translate(${i%2?360:-360}px,-${180+(i%4)*45}px) rotate(${i%2?24:-24}deg) scale(.8)`}
 ],{duration:650,delay:Math.min(i*45,270),easing:'cubic-bezier(.4,0,.8,.4)',fill:'forwards'}));
 await Promise.all(animations.map(a=>a.finished.catch(()=>{})));
}
