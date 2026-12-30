import type {MapPin} from '../types';
import type {Waypoint} from './routes';

export type Territory={overlay?:import('./overlays').TerritoryOverlay;id:string;name:string;points:Waypoint[];color:string;owner?:string;hidden?:boolean;dashed?:boolean;secret?:boolean;
  /** Travel through here: how likely trouble is, which table it comes from, and the weather. */
  danger?:import('./journey').Danger;encounters?:string;climate?:string;
  /** How easily a forager finds food here. */
  food?:import('./survival').Larder;range?:import('./cartography').Range};
export type MapIndex={id:string;name:string;noteId?:string|null;pins:MapPin[]}[];
export type Camera={x:number;y:number;k:number;w?:number;h?:number};

type Dimensions={w:number;h:number};
export function fitCamera(image:Dimensions,room:Dimensions){
  const k=.94*Math.min(room.w/image.w,room.h/image.h);
  return {k,x:(room.w-image.w*k)/2,y:(room.h-image.h*k)/2};
}

export function restoreCamera(v:Camera,w:number,h:number,image?:Dimensions){
  // Follow the viewport when fitted. Keep the same focal point for a hand-framed map.
  if(image&&v.w&&v.h){
    const fitted=fitCamera(image,{w:v.w,h:v.h});
    const oldScale=Math.max(.01,Math.min((v.w-86)/image.w,(v.h-78)/image.h));
    const oldFit=v.k===oldScale&&Math.abs(v.x-(v.w-image.w*v.k+54)/2)<1&&Math.abs(v.y-(v.h-image.h*v.k-46)/2)<1;
    if(oldFit||(v.k===fitted.k&&Math.abs(v.x-fitted.x)<1&&Math.abs(v.y-fitted.y)<1))return fitCamera(image,{w,h});
  }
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

type Bounds={l:number;r:number;t:number;b:number};
/** Where a territory's name fits best: inside the border, near the middle, clear of pins and their names.
 *  Works in screen pixels. Returns nothing when the area is too small to name. */
export function nameSpot(points:{x:number;y:number}[],name:string,taken:Bounds[]){
  const ys=points.map(p=>p.y),top=Math.min(...ys),bottom=Math.max(...ys);
  const middle=labelPoint(points);
  let best:{x:number;y:number;size:number}|undefined,score=-Infinity;
  for(let row=1;row<16;row++){
    const y=top+(bottom-top)*row/16;
    const cuts:number[]=[];
    points.forEach((p,i)=>{
      const q=points[(i+1)%points.length];
      if((p.y>y)!==(q.y>y))cuts.push(p.x+(q.x-p.x)*(y-p.y)/(q.y-p.y));
    });
    cuts.sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i+=2){
      const left=cuts[i-1],width=cuts[i]-left;
      // Capitals with wide spacing take about .82 of the type size each.
      const size=Math.min(26,width*.84/(Math.max(3,name.length)*.82));
      if(size<11)continue;
      for(const type of [size,Math.max(11,size*.7)])for(const at of [.5,.35,.65]){
        const half=name.length*.41*type,x=left+width*at;
        if(x-half<left+width*.05||x+half>left+width*.95)continue;
        const box={l:x-half,r:x+half,t:y-type*.7,b:y+type*.7};
        const covered=taken.reduce((n,t)=>n+Math.max(0,Math.min(box.r,t.r)-Math.max(box.l,t.l))*Math.max(0,Math.min(box.b,t.b)-Math.max(box.t,t.t)),0);
        const value=type*1.5-covered/type-Math.hypot(x-middle.x,(y-middle.y)*1.4)/(bottom-top+1)*22;
        if(value>score){score=value;best={x,y,size:type}}
      }
    }
  }
  return best;
}
/** The pin the party is at, or the pin whose nested map leads there. */
export function partyPin(pins:MapPin[],index:MapIndex,here:(pin:MapPin)=>boolean):MapPin|undefined{
  const direct=pins.find(here);
  if(direct)return direct;
  const inside=(id:string,seen:Set<string>):boolean=>{
    if(seen.has(id))return false;
    seen.add(id);
    return !!index.find(m=>m.id===id)?.pins.some(p=>here(p)||!!p.map&&inside(p.map,seen));
  };
  return pins.find(p=>p.map&&inside(p.map,new Set()));
}

/** The map Cartography opens on: the one the DM chose, or the only one that isn't inside another. */
export function homeMap(maps:{id:string;category?:string}[],index:MapIndex,picked?:unknown){
  if(maps.some(m=>m.id===picked))return picked as string;
  const inside=new Set(index.flatMap(m=>m.pins.flatMap(p=>p.map&&p.map!==m.id?[p.map]:[])));
  const top=maps.filter(m=>!inside.has(m.id));
  if(top.length===1)return top[0].id;
  const worlds=top.filter(m=>m.category?.trim().toLowerCase()==='world');
  return worlds.length===1?worlds[0].id:undefined;
}
