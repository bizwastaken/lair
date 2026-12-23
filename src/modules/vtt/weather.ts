// Weather that moves over a battlemap. It is there for mood, so it stays slow, sparse and faint enough to play through. Every flake's place follows from the clock, so nothing piles up over a long evening.
import type {Weather} from './light.ts';
export type Sky=Exclude<Weather,'none'>;
type Flake={x:number;y:number;/** Nearer ones are bigger and faster. */ z:number;r:number;s:number};
export type Travel={x:number;y:number};

/** Pixels a second at usual size: down, sideways at full wind, and how much wind there always is. */
const pace:Record<Sky,{fall:number;blow:number;least:number;count:number}>={
  rain:{fall:620,blow:380,least:0,count:420},
  storm:{fall:620,blow:380,least:.5,count:950},
  snow:{fall:42,blow:230,least:0,count:760},
  blizzard:{fall:46,blow:430,least:.65,count:1700},
  leaves:{fall:16,blow:190,least:.12,count:44},
  wind:{fall:14,blow:560,least:.6,count:190},
  mist:{fall:0,blow:50,least:.15,count:16},
  embers:{fall:-34,blow:130,least:0,count:70},
};
const turn=Math.PI*2;
/** A breath of colour over the ground, so pale flakes show on pale maps. */
const veil:Partial<Record<Sky,string>>={rain:'rgba(38,54,74,.15)',storm:'rgba(16,25,44,.48)',blizzard:'rgba(208,221,236,.3)',snow:'rgba(62,82,112,.14)',wind:'rgba(112,88,48,.07)'};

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
export const gust=(t:number,kind:Sky)=>1+(kind==='wind'||kind==='blizzard'||kind==='storm'?.25:.15)*(Math.sin(t*.3)*.6+Math.sin(t*.8+1)*.4);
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
    const p=place(f,w,h,k,to,60*k,Math.sin(t*(.35+f.r*.3)+f.s*turn)*30*k),l=(3.4+f.r*2.4)*f.z*k;
    const angle=f.s*turn+Math.sin(t*.4+f.r*9)*.7+t*(f.r-.5)*(.5+Math.abs(force)*1.4),tilt=Math.cos(t*(.5+f.s*.5+Math.abs(force)*.7)+f.r*turn);
    const draw=()=>{ctx.rotate(angle);ctx.scale(1,.18+Math.abs(tilt)*.82);leaf(ctx,l,f.s>.45)};
    // Its shadow on the ground tells how high it is.
    ctx.save();ctx.translate(p.x+5*f.z*k,p.y+7*f.z*k);draw();ctx.fillStyle='rgba(20,14,8,.2)';ctx.fill();ctx.restore();
    ctx.save();ctx.translate(p.x,p.y);draw();ctx.fillStyle=leafInks[Math.floor(f.s*97)%leafInks.length];ctx.fill();
    if(tilt<0){ctx.fillStyle='rgba(30,16,6,.22)';ctx.fill()}
    ctx.beginPath();ctx.moveTo(-l*1.3,0);ctx.lineTo(l*.75,0);ctx.lineWidth=Math.max(.5,k*.6);ctx.strokeStyle='rgba(50,26,10,.55)';ctx.stroke();
    ctx.restore();
  }
}

/** The map is seen from above, so rain and snow come down onto it. Each flake heads for one spot, lands, and then takes another.
    Far from the middle it slants in, the way things fall when looked down on. */
export function landing(f:Flake,w:number,h:number,t:number,rate:number){
  const life=t*rate+f.s*7,turnNo=Math.floor(life),hop=(n:number)=>{const v=Math.sin(turnNo*n+f.s*431+f.r*97)*9871;return v-Math.floor(v)};
  return {x:hop(12.99)*w,y:hop(78.23)*h,/** 0 when it sets out, 1 when it is gone. */ age:life-turnNo};
}
/** Lightning: one soft glow now and then, never a flicker. 0 to 1. */
export function lightning(t:number){
  const every=19,n=Math.floor(t/every),v=Math.sin(n*37.7)*9871,since=t-n*every-(3+(v-Math.floor(v))*11);
  return since<0||since>2.2?0:since<.25?since/.25:Math.pow(1-(since-.25)/1.95,2);
}
function rain(ctx:CanvasRenderingContext2D,flakes:Flake[],w:number,h:number,k:number,t:number,lean:number,heavy:boolean){
  const falls=.3;
  ctx.strokeStyle='#e0ebf4';
  for(const f of flakes){
    const p=landing(f,w,h,t,.75+f.r*.4),out=(up:number)=>({x:p.x+((p.x-w/2)*.2-lean*130*k)*up,y:p.y+((p.y-h/2)*.2-9*k)*up});
    ctx.beginPath();
    if(p.age<falls){
      const up=1-p.age/falls,a=out(up),b=out(up+.16+f.r*.1);
      ctx.globalAlpha=(heavy?.42:.3)+.36*(1-up);ctx.lineWidth=(.6+up*.8)*f.z*k*.8;
      ctx.moveTo(b.x,b.y);ctx.lineTo(a.x,a.y);ctx.stroke();
    }else{
      const age=(p.age-falls)/(1-falls);
      if(age>.7)continue;
      const r=(1+age*(heavy?9:7))*f.z*k;
      ctx.globalAlpha=(1-age/.7)*(heavy?.6:.5);ctx.lineWidth=.8*k;
      ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,turn);
      // Droplets thrown up where it hits
      if(age<.25)for(let i=0;i<3;i++){const a=f.s*turn+i*2.1,d=(2+age*18)*f.z*k;ctx.moveTo(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d);ctx.lineTo(p.x+Math.cos(a)*(d+1.3*k),p.y+Math.sin(a)*(d+1.3*k))}
      ctx.stroke();
    }
  }
  ctx.globalAlpha=1;
}

/** Paint one moment. `amount` from 0 to 1 is how heavy it is; `puff` is a soft round cloud. */
export function paint(ctx:CanvasRenderingContext2D,kind:Sky,all:Flake[],w:number,h:number,t:number,to:Travel,wind:number,amount:number,puff?:CanvasImageSource){
  const k=viewScale(w,h),force=push(kind,wind);
  // A wide screen needs more of everything than a square one.
  const share=Math.min(1,amount*Math.max(.35,w*h/(k*k*1e6)));
  const flakes=all.slice(0,Math.ceil(all.length*share));
  ctx.clearRect(0,0,w,h);ctx.lineCap='round';ctx.globalAlpha=1;
  if(veil[kind]){ctx.globalAlpha=Math.min(1,.4+amount*.6);ctx.fillStyle=veil[kind]!;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1}
  if(kind==='rain')rain(ctx,flakes,w,h,k,t,force,false);
  else if(kind==='storm'){
    rain(ctx,flakes,w,h,k,t,force*gust(t,kind),true);
    const glow=lightning(t);
    if(glow){ctx.globalAlpha=glow*(.08+amount*.1);ctx.fillStyle='#dbe6ff';ctx.fillRect(0,0,w,h)}
  }else if(kind==='snow'){
    ctx.fillStyle='#fff';
    for(const f of flakes){
      const p=landing(f,w,h,t,.1+f.r*.05),up=Math.max(0,1-p.age/.8);
      const x=p.x+((p.x-w/2)*.09-force*170*k)*up+Math.sin(t*(.3+f.r*.4)+f.s*turn)*16*k*up,y=p.y+((p.y-h/2)*.09-14*k)*up;
      const r=(.55+f.r*.8)*f.z*k*(1+up*.7);
      // It fades in high up, lies a moment and melts away.
      ctx.globalAlpha=Math.min(1,p.age*8)*Math.min(1,(1-p.age)*6)*.84;
      ctx.beginPath();ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,turn);ctx.fill();
    }
  }else if(kind==='blizzard'){
    const way=Math.sign(force);
    if(puff)for(const f of flakes.slice(0,Math.ceil(flakes.length*.016))){
      const r=(190+f.s*220)*k,p=place(f,w,h,k,{x:to.x*.5,y:0},r*1.6);
      ctx.globalAlpha=.34+f.r*.26;ctx.drawImage(puff,p.x-r*1.6,p.y-r*.55,r*3.2,r*1.1);
    }
    ctx.globalAlpha=1;
    for(const [i,alpha] of [.5,.64,.78].entries()){
      ctx.beginPath();
      for(const f of flakes)if(Math.min(2,Math.floor((f.z-.6)/.3))===i){
        const p=place(f,w,h,k,to,30*k,Math.sin(t*1.1+f.s*turn)*7*k),l=(2+f.r*6)*f.z*k;
        ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-way*l,p.y-l*.12);
      }
      ctx.lineWidth=(.9+i*.45)*k;ctx.strokeStyle=`rgba(255,255,255,${alpha})`;ctx.stroke();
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
      const p=place(f,w,h,k,to,40*k,Math.sin(t*1.2+f.s*turn)*6*k),l=(5+f.r*15)*f.z*k*gust(t,kind);
      ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-way*l,p.y-l*.05);
    }
    ctx.lineWidth=k;ctx.strokeStyle='rgba(250,238,208,.46)';ctx.stroke();
    // Long gusts that curl as they pass
    for(const f of flakes.slice(0,long)){
      const l=(130+f.r*170)*k,p=place(f,w,h,k,{x:to.x*.95,y:0},l,0),bend=(6+f.s*12)*k;
      const fade=ctx.createLinearGradient(p.x,0,p.x-way*l,0);
      fade.addColorStop(0,'rgba(255,252,240,0)');fade.addColorStop(.25,`rgba(255,252,240,${.34+f.r*.28})`);fade.addColorStop(1,'rgba(255,252,240,0)');
      ctx.beginPath();
      for(let i=0;i<=16;i++){const d=i/16;ctx.lineTo(p.x-way*l*d,p.y+Math.sin(d*5+t*.7+f.s*turn)*bend)}
      ctx.lineWidth=(.6+f.z*.6)*k;ctx.strokeStyle=fade;ctx.stroke();
    }
    leaves(ctx,flakes.slice(long,loose),w,h,k,t,to,force);
  }else if(kind==='embers'){
    for(const f of flakes){
      const p=place(f,w,h,k,to,30*k,Math.sin(t*(.9+f.r)+f.s*turn)*24*k),r=(.6+f.r)*f.z*k,glow=.6+.3*Math.sin(t*(.8+f.s)+f.r*turn);
      ctx.fillStyle=f.r>.5?'#ffb347':'#ff7a33';
      ctx.globalAlpha=glow*.22;ctx.beginPath();ctx.arc(p.x,p.y,r*3.2,0,turn);ctx.fill();
      ctx.globalAlpha=.2+glow*.6;ctx.beginPath();ctx.arc(p.x,p.y,r,0,turn);ctx.fill();
    }
  }else if(puff)for(const f of flakes){
    const r=(165+f.r*150)*k,p=place(f,w,h,k,to,r,0);
    ctx.globalAlpha=.3+.08*Math.sin(t*.2+f.s*turn);
    ctx.drawImage(puff,p.x-r,p.y-r*.7+Math.sin(t*.16+f.r*turn)*26*k,r*2,r*1.4);
  }
  ctx.globalAlpha=1;
}
