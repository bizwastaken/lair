import {showsRoute,showsTerritory} from './overlays.ts';
import {pinOutline,partySymbol} from './partyPin.ts';
// A picture of a map for the players: what they may know, and nothing marked as DM only.
import type {MapPin,WorldMap} from '../types';
import {curve} from './routes.ts';
import {labelPoint} from './atlas.ts';
import {drawMist,explored,toneOf} from './mist.ts';
import {gridTile,inRange,labelLayout,textEdge,textInk,textSizes,type finishes} from './cartography.ts';

/** The parts of a map the players may see. */
export function forPlayers(data:WorldMap['data']){
  const off=new Set(data.hiddenLayers??[]);
  // The TV shows the whole map at once, so it gets what you see zoomed out.
  const wide=(item:{range?:Parameters<typeof inRange>[0]})=>inRange(item.range,0);
  return {
    pins:data.pins.filter(p=>!p.secret&&wide(p)&&!off.has(p.layer?.trim()??'')),
    routes:(data.routes??[]).filter(r=>!r.hidden&&!r.secret&&wide(r)&&showsRoute(r,data.overlay)),
    territories:data.hideBorders?[]:(data.territories??[]).filter(t=>!t.hidden&&!t.secret&&wide(t)&&showsTerritory(t,data.overlay)),
    words:(data.words??[]).filter(t=>!t.hidden&&!t.secret&&wide(t)&&t.text.trim()),
    mist:data.mist?.on?data.mist:undefined,
    trail:data.hideTrail?[]:data.trail??[],
    light:data.light
  };
}

type Look={finish:(typeof finishes)[keyof typeof finishes];routeInk:string;tint:number;names:boolean};
type Names={name:(pin:MapPin)=>string;colour:(pin:MapPin)=>string};

const address=async(canvas:HTMLCanvasElement)=>{
  const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/webp',.9));
  if(!blob)throw new Error('The map could not be drawn');
  return URL.createObjectURL(blob);
};
/** Draws the players' map as an image address that lasts until it is revoked. For a map that moves, `src` is its still:
 *  only what lies over it is drawn, and its light comes apart, so both can be laid on the video. */
export async function playerMap(src:string,moves:boolean,data:WorldMap['data'],party:{x:number;y:number}|undefined,look:Look,{name,colour}:Names){
  // Fetched rather than reused from the page, so the canvas may be read back.
  const picture=await createImageBitmap(await (await fetch(src)).blob());
  const scale=Math.min(1,2560/Math.max(picture.width,picture.height));
  const w=Math.round(picture.width*scale),h=Math.round(picture.height*scale);
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const pen=canvas.getContext('2d')!;
  if(!moves)pen.drawImage(picture,0,0,w,h);
  if(data.grid){
    const cell=data.grid.size/(data.scale?.perWidth??100)*w;
    if(cell>=7&&Number.isFinite(cell)){
      const tile=gridTile(data.grid.kind,cell),path=new Path2D(tile.d),lines=new Path2D();
      for(let y=0;y<h;y+=tile.h)for(let x=0;x<w;x+=tile.w)lines.addPath(path,new DOMMatrix().translate(x,y));
      pen.save();
      pen.globalAlpha=data.grid.opacity/100;
      pen.stroke(lines);
      pen.restore();
    }
  }
  const tone=toneOf(picture);
  picture.close();
  const u=Math.max(w,h)/1600,css=getComputedStyle(document.documentElement);
  // Palettes hand out colours as variables, which a canvas can't read.
  const ink=(value:string)=>/^var\((--[\w-]+)\)$/.exec(value)?css.getPropertyValue(value.slice(4,-1)).trim()||'#888':value;
  const {pins:known,routes,territories,mist,trail,light,words}=forPlayers(data);
  const pins=known.filter(p=>explored(mist,p,h/w));
  pen.lineJoin=pen.lineCap='round';
  for(const t of territories){
    const path=new Path2D('M'+t.points.map(p=>p.x*w+' '+p.y*h).join('L')+'Z');
    pen.fillStyle=pen.strokeStyle=ink(t.color);
    pen.globalAlpha=look.tint/100;pen.fill(path);
    pen.globalAlpha=1;pen.lineWidth=2.5*u;pen.setLineDash(t.dashed?[9*u,6*u]:[]);pen.stroke(path);
  }
  for(const r of routes){
    const path=new Path2D(curve(r.points.map(p=>({x:p.x*w,y:p.y*h}))));
    pen.setLineDash([]);pen.strokeStyle=ink(look.finish.paper);pen.globalAlpha=.75;pen.lineWidth=7*u;pen.stroke(path);
    pen.setLineDash([10*u,8*u]);pen.strokeStyle=ink(look.routeInk);pen.globalAlpha=1;pen.lineWidth=3.5*u;pen.stroke(path);
  }
  if(trail.length){
    const path=new Path2D(trail.map((p,i)=>(p.break||!i?'M':'L')+p.x*w+' '+p.y*h).join(''));
    pen.setLineDash([0,11*u]);
    pen.strokeStyle=ink(look.finish.paper);pen.lineWidth=7*u;pen.stroke(path);
    pen.strokeStyle=ink(look.finish.ink);pen.lineWidth=4*u;pen.stroke(path);
  }
  pen.setLineDash([]);
  if(mist){
    // Solid here: the players can't see through it.
    const veil=document.createElement('canvas');
    veil.width=1000;veil.height=Math.round(1000*h/w);
    drawMist(veil.getContext('2d')!,veil.width,veil.height,mist.dabs,tone);
    pen.drawImage(veil,0,0,w,h);
  }
  let shade:HTMLCanvasElement|undefined;
  if(light){
    // Lighting what is drawn here would also fill the empty parts, so they are cut out again.
    const drawn=moves?document.createElement('canvas'):undefined;
    if(drawn){drawn.width=w;drawn.height=h;drawn.getContext('2d')!.drawImage(canvas,0,0)}
    pen.globalCompositeOperation='multiply';
    if(light==='night'){
      const x=(party?.x??-9)*w,y=(party?.y??-9)*h,lamp=pen.createRadialGradient(x,y,0,x,y,w*.1);
      lamp.addColorStop(0,'#fff');lamp.addColorStop(.3,'#ffd9a0');lamp.addColorStop(.68,'#a08698');lamp.addColorStop(1,'#666fa6');
      pen.fillStyle=lamp;
    }else{
      const sky=pen.createLinearGradient(w,0,0,h);
      sky.addColorStop(0,'#f2b888');sky.addColorStop(.6,'#cba6b6');sky.addColorStop(1,'#a9a6cc');
      pen.fillStyle=sky;
    }
    pen.fillRect(0,0,w,h);
    if(drawn){
      pen.globalCompositeOperation='destination-in';pen.drawImage(drawn,0,0);
      shade=document.createElement('canvas');shade.width=w;shade.height=h;
      const over=shade.getContext('2d')!;over.fillStyle=pen.fillStyle;over.fillRect(0,0,w,h);
    }
    pen.globalCompositeOperation='source-over';
  }
  pen.textAlign='center';pen.textBaseline='middle';
  const font=(px:number)=>`600 ${px}px ${css.getPropertyValue('--font-display')||'serif'}`;
  for(const t of words){
    if(!explored(mist,t,h/w))continue;
    const px=textSizes[t.size??'medium']*w;
    pen.save();pen.translate(t.x*w,t.y*h);pen.rotate((t.turn??0)*Math.PI/180);
    pen.font=font(px).replace('600','500');pen.letterSpacing=px*.06+'px';
    pen.lineWidth=px*.1;pen.strokeStyle=textEdge(t.color);pen.strokeText(t.text,0,0);
    pen.fillStyle=ink(t.color??textInk);pen.fillText(t.text,0,0);
    pen.restore();
  }
  const plate=(text:string,x:number,y:number,px:number)=>{
    pen.font=font(px);
    const half=pen.measureText(text).width/2+px*.6;
    const cx=Math.max(half,Math.min(w-half,x));
    pen.fillStyle=ink(look.finish.paper);pen.globalAlpha=.88;
    pen.beginPath();pen.roundRect(cx-half,y-px*.85,half*2,px*1.7,px*.85);pen.fill();
    pen.globalAlpha=1;pen.fillStyle=ink(look.finish.ink);pen.fillText(text,cx,y+px*.05);
  };
  for(const pin of pins){
    const x=pin.x*w,y=pin.y*h,r=8*u;
    if(pin.rumour){plate('?',x,y,22*u);continue}
    pen.beginPath();pen.arc(x,y,r,0,Math.PI*2);
    pen.fillStyle=ink(colour(pin));pen.fill();
    pen.strokeStyle='#fff';pen.lineWidth=2.5*u;pen.stroke();
  }
  if(look.names){
    const px=22*u;
    pen.font=font(px);pen.lineWidth=5*u;pen.strokeStyle='#1d1a17';pen.fillStyle='#fff';
    for(const t of territories){
      const at=labelPoint(t.points);
      if(!explored(mist,at,h/w))continue;
      const text=t.name.toUpperCase();
      pen.strokeText(text,at.x*w,at.y*h);pen.fillText(text,at.x*w,at.y*h);
    }
  }
  // Where names would cover each other, the more important place keeps its own.
  const room=labelLayout(pins.map(p=>({id:p.id,x:p.x*w/u,y:p.y*h/u+9,size:18,title:p.rumour?'':name(p),priority:p.map?1:0})),18);
  if(look.names)for(const pin of pins)if(!pin.rumour&&name(pin)&&room.has(pin.id))plate(name(pin),pin.x*w,pin.y*h+25*u,16*u);
  if(party){
    const x=party.x*w,y=party.y*h;
    const above=y>=46*u;
    pen.save();
    pen.translate(x,y);
    pen.scale(u,above?u:-u);
    pen.translate(-23,-45);
    const outline=new Path2D(pinOutline);
    pen.fillStyle=ink('var(--accent)');pen.fill(outline);
    pen.lineJoin='round';pen.strokeStyle='#fff';pen.lineWidth=2;pen.stroke(outline);
    if(!above){pen.translate(0,38);pen.scale(1,-1)}
    pen.fillStyle=ink('var(--accent-ink)');pen.fill(new Path2D(partySymbol));
    pen.restore();
  }
  return {url:await address(canvas),light:shade&&await address(shade),width:w,height:h};
}
