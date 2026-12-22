// What is close to a spot on a map, for the run sheet on a session note.
// Everything is read from pins and notes that already exist, and nothing here is saved.
import type {MapPin,PageSummary} from '../types';
import type {Person} from '../people';
import type {MapIndex} from './atlas';
import type {MapScale} from './routes';

export type Reach='here'|'near'|'map';
/** A place in reach. `d` is a fraction of the map's width, used for sorting. */
export interface Near {title:string;d:number;here:boolean;far:string}
export interface Focus {x:number;y:number;pin?:MapPin}

const miles={mi:1,km:.6214,ft:1/5280,m:.0006214};
/** About a day on foot. */
const DAY=24;

/** Places around a spot, nearest first. A pin brings along everything on the map it opens. */
export function placesNear(focus:Focus,pins:MapPin[],index:MapIndex,name:(pin:MapPin)=>string,
  {aspect=1,scale,reach='near'}:{aspect?:number;scale?:MapScale;reach?:Reach}={}):Near[]{
  const found=new Map<string,Near>();
  const add=(title:string,near:Omit<Near,'title'>)=>{
    const key=title.trim().toLowerCase();
    const known=found.get(key);
    if(key&&(!known||near.d<known.d))found.set(key,{title:title.trim(),...near});
  };
  const inside=(id:string,near:Omit<Near,'title'>,seen:Set<string>)=>{
    if(seen.has(id))return;
    seen.add(id);
    for(const pin of index.find(m=>m.id===id)?.pins??[]){
      add(name(pin),near);
      if(pin.map)inside(pin.map,near,seen);
    }
  };
  for(const pin of pins){
    const here=pin.id===focus.pin?.id;
    const d=here?0:Math.hypot(pin.x-focus.x,(pin.y-focus.y)*aspect);
    if(!here&&(reach==='here'||reach==='near'&&(scale?d*scale.perWidth*miles[scale.unit]>DAY:d>.22)))continue;
    const length=scale?d*scale.perWidth:0;
    const near={d,here,far:here||!scale?'':(length<10?+length.toFixed(1):Math.round(length))+' '+scale.unit};
    add(name(pin),near);
    if(pin.map)inside(pin.map,near,new Set());
  }
  return [...found.values()].sort((a,b)=>a.d-b.d);
}

/** The closest listed place in a chain such as inn, town, kingdom. Being here beats everything. */
export function closest(chain:string[],near:ReadonlyMap<string,Near>):Near|undefined{
  const hits=chain.flatMap(title=>near.get(title.toLowerCase())??[]);
  return hits.find(n=>n.here)??hits[0];
}
export const byTitle=(near:Near[])=>new Map(near.map(n=>[n.title.toLowerCase(),n]));

export interface Neighbour {person:Person;near:Near}
/** People in reach, closest first. Someone pinned on the map themselves counts from that pin. */
export function neighbours(people:Person[],near:ReadonlyMap<string,Near>):Neighbour[]{
  return people.flatMap(person=>{
    const at=near.get(person.page.title.toLowerCase())??closest(person.places,near);
    return at?[{person,near:at}]:[];
  }).sort((a,b)=>Number(!!a.person.gone)-Number(!!b.person.gone)||Number(b.near.here)-Number(a.near.here)
    ||a.near.d-b.near.d||a.person.page.title.localeCompare(b.person.page.title));
}

export type LineKind='Plot'|'Clue'|'Rumour'|'Encounter';
export interface BoardLine {kind:LineKind;text:string;raw:string;line:number;done?:boolean}
const kindOf=(word:string):LineKind|undefined=>/^rumou?rs?$/i.test(word)?'Rumour':/^(?:clues?|secrets?)$/i.test(word)?'Clue':
  /^(?:plots?|hooks?)$/i.test(word)?'Plot':/^(?:encounters?|vignettes?)$/i.test(word)?'Encounter':undefined;
const headed=(title:string)=>title.replace(/[*_:]/g,'').split(/\s+(?:and|or)\s+|\s*[&,/]\s*/i).map(w=>kindOf(w.trim())).find(Boolean);

/** Plots, clues, rumours and encounters written in a note: by #tag, by callout, or listed under a heading. */
export function boardLines(md:string):BoardLine[]{
  const out:BoardLine[]=[];
  const stack:{level:number;kind?:LineKind}[]=[];
  const lines=md.replace(/%%[\s\S]*?(?:%%|$)/g,c=>c.replace(/[^\n]/g,'')).split('\n');
  let fence='';
  for(let i=0;i<lines.length;i++){
    const raw=lines[i].replace(/\r$/,''),line=raw.trim();
    if(fence){if(line.startsWith(fence)&&!line.replaceAll(fence[0],''))fence='';continue}
    const start=/^(`{3,}|~{3,})/.exec(line);
    if(start){fence=start[1];continue}
    const callout=/^>\s*\[!([\w-]+)\][+-]?/.exec(line);
    if(callout){
      const from=i,body:string[]=[];
      while(/^\s*>/.test(lines[i+1]??'')&&!/^\s*>\s*\[!/.test(lines[i+1]))body.push(lines[++i].replace(/^\s*>\s?/,'').trim());
      const kind=kindOf(callout[1]),text=body.filter(Boolean).join(' ').trim();
      if(kind&&text)out.push({kind,text,raw,line:from});
      continue;
    }
    const heading=/^(#{1,6})\s+(.+)$/.exec(line);
    if(heading){
      while(stack.length&&stack.at(-1)!.level>=heading[1].length)stack.pop();
      stack.push({level:heading[1].length,kind:headed(heading[2])??stack.at(-1)?.kind});
      continue;
    }
    const bullet=/^(?:[-*+]|\d+[.)])\s+(?:\[(.)\]\s+)?(.*)$/.exec(line);
    let text=bullet?bullet[2]:line;
    const tag=/(?:^|\s)#(plot|clue|secret|rumou?r|encounter|vignette)(?=\s|$)/i.exec(text);
    const kind=tag?kindOf(tag[1]):bullet?stack.at(-1)?.kind:undefined;
    if(!kind)continue;
    if(tag)text=text.replace(tag[0],' ');
    text=text.replace(/\s+/g,' ').trim();
    if(text)out.push({kind,text,raw,line:i,...(bullet?.[1]!==undefined&&{done:bullet[1]!==' '})});
  }
  return out;
}

/** Tick or untick a line where it was written. Undefined when the note no longer has it. */
export function tickLine(md:string,item:Pick<BoardLine,'raw'|'line'>,done:boolean):string|undefined{
  const lines=md.split('\n');
  const same=(s:string|undefined)=>s?.replace(/\r$/,'')===item.raw;
  const at=same(lines[item.line])?item.line:lines.findIndex(same);
  if(at<0||!/\[.\]/.test(lines[at]))return;
  lines[at]=lines[at].replace(/\[.\]/,done?'[x]':'[ ]');
  return lines.join('\n');
}

export interface Found extends BoardLine {note:PageSummary;near?:Near}
