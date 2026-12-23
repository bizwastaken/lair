import type {Point,Wall} from './scene.ts';
import {pieces} from './walls.ts';
import {passable,seenPast,type Reach} from './barriers.ts';

/** What stops movement, with curves as short straight pieces. */
export const blocking=(walls:Wall[])=>walls.filter(w=>!passable(w)).flatMap(pieces);

// Where a→b meets c→d, as a fraction of each. Parallel lines never meet.
function meet(a:Point,b:Point,c:Point,d:Point){
  const rx=b.x-a.x,ry=b.y-a.y,sx=d.x-c.x,sy=d.y-c.y;
  const cross=rx*sy-ry*sx;
  if(Math.abs(cross)<1e-9)return;
  const x=c.x-a.x,y=c.y-a.y;
  return {t:(x*sy-y*sx)/cross,u:(x*ry-y*rx)/cross};
}

/** True when a straight step from a to b would pass through a wall or a shut door. */
export function crosses(a:Point,b:Point,walls:Wall[]){
  return blocking(walls).some(w=>{
    const hit=meet(a,b,w.a,w.b);
    return !!hit&&hit.t>=0&&hit.t<=1&&hit.u>=0&&hit.u<=1;
  });
}

/** The outline of everything visible from p on a 1200-wide map. A radius of 0 has no limit. */
export function sightOutline(p:Point,walls:Wall[],height:number,radius=0,scale:Reach={unit:10,half:25}):Point[]{
  const edge=[{x:0,y:0},{x:1200,y:0},{x:1200,y:height},{x:0,y:height}];
  // Each line lets sight go this much further: not at all, a little, or, for cover, up to the next piece of cover.
  type Line={a:Point;b:Point;past?:number;cover?:boolean};
  const lines:Line[]=[...walls.flatMap(w=>{
    const cover=!w.door&&!w.window&&w.style==='cover',past=seenPast(w,p,scale);
    return past===Infinity?[]:pieces(w).map(l=>({...l,past,cover}));
  }),...edge.map((a,i)=>({a,b:edge[(i+1)%4]}))];
  const marks:Point[]=lines.flatMap(l=>[l.a,l.b]);
  // Past a window the view ends in a curve, so look in between its sides too.
  for(const {a,b,past} of lines)if(past)for(let i=1;i<8;i++)marks.push({x:a.x+(b.x-a.x)*i/8,y:a.y+(b.y-a.y)*i/8});
  for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
    const hit=meet(lines[i].a,lines[i].b,lines[j].a,lines[j].b);
    if(hit&&hit.t>0&&hit.t<1&&hit.u>0&&hit.u<1){
      const {a,b}=lines[i];
      marks.push({x:a.x+(b.x-a.x)*hit.t,y:a.y+(b.y-a.y)*hit.t});
    }
  }
  const angles=marks.flatMap(m=>{
    const angle=Math.atan2(m.y-p.y,m.x-p.x);
    return [angle-1e-4,angle,angle+1e-4];
  });
  if(radius){
    for(let i=0;i<72;i++)angles.push(-Math.PI+i*Math.PI/36);
    // Corners appear where a wall leaves the circle, so look there too.
    for(const {a,b} of lines){
      const dx=b.x-a.x,dy=b.y-a.y,x=a.x-p.x,y=a.y-p.y;
      const A=dx*dx+dy*dy,B=x*dx+y*dy,root=B*B-A*(x*x+y*y-radius*radius);
      if(!A||root<0)continue;
      for(const s of [-1,1]){
        const t=(-B+s*Math.sqrt(root))/A;
        if(t>=0&&t<=1)angles.push(Math.atan2(y+dy*t,x+dx*t));
      }
    }
  }
  const wrapped=angles.map(a=>Math.atan2(Math.sin(a),Math.cos(a))).sort((a,b)=>a-b);
  const outline:Point[]=[];
  for(const angle of wrapped){
    const far={x:p.x+Math.cos(angle),y:p.y+Math.sin(angle)};
    let reach=radius||Infinity;
    const bushes:number[]=[];
    for(const l of lines){
      const hit=meet(p,far,l.a,l.b);
      if(!hit||hit.t<0||hit.u< -1e-9||hit.u>1+1e-9)continue;
      if(l.cover)bushes.push(hit.t);
      else reach=Math.min(reach,hit.t+(l.past??0));
    }
    // The first bush is seen; the next one, or its far side, ends the view. Joined pieces count once.
    if(bushes.length>1){bushes.sort((a,b)=>a-b);const next=bushes.find(d=>d>bushes[0]+1);if(next!==undefined)reach=Math.min(reach,next)}
    if(!Number.isFinite(reach))continue;
    const q={x:Math.round(p.x+Math.cos(angle)*reach),y:Math.round(p.y+Math.sin(angle)*reach)};
    const last=outline.at(-1);
    if(!last||last.x!==q.x||last.y!==q.y)outline.push(q);
  }
  return outline;
}

export function outlinePath(points:Point[]){
  return points.length<3?'':'M'+points.map(p=>p.x+' '+p.y).join(' L')+' Z';
}

/** Make room for a door drawn along an existing wall. */
export function cutWalls(walls:Wall[],door:Wall,slack:number):Wall[]{
  return walls.flatMap(w=>{
    const dx=w.b.x-w.a.x,dy=w.b.y-w.a.y,length=Math.hypot(dx,dy);
    if(w.door||w.window||w.bend||!length)return [w];
    const along=(p:Point)=>((p.x-w.a.x)*dx+(p.y-w.a.y)*dy)/length;
    const away=(p:Point)=>Math.abs((p.x-w.a.x)*dy-(p.y-w.a.y)*dx)/length;
    if(away(door.a)>slack||away(door.b)>slack)return [w];
    const from=Math.max(0,Math.min(along(door.a),along(door.b)));
    const to=Math.min(length,Math.max(along(door.a),along(door.b)));
    if(to-from<1)return [w];
    const at=(d:number)=>({x:w.a.x+dx*d/length,y:w.a.y+dy*d/length});
    const rest:Wall[]=[];
    if(from>1)rest.push({...w,b:at(from)});
    if(length-to>1)rest.push({...w,a:at(to)});
    return rest;
  });
}
