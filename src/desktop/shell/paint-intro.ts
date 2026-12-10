import {createInkShader} from './ink-shader.js';
import {createInkReveal} from './ink-reveal.js';
export async function playPaintIntro(style: string) {
  const overlay = document.createElement('div');
  overlay.className = 'intro paint-intro';
  overlay.tabIndex = -1;
  let canvas = document.createElement('canvas');
  // 墨韵/蜡笔开场同样使用轻盈的无框跳过提示，并把初始焦点放在遮罩层避免弹出焦点框
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'intro-skip';
  skip.setAttribute('aria-label', '跳过');
  const skipLabel = document.createElement('span');
  skipLabel.className = 'intro-skip-label';
  skipLabel.textContent = '跳过';
  const skipKey = document.createElement('span');
  skipKey.className = 'intro-skip-key';
  skipKey.setAttribute('aria-hidden', 'true');
  skipKey.textContent = 'ESC';
  skip.append(skipLabel, skipKey);
  overlay.append(canvas, skip);
  const prior = document.activeElement as HTMLElement | null;
  const surfaces = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement);
  const previous = surfaces.map(el => el.inert);
  surfaces.forEach(el => el.inert = true);
  document.body.append(overlay); overlay.focus({preventScroll: true});
  const width = canvas.width = Math.min(innerWidth, 1280);
  const height = canvas.height = Math.round(innerHeight * width / innerWidth);
  const shader = style === 'crayon' ? null : createInkShader(canvas,style);
  if(style !== 'crayon' && !shader){const replacement=document.createElement('canvas');replacement.width=width;replacement.height=height;canvas.replaceWith(replacement);canvas=replacement;}
  const context = shader ? null : canvas.getContext('2d')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = reduced ? 450 : Number(localStorage.getItem('desktop-paint-seconds') || 3) * 1000;
  let seed = 42;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const paper = document.createElement('canvas'); paper.width = width; paper.height = height;
  const pc = paper.getContext('2d')!;
  pc.fillStyle = '#e9eee9'; pc.fillRect(0,0,width,height);
  for(let i=0;i<width*height/45;i++){pc.fillStyle=`rgba(34,71,93,${random()*.09})`;pc.fillRect(random()*width,random()*height,1,1);}
  const strokes = Array.from({length: 9}, (_, row) => Array.from({length: 340}, () => ({y:(random()-.5)*height*.19, start:random()*.92, length:.025+random()*.18, weight:.3+random()*2.2, tilt:(random()-.5)*height*.025, row})));
  const drawInk = style === 'crayon' || shader ? null : createInkReveal(width,height,style);
  await new Promise<void>(resolve => {
    let frame=0,done=false;
    const close=()=>{if(done)return;done=true;cancelAnimationFrame(frame);document.removeEventListener('keydown',key);overlay.remove();surfaces.forEach((el,i)=>el.inert=previous[i]);prior?.focus();resolve();};
    const key=(event:KeyboardEvent)=>{if(event.key==='Escape')close();};
    document.addEventListener('keydown',key);overlay.onclick=close;
    const start=performance.now();
    const draw=(now:number)=>{
      const p=Math.min(1,(now-start)/duration);
      if(context){context.globalCompositeOperation='source-over';context.clearRect(0,0,width,height);context.drawImage(paper,0,0);}
      if(!reduced&&style==='crayon'&&context){
        for(let row=0;row<strokes.length;row++){
          const progress=Math.max(0,Math.min(1,(p-row*.07)*3.4));if(!progress)continue;
          for(const strand of strokes[row]){
            const start=strand.start;const end=Math.min(progress,start+strand.length);if(end<=start)continue;
            const x1=(row%2?1-start:start)*width,x2=(row%2?1-end:end)*width;
            const base=(row+.4)*height/8 + strand.y;
            context.globalCompositeOperation='destination-out';context.lineWidth=strand.weight;context.strokeStyle='rgba(0,0,0,.72)';context.lineCap='round';context.beginPath();
            context.moveTo(x1,base+start*height*.08);context.quadraticCurveTo((x1+x2)/2,base+strand.tilt,x2,base+end*height*.08);context.stroke();
          }
        }
      }else if(!reduced){
        if(shader)shader(p);else if(context)drawInk?.(context,p);
      }
      overlay.style.opacity=String(reduced?1-p:Math.min(1,(1-p)/.18));
      if(p===1)close();else frame=requestAnimationFrame(draw);
    };frame=requestAnimationFrame(draw);
  });
}
