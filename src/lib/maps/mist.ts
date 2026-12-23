// Unexplored land lies under mist. What has been cleared is a list of round dabs, in fractions of the map's width.
export type Dab={x:number;y:number;r:number;cover?:true};
export type Mist={on:boolean;dabs:Dab[]};

const n=(v:number)=>Math.round(v*1e4)/1e4;
/** Add a dab, dropping any it hides completely, so painting over the same land doesn't pile up. */
export function dab(dabs:Dab[],{x,y,r}:{x:number;y:number;r:number},aspect:number,cover=false):Dab[]{
  const far=(d:Dab)=>Math.hypot(d.x-x,(d.y-y)*aspect);
  const last=dabs.findLast(d=>far(d)<r+d.r);
  // Already covered by the newest dab here.
  if(last&&!!last.cover===cover&&far(last)+r<=last.r*1.12)return dabs;
  return [...dabs.filter(d=>far(d)+d.r>r),{x:n(x),y:n(y),r:n(r),...(cover&&{cover:true as const})}];
}
/** Whether the players have seen this spot. */
export function explored(mist:Mist|undefined,{x,y}:{x:number;y:number},aspect:number){
  if(!mist?.on)return true;
  const top=mist.dabs.findLast(d=>Math.hypot(d.x-x,(d.y-y)*aspect)<d.r*.9);
  return !!top&&!top.cover;
}

// Soft clouds from a few layers of smooth noise, made once.
let clouds:HTMLCanvasElement|undefined;
function cloudBank(){
  if(clouds)return clouds;
  const size=256,out=document.createElement('canvas');
  out.width=out.height=size;
  const pen=out.getContext('2d')!,image=pen.createImageData(size,size);
  let seed=7;
  const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const layers=[4,8,16,32].map(cells=>({cells,grid:Array.from({length:cells*cells},random)}));
  const ease=(t:number)=>t*t*(3-2*t);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let v=0,weight=.5;
    for(const {cells,grid} of layers){
      const fx=x/size*cells,fy=y/size*cells,x0=Math.floor(fx),y0=Math.floor(fy),tx=ease(fx-x0),ty=ease(fy-y0);
      const at=(a:number,b:number)=>grid[(b%cells)*cells+a%cells];
      v+=weight*((at(x0,y0)*(1-tx)+at(x0+1,y0)*tx)*(1-ty)+(at(x0,y0+1)*(1-tx)+at(x0+1,y0+1)*tx)*ty);
      weight/=2;
    }
    const i=(y*size+x)*4;
    image.data[i]=image.data[i+1]=image.data[i+2]=v>.47?255:0;
    image.data[i+3]=Math.min(255,Math.abs(v-.47)*560);
  }
  pen.putImageData(image,0,0);
  return clouds=out;
}

/** Paint the mist over a canvas of any size. `tone` is the map's own average colour, so the mist looks part of it. */
export function drawMist(pen:CanvasRenderingContext2D,w:number,h:number,dabs:Dab[],tone:string){
  pen.clearRect(0,0,w,h);
  pen.globalCompositeOperation='source-over';
  pen.fillStyle='#000';pen.fillRect(0,0,w,h);
  for(const d of dabs){
    const x=d.x*w,y=d.y*h,r=d.r*w;
    const edge=pen.createRadialGradient(x,y,r*.72,x,y,r);
    edge.addColorStop(0,'#000');edge.addColorStop(1,'#0000');
    pen.globalCompositeOperation=d.cover?'source-over':'destination-out';
    pen.fillStyle=edge;
    pen.beginPath();pen.arc(x,y,r,0,Math.PI*2);pen.fill();
  }
  pen.globalCompositeOperation='source-atop';
  pen.fillStyle=tone;pen.fillRect(0,0,w,h);
  pen.globalAlpha=.34;
  const sky=pen.createPattern(cloudBank(),'repeat')!;
  sky.setTransform(new DOMMatrix().scale(w*.55/256));
  pen.fillStyle=sky;pen.fillRect(0,0,w,h);
  pen.globalAlpha=1;
  pen.globalCompositeOperation='source-over';
}
/** The average colour of a picture. */
export function toneOf(picture:CanvasImageSource){
  const dot=document.createElement('canvas');
  dot.width=dot.height=8;
  const pen=dot.getContext('2d',{willReadFrequently:true})!;
  pen.drawImage(picture,0,0,8,8);
  try{
    const px=pen.getImageData(0,0,8,8).data,sum=[0,0,0];
    for(let i=0;i<px.length;i+=4)for(const c of [0,1,2])sum[c]+=px[i+c]/64;
    return `rgb(${sum.map(Math.round).join(' ')})`;
  }catch{return '#8d8a7c'}
}
