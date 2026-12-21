import type {MapPin} from '../types';
import type {Waypoint} from './routes';

export type Territory={id:string;name:string;points:Waypoint[];color:string;owner?:string;hidden?:boolean;dashed?:boolean};
export type MapIndex={id:string;name:string;pins:MapPin[]}[];
export type Camera={x:number;y:number;k:number;w?:number;h?:number};

export function restoreCamera(v:Camera,w:number,h:number){
  return {k:v.k,x:v.x+(w-(v.w||w))/2,y:v.y+(h-(v.h||h))/2};
}

// A place can have multiple entrances. Prefer the path actually travelled,
// then follow incoming links for direct opens from a note or the atlas.
export function ancestors(id:string,index:MapIndex,via:string[]=[]){
  const chain:string[]=[];
  const seen=new Set([id]);
  let at=id;
  for(;;){
    const choices=index.filter(m=>!seen.has(m.id)&&m.pins.some(p=>p.map===at));
    const next=choices.find(m=>m.id===via[via.length-1-chain.length])??choices[0];
    if(!next)break;
    at=next.id;
    seen.add(at);
    chain.unshift(at);
  }
  return chain;
}

// Exclude every possible ancestor from the link picker, even on alternate paths.
export function blockedMaps(id:string,index:MapIndex){
  const blocked=new Set([id]);
  for(const child of blocked){
    for(const m of index)if(m.pins.some(p=>p.map===child))blocked.add(m.id);
  }
  return blocked;
}

export const inks=[
  ['Oxblood','#983e2b'],['Cobalt','#335d89'],['Pine','#376952'],['Ochre','#ae7021'],
  ['Mulberry','#794d7a'],['Slate','#455061']
] as const;
const symbols:Record<string,[string,number]>={
  world:['globe',1],empire:['crown',0],duchy:['shield',3],continent:['map',2],province:['flag',3],
  tower:['castle',4],academy:['book-open',4],swamp:['trees',2],desert:['wind',3],lake:['waves',1],sea:['ship',1],
  pass:['mountain',5],portal:['orbit',4],crypt:['skull',5],lair:['paw-print',0],shrine:['star',3],demiplane:['sparkles',4],
  kingdom:['crown',3],city:['castle',0],fortress:['castle',5],settlement:['house',0],
  town:['house',0],hamlet:['house',3],village:['house',3],outpost:['flag',5],
  port:['ship',1],river:['waves',1],island:['ship',1],forest:['trees',2],
  temple:['church',4],tavern:['beer',3],shop:['store',3],region:['map',2],
  dungeon:['skull',5],ruins:['castle',5],cave:['mountain',5],mountain:['mountain',5],
  landmark:['map-pin',4],road:['signpost',3],district:['flag',0],plane:['sparkles',4]
};
export function landmark(subtype=''){
  const choice=symbols[subtype.toLowerCase()];
  if(choice)return {icon:choice[0],color:inks[choice[1]][1]};
}

export function validBorder(points:Waypoint[]){
  if(points.length<3||points.some(p=>!Number.isFinite(p.x+p.y)||p.x<0||p.x>1||p.y<0||p.y>1))return false;
  const side=(a:Waypoint,b:Waypoint,c:Waypoint)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const touches=(a:Waypoint,b:Waypoint,c:Waypoint)=>side(a,b,c)===0&&
    (c.x-a.x)*(c.x-b.x)<=0&&(c.y-a.y)*(c.y-b.y)<=0;
  let twiceArea=0;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    if(a.x===b.x&&a.y===b.y)return false;
    twiceArea+=a.x*b.y-b.x*a.y;
    for(let j=i+2;j<points.length;j++){
      if(i===0&&j===points.length-1)continue;
      const c=points[j],d=points[(j+1)%points.length];
      if(touches(a,b,c)||touches(a,b,d)||touches(c,d,a)||touches(c,d,b)||
        (side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0))return false;
    }
  }
  return Math.abs(twiceArea)>1e-12;
}

// Midpoint of the widest interior span across the middle of the region.
// Unlike the bounding box centre, this stays inside concave coastlines.
export function labelPoint(points:Waypoint[]){
  const ys=points.map(p=>p.y);
  const y=(Math.max(...ys)+Math.min(...ys))/2;
  const cuts:number[]=[];
  points.forEach((p,i)=>{
    const q=points[(i+1)%points.length];
    if((p.y>y)!==(q.y>y))cuts.push(p.x+(q.x-p.x)*(y-p.y)/(q.y-p.y));
  });
  cuts.sort((a,b)=>a-b);
  let x=points[0].x,width=0;
  for(let i=1;i<cuts.length;i+=2){
    if(cuts[i]-cuts[i-1]>width){
      width=cuts[i]-cuts[i-1];
      x=(cuts[i]+cuts[i-1])/2;
    }
  }
  return {x,y};
}
