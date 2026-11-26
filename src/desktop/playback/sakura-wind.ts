export interface SakuraParticle {x:number;y:number;vx:number;vy:number;phase:number;drag:number;turn:number}
export interface SakuraWind {horizontal:number;strength:number;gust:number;time:number}
export function createSakuraParticle(initial=true):SakuraParticle{return {x:.04+Math.random()*.83,y:initial?1.15-Math.random()*2.3:1.18,vx:(Math.random()-.5)*.08,vy:-.12-Math.random()*.09,phase:Math.random()*Math.PI*2,drag:.8+Math.random()*.4,turn:(Math.random()-.5)*.7};}
export function stepSakuraParticle(p:SakuraParticle,wind:SakuraWind,dt:number):void{
 if(dt<=0)return;
 const breeze=wind.horizontal*(.045+wind.strength*.10+wind.gust*.06);
 const eddy=Math.sin(wind.time*.7+p.phase)*(.008+wind.gust*.011);
 const edge=p.x<.02?(.02-p.x)*.3:p.x>.94?(.94-p.x)*.3:0;
 p.vx+=(breeze+eddy+edge-p.vx)*Math.min(1,dt*(.65/p.drag));
 const lift=(wind.strength*.05+wind.gust*.55)*p.drag;
 p.vy+=(-.30+lift-p.vy*.42)*dt;
 p.vy=Math.max(-.36,Math.min(.05,p.vy));
 p.x+=p.vx*dt;p.y+=p.vy*dt;p.turn+=p.vx*dt*.65;
 if(p.y < -1.22 || p.y > 1.30 || p.x < -.14 || p.x > 1.14){const next=createSakuraParticle(false);Object.assign(p,next);}
}
