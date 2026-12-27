import type {MapScale} from './routes';

export const categories=['World','Continent','Realm','Region','Settlement','District','Landmark','Interior','Plane'];

// Presets affect the overlays only. Coordinates and original artwork are untouched.
export const finishes={
  clear:{name:'Clear',paper:'#171a1f',ink:'#fbf5e8',edge:'#4a4f58',route:'#ffcb62'},
  vellum:{name:'Vellum',paper:'#fff2d4',ink:'#40271c',edge:'#a57a44',route:'#973729'},
  midnight:{name:'Midnight',paper:'#192938',ink:'#f6e7c5',edge:'#bd9654',route:'#ffe092'},
  woodland:{name:'Woodland',paper:'#203c36',ink:'#f7edd2',edge:'#c4b184',route:'#e6bd63'},
  campaign:{name:'Campaign',paper:'var(--bg-raised)',ink:'var(--ink)',edge:'var(--line-strong)',route:'var(--accent)'}
};
export type MapLook={
  /** Set on looks chosen since the plain dark nameplates became the default. */
  v?:2;
  finish:keyof typeof finishes;
  marker:'seal'|'drop'|'shield'|'dot';
  markerSize:number;
  names:'smart'|'all'|'hover';
  lettering:'plate'|'ink'|'smallcaps';
  textSize:number;
  routeInk:string;
  line:'dashed'|'solid'|'dotted';
  tint:number;
  wash:'none'|'aged'|'ink';
  compass:boolean;
  previews:boolean;
};
export const original:MapLook={
  v:2,finish:'clear',marker:'drop',markerSize:30,names:'smart',lettering:'plate',textSize:13,
  routeInk:'',line:'dashed',tint:20,wash:'none',compass:false,previews:true
};
// The first default. Campaigns stored it whole, so a value that still equals it was never a choice.
const first:Partial<MapLook>&{frame:boolean}={
  finish:'vellum',marker:'seal',markerSize:32,textSize:14,frame:true,compass:true
};
/** What was really chosen in a saved look. Maps only ever stored their own changes. */
export function chosen(patch:Partial<MapLook>|undefined,forMap=false):Partial<MapLook>{
  if(!patch||typeof patch!=='object')return {};
  if(patch.v===2)return patch;
  const dropped=forMap?['finish','marker','markerSize']:Object.keys(first);
  return Object.fromEntries(Object.entries(patch).filter(([k,v])=>!dropped.includes(k)||first[k as keyof typeof first]!==v));
}
export const sliders=[['markerSize','Marker size',22,46],['textSize','Name size',11,20],['tint','Territory fill',0,65]] as const;
export function mapLook(campaign?:Partial<MapLook>,map?:Partial<MapLook>):MapLook{
  const look={...original};
  for(const patch of [chosen(campaign),chosen(map,true)]){
    if(patch.finish&&Object.hasOwn(finishes,patch.finish))look.finish=patch.finish;
    const allowed={marker:['seal','drop','shield','dot'],names:['smart','all','hover'],lettering:['plate','ink','smallcaps'],line:['dashed','solid','dotted'],wash:['none','aged','ink']};
    for(const key of Object.keys(allowed) as (keyof typeof allowed)[]){
      const v=patch[key];
      if(v&&allowed[key].includes(v))Object.assign(look,{[key]:v});
    }
    for(const [key,,min,max] of sliders){
      const v=patch[key];
      if(typeof v==='number'&&Number.isFinite(v))look[key]=Math.max(min,Math.min(max,Math.round(v)));
    }
    for(const key of ['compass','previews'] as const){
      const v=patch[key];
      if(typeof v==='boolean')look[key]=v;
    }
    if(typeof patch.routeInk==='string'&&/^(?:#[0-9a-f]{6})?$/i.test(patch.routeInk))look.routeInk=patch.routeInk;
  }
  return look;
}
/** Markers are at full size once the map fills a window, and shrink with it from there. */
/** How far in you have to be before something shows. Without one it always does. */
export type Range='far'|'near'|'close';
export const ranges:Record<Range,string>={far:'Only zoomed out',near:'Zoomed in',close:'Zoomed in close'};
/** 0 with the whole map in view, 1 once you zoom in, 2 when you are close. */
export const zoomLevel=(zoom:number)=>zoom<1.8?0:zoom<4?1:2;
export const inRange=(range:Range|undefined,level:number)=>!range||(range==='far'?level===0:range==='near'?level>0:level===2);

export type TextSize='small'|'medium'|'large'|'huge';
/** Heights as a share of the map's width, so writing grows and shrinks with the picture. */
export const textSizes:Record<TextSize,number>={small:.011,medium:.018,large:.03,huge:.05};
/** Writing is dark with a pale edge, like lettering on a printed map. Pale writing turns that round. */
export const textInk='#2e2013',textPale='#f7ecd4';
export const textEdge=(color?:string)=>color===textPale?textInk:textPale;
export type MapText={id:string;x:number;y:number;text:string;size?:TextSize;color?:string;turn?:number;secret?:boolean;hidden?:boolean;range?:Range};

export const pinScale=(width:number)=>width>0?Math.max(.26,Math.min(1,(width/1500)**.8)):1;
/** Dark or light lettering, whichever reads on a pin's own colour. */
export function inkOn(colour:string){
  const hex=/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour);
  if(!hex)return 'light';
  const [r,g,b]=hex.slice(1).map(v=>{const n=parseInt(v,16)/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4});
  return .2126*r+.7152*g+.0722*b>.3?'dark':'light';
}
export function distanceBar(width:number,scale?:MapScale){
  if(!scale||!(width>0&&scale.perWidth>0))return;
  const max=scale.perWidth*128/width;
  if(!Number.isFinite(max)||!max)return;
  const step=10**Math.floor(Math.log10(max));
  const length=step*(max/step>=5?5:max/step>=2?2:1);
  return {text:Number(length.toPrecision(3))+' '+scale.unit,pixels:128*length/max};
}

/** `dot` marks are centred on their place. The rest stand on it. `text` is its own lettering size. */
type Mark={id:string;x:number;y:number;title:string;priority:number;size:number;dot?:boolean;text?:number};
type Bounds={l:number;r:number;t:number;b:number};
export type Side='below'|'above'|'right'|'left';
/** Where a name sits beside its marker. */
export function labelBox(m:Omit<Mark,'id'|'priority'>,textSize:number,smallcaps=false,side:Side='below'):Bounds{
  const text=m.text??textSize,half=Math.min(96,12+m.title.length*text*(smallcaps ? .39 : .31)),tall=text*1.2+7;
  const top=m.y-(m.dot?m.size/2:m.size),foot=m.y+(m.dot?m.size/2:0),middle=(top+foot)/2;
  if(side==='below')return {l:m.x-half,r:m.x+half,t:foot+4,b:foot+4+tall};
  if(side==='above')return {l:m.x-half,r:m.x+half,t:top-4-tall,b:top-4};
  const l=side==='right'?m.x+m.size/2+4:m.x-m.size/2-4-2*half;
  return {l,r:l+2*half,t:middle-tall/2,b:middle+tall/2};
}

// Screen-space layout independent of pan. Reserve every marker first and
// keep the most important labels when several places share the same space.
// Gives each name that fits the first of `sides` with room for it.
export function labelLayout(marks:Mark[],textSize:number,smallcaps=false,sides:Side[]=['below']){
  const cells=new Map<string,Bounds[]>(),keep=new Map<string,Side>();
  function buckets(rect:Bounds){
    const keys:string[]=[];
    if([rect.l,rect.r,rect.t,rect.b].some(v=>!Number.isFinite(v)||Math.abs(v)>1e10))return keys;
    for(let x=Math.floor(rect.l/100);x<=Math.floor(rect.r/100);x++)
      for(let y=Math.floor(rect.t/64);y<=Math.floor(rect.b/64);y++)keys.push(x+','+y);
    return keys;
  }
  function reserve(rect:Bounds,mandatory=false){
    const keys=buckets(rect);
    if(!mandatory&&keys.some(k=>cells.get(k)?.some(b=>rect.l<b.r&&rect.r>b.l&&rect.t<b.b&&rect.b>b.t)))return false;
    for(const key of keys){
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key)!.push(rect);
    }
    return true;
  }
  for(const m of marks)reserve({l:m.x-m.size/2,r:m.x+m.size/2,t:m.y-(m.dot?m.size/2:m.size),b:m.y+(m.dot?m.size/2:2)},true);
  for(const m of [...marks].sort((a,b)=>b.priority-a.priority)){
    if(!m.title)continue;
    const side=sides.find(side=>reserve(labelBox(m,textSize,smallcaps,side)));
    if(side)keep.set(m.id,side);
    else if(m.priority===3){reserve(labelBox(m,textSize,smallcaps),true);keep.set(m.id,'below')}
  }
  return keep;
}

type Spot={id:string;x:number;y:number;priority:number};
/** Pins that would sit on top of each other share one marker, led by the most important.
 *  Returns the ids each leader stands in for. Works in screen pixels. */
export function gather(spots:Spot[],reach:number){
  const leaders:Spot[]=[],held=new Map<string,string[]>();
  for(const s of [...spots].sort((a,b)=>b.priority-a.priority)){
    const lead=s.priority>=2?undefined:leaders.find(l=>Math.hypot(l.x-s.x,l.y-s.y)<reach);
    if(!lead)leaders.push(s);
    else held.set(lead.id,[...held.get(lead.id)??[],s.id]);
  }
  return held;
}

export type MapGridStyle={kind:'square'|'hex';size:number;opacity:number};
/** One repeating tile of a grid whose cells are `cell` wide, as an SVG path. */
export function gridTile(kind:MapGridStyle['kind'],cell:number){
  if(kind==='square')return {w:cell,h:cell,d:`M${cell} 0H0V${cell}`};
  const s=cell/Math.sqrt(3),n=(v:number)=>+v.toFixed(3);
  return {w:cell,h:n(3*s),d:`M0 ${n(s/2)}L${n(cell/2)} 0L${cell} ${n(s/2)}M0 ${n(s/2)}V${n(1.5*s)}L${n(cell/2)} ${n(2*s)}L${cell} ${n(1.5*s)}M${n(cell/2)} ${n(2*s)}V${n(3*s)}`};
}
