// Weather that moves over a battlemap. It is there for mood, so it stays slow, sparse and faint enough to play through. Every flake's place follows from the clock, so nothing piles up over a long evening.
import type {Weather} from './light.ts';
export type Sky=Exclude<Weather,'none'>;
type Flake={x:number;y:number;/** Nearer ones are bigger and faster. */ z:number;r:number;s:number};
export type Travel={x:number;y:number};

/** Pixels a second at usual size: down, sideways at full wind, and how much wind there always is. */
const pace:Record<Sky,{fall:number;blow:number;least:number;count:number}>={
  rain:{fall:620,blow:380,least:0,count:380},
  snow:{fall:42,blow:230,least:0,count:380},
  leaves:{fall:34,blow:190,least:.12,count:44},
  wind:{fall:14,blow:560,least:.6,count:190},
  mist:{fall:0,blow:50,least:.15,count:10},
  embers:{fall:-34,blow:130,least:0,count:70},
};
const turn=Math.PI*2;
/** A breath of colour over the ground, so pale flakes show on pale maps. */
const veil:Partial<Record<Sky,string>>={rain:'rgba(38,54,74,.15)',snow:'rgba(62,82,112,.14)',wind:'rgba(112,88,48,.07)'};

/** The same scatter every time, so a reload does not reshuffle the sky. */
export function scatter(kind:Sky):Flake[]{
  let seed=7;
  const next=()=>(seed=(seed*16807)%2147483647)/2147483647;
  return Array.from({length:pace[kind].count},()=>({x:next(),y:next(),z:.6+next()*.9,r:next(),s:next()}));
}
/** -1 to 1, with the wind some weather always brings. */
export function push(kind:Sky,wind:number){
  const w=Math.max(-1,Math.min(1,wind/100)),least=pace[kind].least;
  return Math.abs(w)<least?(w<0?-least:least):w;
}
/** Wind comes and goes: harder gusts for harsher weather. */
export const gust=(t:number,kind:Sky)=>1+(kind==='wind'?.25:.15)*(Math.sin(t*.3)*.6+Math.sin(t*.8+1)*.4);
/** How far everything has blown after dt more seconds. */
export function blow(kind:Sky,wind:number,t:number,dt:number,from:Travel):Travel{
  return {x:from.x+push(kind,wind)*pace[kind].blow*gust(t,kind)*dt,y:from.y+pace[kind].fall*dt};
}
/** Sizes are drawn for a view about 850 pixels high, and grow with a bigger screen. */
export const viewScale=(w:number,h:number)=>Math.max(.55,Math.min(3,Math.min(w,h)/850));

const around=(n:number,size:number,edge:number)=>{const all=size+edge*2;return ((n%all)+all)%all-edge};
/** Where a flake is now. It leaves on one side and returns on the other, out of sight. */
export function place(f:Flake,w:number,h:number,k:number,to:Travel,edge:number,sway=0){
  return {x:around(f.x*(w+edge*2)+to.x*f.z*k+sway,w,edge),y:around(f.y*(h+edge*2)+to.y*f.z*k,h,edge)};
}

const leafInks=['#b4521e','#cf8b2b','#8d381c','#c7a138','#7b4a24','#a8431f'];
function leaf(ctx:CanvasRenderingContext2D,l:number,wide:boolean){
  ctx.beginPath();ctx.moveTo(-l,0);
  if(wide){ // A lobed leaf
    ctx.quadraticCurveTo(-l*.7,-l*.75,-l*.3,-l*.4);ctx.quadraticCurveTo(-l*.05,-l*1.05,l*.2,-l*.42);ctx.quadraticCurveTo(l*.6,-l*.6,l,0);
    ctx.quadraticCurveTo(l*.6,l*.6,l*.2,l*.42);ctx.quadraticCurveTo(-l*.05,l*1.05,-l*.3,l*.4);ctx.quadraticCurveTo(-l*.7,l*.75,-l,0);
  }else{ctx.quadraticCurveTo(-l*.1,-l*.85,l,0);ctx.quadraticCurveTo(-l*.1,l*.85,-l,0)}
}
function leaves(ctx:CanvasRenderingContext2D,flakes:Flake[],w:number,h:number,k:number,t:number,to:Travel,force:number){
  for(const f of flakes){
    const p=place(f,w,h,k,to,60*k,Math.sin(t*(.35+f.r*.3)+f.s*turn)*30*k),l=(7+f.r*5)*f.z*k;
    const angle=f.s*turn+Math.sin(t*.4+f.r*9)*.7+t*(f.r-.5)*(.5+Math.abs(force)*1.4),tilt=Math.cos(t*(.5+f.s*.5+Math.abs(force)*.7)+f.r*turn);
    const draw=()=>{ctx.rotate(angle);ctx.scale(1,.18+Math.abs(tilt)*.82);leaf(ctx,l,f.s>.45)};
    // Its shadow on the ground tells how high it is.
    ctx.save();ctx.translate(p.x+9*f.z*k,p.y+13*f.z*k);draw();ctx.fillStyle='rgba(20,14,8,.2)';ctx.fill();ctx.restore();
    ctx.save();ctx.translate(p.x,p.y);draw();ctx.fillStyle=leafInks[Math.floor(f.s*97)%leafInks.length];ctx.fill();
    if(tilt<0){ctx.fillStyle='rgba(30,16,6,.22)';ctx.fill()}
    ctx.beginPath();ctx.moveTo(-l*1.3,0);ctx.lineTo(l*.75,0);ctx.lineWidth=Math.max(.7,k*.9);ctx.strokeStyle='rgba(50,26,10,.55)';ctx.stroke();
    ctx.restore();
  }
}

/** Paint one moment. `amount` from 0 to 1 is how heavy it is; `puff` is a soft round cloud. */
export function paint(ctx:CanvasRenderingContext2D,kind:Sky,all:Flake[],w:number,h:number,t:number,to:Travel,wind:number,amount:number,puff?:CanvasImageSource){
  const k=viewScale(w,h),force=push(kind,wind);
  // A wide screen needs more of everything than a square one.
  const share=Math.min(1,amount*Math.max(.35,w*h/(k*k*1e6)));
  const flakes=all.slice(0,Math.ceil(all.length*share));
  ctx.clearRect(0,0,w,h);ctx.lineCap='round';ctx.globalAlpha=1;
  if(veil[kind]){ctx.globalAlpha=Math.min(1,.4+amount*.6);ctx.fillStyle=veil[kind]!;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1}
  if(kind==='rain'){
    const dx=force*pace.rain.blow*gust(t,kind),dy=pace.rain.fall,long=Math.hypot(dx,dy);
    for(const [i,z] of [.75,1.05,1.35].entries()){
      ctx.beginPath();
      for(const f of flakes)if(Math.min(2,Math.floor((f.z-.6)/.3))===i){
        const p=place(f,w,h,k,to,50*k),l=(15+f.r*17)*z*k;
        ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-dx/long*l,p.y-dy/long*l);
      }
      ctx.lineWidth=(.8+i*.45)*k;ctx.strokeStyle=`rgba(224,235,244,${.36+i*.12})`;ctx.stroke();
    }
    // Rings where drops land. Each one moves on when it has faded.
    ctx.lineWidth=k;
    for(const f of flakes.slice(0,flakes.length/6)){
      const life=t*(.7+f.r*.5)+f.s*7,turnNo=Math.floor(life),age=life-turnNo,hop=(n:number)=>{const v=Math.sin(turnNo*n+f.s*431)*9871;return v-Math.floor(v)};
      ctx.globalAlpha=(1-age)*.32;ctx.strokeStyle='#e4edf3';
      ctx.beginPath();ctx.ellipse(hop(12.99)*w,hop(78.23)*h,(1+age*8)*k,(.6+age*5)*k,0,0,turn);ctx.stroke();
    }
  }else if(kind==='snow'){
    for(const [i,alpha] of [.62,.74,.86].entries()){
      ctx.beginPath();
      for(const f of flakes)if(Math.min(2,Math.floor((f.z-.6)/.3))===i){
        const p=place(f,w,h,k,to,30*k,Math.sin(t*(.3+f.r*.4)+f.s*turn)*(20-Math.abs(force)*12)*k),r=(.8+f.r*1.4)*f.z*k;
        ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,turn);
      }
      ctx.fillStyle=`rgba(255,255,255,${alpha})`;ctx.fill();
    }
  }else if(kind==='leaves')leaves(ctx,flakes,w,h,k,t,to,force);
  else if(kind==='wind'){
    const way=Math.sign(force),long=Math.ceil(flakes.length*.07),loose=long+Math.ceil(flakes.length*.04);
    // Clouds of dust, with grit flying in them
    if(puff)for(const f of flakes.slice(0,Math.ceil(long/2))){
      const r=(170+f.s*230)*k,p=place(f,w,h,k,{x:to.x*.5,y:0},r*1.6);
      ctx.globalAlpha=.14+f.r*.16;ctx.drawImage(puff,p.x-r*1.6,p.y-r*.55,r*3.2,r*1.1);
    }
    ctx.globalAlpha=1;
    ctx.beginPath();
    for(const f of flakes.slice(loose)){
      const p=place(f,w,h,k,to,40*k,Math.sin(t*1.2+f.s*turn)*6*k),l=(8+f.r*30)*f.z*k*gust(t,kind);
      ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-way*l,p.y-l*.05);
    }
    ctx.lineWidth=1.5*k;ctx.strokeStyle='rgba(250,238,208,.46)';ctx.stroke();
    // Long gusts that curl as they pass
    for(const f of flakes.slice(0,long)){
      const l=(220+f.r*300)*k,p=place(f,w,h,k,{x:to.x*.95,y:0},l,0),bend=(9+f.s*20)*k;
      const fade=ctx.createLinearGradient(p.x,0,p.x-way*l,0);
      fade.addColorStop(0,'rgba(255,252,240,0)');fade.addColorStop(.25,`rgba(255,252,240,${.34+f.r*.28})`);fade.addColorStop(1,'rgba(255,252,240,0)');
      ctx.beginPath();
      for(let i=0;i<=16;i++){const d=i/16;ctx.lineTo(p.x-way*l*d,p.y+Math.sin(d*5+t*.7+f.s*turn)*bend)}
      ctx.lineWidth=(1+f.z)*k;ctx.strokeStyle=fade;ctx.stroke();
    }
    leaves(ctx,flakes.slice(long,loose),w,h,k,t,to,force);
  }else if(kind==='embers'){
    for(const f of flakes){
      const p=place(f,w,h,k,to,30*k,Math.sin(t*(.9+f.r)+f.s*turn)*24*k),r=(1+f.r*1.7)*f.z*k,glow=.6+.3*Math.sin(t*(.8+f.s)+f.r*turn);
      ctx.fillStyle=f.r>.5?'#ffb347':'#ff7a33';
      ctx.globalAlpha=glow*.22;ctx.beginPath();ctx.arc(p.x,p.y,r*3.2,0,turn);ctx.fill();
      ctx.globalAlpha=.2+glow*.6;ctx.beginPath();ctx.arc(p.x,p.y,r,0,turn);ctx.fill();
    }
  }else if(puff)for(const f of flakes){
    const r=(250+f.r*230)*k,p=place(f,w,h,k,to,r,0);
    ctx.globalAlpha=.3+.08*Math.sin(t*.2+f.s*turn);
    ctx.drawImage(puff,p.x-r,p.y-r*.7+Math.sin(t*.16+f.r*turn)*26*k,r*2,r*1.4);
  }
  ctx.globalAlpha=1;
}
