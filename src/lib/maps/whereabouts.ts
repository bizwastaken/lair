// Where the party stands. The Party page keeps one location, such as a town.
// A spot adds the exact place on a map, such as the inn on that town's own map.
import type {MapPin} from '../types';
import type {Entry,PartyDesk,PartySpot} from '../party';
import {partyPin,type MapIndex} from './atlas.ts';

const entryKey=(entry:Entry)=>entry.note??entry.name.trim().toLowerCase();

/** The exact spot, unless the location was changed on the Party page since. */
export function liveSpot(desk?:PartyDesk):PartySpot|undefined{
  return desk?.spot&&desk.location&&desk.spot.of===entryKey(desk.location)?desk.spot:undefined;
}
export type Standing={x:number;y:number;pin?:MapPin;exact:boolean};
/** Where to draw the party on one map: their spot, or the pin that leads down to it. */
export function partyOn(id:string,pins:MapPin[],index:MapIndex,spot:PartySpot|undefined,here:(pin:MapPin)=>boolean):Standing|undefined{
  const at=(pin:MapPin|undefined,exact:boolean)=>pin&&{x:pin.x,y:pin.y,pin,exact};
  if(spot?.map===id)return at(pins.find(p=>p.id===spot.pin),true)??{x:spot.x,y:spot.y,exact:true};
  const leads=(target:string,seen:Set<string>):boolean=>{
    if(target===spot?.map)return true;
    if(seen.has(target))return false;
    seen.add(target);
    return !!index.find(m=>m.id===target)?.pins.some(p=>p.map&&leads(p.map,seen));
  };
  const way=spot&&pins.find(p=>p.map&&leads(p.map,new Set()));
  return at(way,false)??at(partyPin(pins,index,here),false);
}

// Moving about inside one of these is a journey, so each stop is a location of its own.
const wide=new Set(['world','continent','realm','region','plane','demiplane','empire','kingdom','duchy','province','country','sea','ocean','lake','river','island','forest','desert','mountain','swamp','road']);
/** The settlement, dungeon or building whose map this is, looking up through the maps above it. */
export function homePin(id:string,parents:string[],index:MapIndex,kindOf:(pin:MapPin,map:string)=>string):MapPin|undefined{
  const chain=[...parents,id];
  for(let i=0;i<parents.length;i++){
    const pin=index.find(m=>m.id===chain[i])?.pins.find(p=>p.map===chain[i+1]);
    if(pin&&!wide.has(kindOf(pin,chain[i+1]).trim().toLowerCase()))return pin;
  }
}
export type Stop={entry?:Entry;x:number;y:number;pin?:string;near?:string};
/** The Party page entry after a move. Inside a settlement the location stays and only the spot changes. */
export function moveTo(desk:PartyDesk,map:{id:string;name:string},stop:Stop,home?:Entry):PartyDesk{
  const place=stop.entry??{name:stop.near?'Near '+stop.near:map.name};
  const location=home?.name?home:place;
  const inside=location!==place&&(stop.entry||stop.near)?place:undefined;
  const spot:PartySpot={map:map.id,x:stop.x,y:stop.y,...(stop.pin&&{pin:stop.pin}),of:entryKey(location),...inside};
  return {...desk,location,spot};
}
/** The closest named pin, for describing a spot between places. */
export function nearest(at:{x:number;y:number},pins:MapPin[],aspect:number,within=Infinity){
  let best:MapPin|undefined,least=within;
  for(const pin of pins){
    const far=Math.hypot(pin.x-at.x,(pin.y-at.y)*aspect);
    if(far<=least){least=far;best=pin}
  }
  return best;
}
/** Match the cursor to the nearest visible marker in screen pixels, regardless of zoom. */
export function snapPlace(pins:MapPin[],cursor:{x:number;y:number},width:number,height:number,radius:(p:MapPin)=>number,reach=22){
  let best:MapPin|undefined,score=Infinity;
  for(const pin of pins){
    const r=radius(pin);
    const dist=Math.hypot((pin.x-cursor.x)*width,(pin.y-cursor.y)*height-r);
    if(dist<=Math.max(reach,r+12)&&dist<score){best=pin;score=dist}
  }
  return best;
}
