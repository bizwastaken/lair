import {squareCenter,type Point,type Scene} from './scene.ts';

export type Reach='brush'|'squares'|'box'|'circle'|'outline'|'room';
export const reaches:[Reach,string,string][]=[
  ['brush','Brush',''],
  ['squares','Squares','Drag over whole grid squares.'],
  ['box','Box','Drag across the area.'],
  ['circle','Circle','Drag out from the middle.'],
  ['outline','Outline','Draw round the area, or click its corners and press Enter.'],
  ['room','Room','Click inside a room for everything in view from there. Walls and shut doors stop it.'],
];

const n=(v:number)=>v.toFixed(1);
export function circlePath(c:Point,radius:number){
  const r=n(radius);
  return `M${n(c.x-radius)} ${n(c.y)}a${r} ${r} 0 1 0 ${n(radius*2)} 0a${r} ${r} 0 1 0 ${n(-radius*2)} 0Z`;
}
export const shapePath=(points:Point[])=>'M'+points.map(p=>n(p.x)+' '+n(p.y)).join('L')+'Z';

/** Paths of the grid squares crossed from a to b, each once. A fast drag skips none. */
export function squaresAlong(a:Point,b:Point,scene:Scene,height:number){
  const size=1200/scene.grid,count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/(size/4)));
  const found=new Set<string>();
  for(let i=0;i<=count;i++){
    const p={x:a.x+(b.x-a.x)*i/count,y:a.y+(b.y-a.y)*i/count};
    if(p.x<0||p.x>1200||p.y<0||p.y>height)continue;
    const c=squareCenter(p,scene,height),h=size/2;
    found.add(shapePath([{x:c.x-h,y:c.y-h},{x:c.x+h,y:c.y-h},{x:c.x+h,y:c.y+h},{x:c.x-h,y:c.y+h}]));
  }
  return [...found];
}
