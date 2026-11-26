// A low-resolution evolving pigment mask; interpolation softens its wet edge.
export function createInkReveal(width:number,height:number,variant:string){
 const w=240,h=Math.max(80,Math.round(240*height/width));
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d')!;const frame=ctx.createImageData(w,h);
 const hash=(x:number,y:number)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
 const noise=(x:number,y:number)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);const mix=(a:number,b:number,t:number)=>a+(b-a)*t;return mix(mix(hash(ix,iy),hash(ix+1,iy),u),mix(hash(ix,iy+1),hash(ix+1,iy+1),u),v);};
 const field=new Float32Array(w*h),grain=new Float32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const nx=x/w,ny=y/h;
  const broad=noise(nx*5,ny*5),mid=noise(nx*18+3,ny*14+8),fine=noise(nx*55,ny*32);
  grain[y*w+x]=mid;
  if(variant==='ink'){
   // One advancing wash, with long branching tendrils and soft irregular edges.
   const fingers=Math.pow(noise(nx*19,ny*2+4),3)*.23;
   field[y*w+x]=ny+(broad-.5)*.22+(mid-.5)*.10+(fine-.5)*.035-fingers;
  }else{
   // A single central drop grows outwards rather than spawning many circles.
   const dx=(nx-.5)*width/height,dy=ny-.5;
   const a=Math.atan2(dy,dx),r=Math.hypot(dx,dy);
   const branches=.15*Math.pow(Math.max(0,noise(Math.cos(a)*4+8,Math.sin(a)*4+8)),3);
   field[y*w+x]=r+(broad-.5)*.12+(mid-.5)*.065+(fine-.5)*.025-branches;
  }
 }
 return (target:CanvasRenderingContext2D,progress:number)=>{
  const threshold=variant==='ink'?-0.30+progress*1.65:progress*Math.hypot(width/height,1)*.8;
  for(let i=0;i<field.length;i++){
   const d=threshold-field[i];const k=Math.max(0,Math.min(1,(d+.055)/.11));
   const edge=4*k*(1-k),offset=i*4;
   frame.data[offset]=variant==='ink'?32:91;frame.data[offset+1]=variant==='ink'?117:103;frame.data[offset+2]=variant==='ink'?171:110;
   frame.data[offset+3]=Math.round(edge*(.25+grain[i]*.18)*255);
   // White paper stays opaque ahead of the wet edge; the washed area reveals the app.
   if(k<.5){const white=1-k*2;frame.data[offset]=Math.round(frame.data[offset]*(1-white)+247*white);frame.data[offset+1]=Math.round(frame.data[offset+1]*(1-white)+248*white);frame.data[offset+2]=Math.round(frame.data[offset+2]*(1-white)+246*white);frame.data[offset+3]=Math.round(255*(white+edge*(.25+grain[i]*.18)));}
  }
  ctx.putImageData(frame,0,0);target.globalCompositeOperation='source-over';target.clearRect(0,0,width,height);target.imageSmoothingEnabled=true;target.drawImage(canvas,0,0,width,height);
 };
}
