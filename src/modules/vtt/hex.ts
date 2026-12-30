import type {Point,Scene} from './scene.ts';

// Point-up hexes, matching the SVG tile used by Cartography.
const rise=Math.sqrt(3)/2;
const root=Math.sqrt(3);
export function hexCenter(p:Point,scene:Scene,height:number,cells=0):Point{
  const size=1200/scene.grid,margin=cells*size/2;
  const x0=(.5+scene.dx/100)*size,y0=(1/root+scene.dy/100)*size;
  const nearest=(n:number,origin:number,step:number,limit:number)=>{
    const lo=Math.ceil((margin-origin)/step-1e-9),hi=Math.floor((limit-margin-origin)/step+1e-9);
    if(cells&&lo>hi)return NaN;
    const index=Math.round((n-origin)/step);
    return origin+step*(cells?Math.min(hi,Math.max(lo,index)):index);
  };
  // Each row parity is a rectangular lattice. Compare its closest legal centre.
  let best=Infinity,point:Point|undefined;
  for(const parity of [0,1]){
    const x=nearest(p.x,x0-parity*size/2,size,1200);
    const y=nearest(p.y,y0+parity*rise*size,size*2*rise,height);
    const distance=(x-p.x)**2+(y-p.y)**2;
    if(distance<best){best=distance;point={x,y}}
  }
  return point??{x:Math.max(margin,Math.min(1200-margin,p.x)),y:height/2};
}

export function hexCorners(c:Point,size:number){
  const h=size/root,w=size/2;
  return [{x:c.x,y:c.y-h},{x:c.x+w,y:c.y-h/2},{x:c.x+w,y:c.y+h/2},
    {x:c.x,y:c.y+h},{x:c.x-w,y:c.y+h/2},{x:c.x-w,y:c.y-h/2}];
}
export function hexVertex(p:Point,scene:Scene,height:number){
  const corners=hexCorners(hexCenter(p,scene,height),1200/scene.grid);
  const d=(c:Point)=>Math.hypot(c.x-p.x,c.y-p.y);
  const c=corners.reduce((a,b)=>d(a)<=d(b)?a:b);
  return {x:Math.min(1200,Math.max(0,c.x)),y:Math.min(height,Math.max(0,c.y))};
}

// Round in cube coordinates, correcting the largest error to keep q+r+s=0.
export function hexDelta(a:Point,b:Point,size:number){
  const r=(b.y-a.y)/(rise*size),q=(b.x-a.x)/size-r/2,s=-q-r;
  let i=Math.round(q),j=Math.round(r);
  const k=Math.round(s),di=Math.abs(q-i),dj=Math.abs(r-j),dk=Math.abs(s-k);
  if(di>dj&&di>dk)i=-j-k;
  else if(dj>dk)j=-i-k;
  return {x:(i+j/2)*size,y:j*rise*size,count:Math.max(Math.abs(i),Math.abs(j),Math.abs(i+j))};
}
export function hexPath(a:Point,b:Point,size:number){
  const {x,y,count}=hexDelta(a,b,size);
  return Array.from({length:count},(_,i)=>{
    const t=(i+1)/count;
    const d=hexDelta({x:0,y:0},{x:x*t,y:y*t},size);
    return {x:a.x+d.x,y:a.y+d.y};
  });
}
export function hexCells(scene:Scene,height:number,xs:number[],ys:number[]){
  const size=1200/scene.grid,dy=size*rise;
  const left=Math.max(0,Math.min(...xs)-.01),right=Math.min(1200,Math.max(...xs)+.01);
  const top=Math.max(0,Math.min(...ys)-.01),bottom=Math.min(height,Math.max(...ys)+.01);
  const y0=(1/root+scene.dy/100)*size,points:Point[]=[];
  for(let row=Math.ceil((top-y0)/dy);y0+row*dy<=bottom;row++){
    const x0=(.5+scene.dx/100-(row%2)/2)*size;
    for(let x=x0+Math.ceil((left-x0)/size)*size;x<=right;x+=size)points.push({x,y:y0+row*dy});
  }
  return points;
}
