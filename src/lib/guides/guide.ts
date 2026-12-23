// The Wiki: what the DM picked from their notes for players to know about the world.
// It was first called Player Guides, so the code and the saved setting still say guide.
// Everything here decides what may leave the DM's notes, so the rule is always the same:
// a part is left out unless it was ticked, and anything unclear is left out too.
import type {Field} from '../types';
import {calloutKind,noteCallouts} from '../callouts.ts';
import {describes,isPrep} from './world.ts';

export type Look='sourcebook'|'chronicle'|'plain';
export const LOOKS:{id:Look;name:string}[]=[{id:'sourcebook',name:'Sourcebook'},{id:'chronicle',name:'Old chronicle'},{id:'plain',name:'Plain'}];

export interface Entry {
  id:string;
  /** The note it comes from. Without one it is a page written only for this guide. */
  page?:string;
  /** The name players know it by, when that isn't the note's own title. */
  title?:string;
  /** Written for players, shown before the shared parts. */
  words?:string;
  /** The ticked parts of the note. */
  parts:string[];
}
export interface Guide {
  id:string;title:string;small:string;look:Look;
  /** A picture for the front, as an image path or data address. Empty uses the campaign's own cover. */
  picture:string;cover:boolean;
  entries:Entry[];maps:string[];
  /** When it was last saved for players. */
  saved?:number;
}

const text=(v:unknown,most=300)=>typeof v==='string'?v.slice(0,most):'';
const list=(v:unknown)=>Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[];
export function readGuides(raw:unknown):Guide[]{
  if(!Array.isArray(raw))return [];
  return raw.filter(g=>g&&typeof g==='object'&&typeof g.id==='string').map(g=>({
    id:g.id,title:text(g.title).replace(/:? ?Player Guide$/,' Wiki').trim(),small:text(g.small),look:LOOKS.find(l=>l.id===g.look)?.id??'sourcebook',
    picture:text(g.picture,1e8),cover:g.cover!==false,maps:list(g.maps),
    entries:(Array.isArray(g.entries)?g.entries:[]).filter((e:Entry)=>e&&typeof e.id==='string').map((e:Entry)=>({
      id:e.id,parts:list(e.parts),
      ...(text(e.page)&&{page:e.page}),...(text(e.title)&&{title:e.title}),...(text(e.words,1e6)&&{words:e.words}),
    })),
    ...(Number.isFinite(g.saved)&&{saved:g.saved}),
  }));
}

/** Callouts that are written for the players' eyes. Every other kind is DM prep. */
const FOR_PLAYERS=new Set(['read-aloud','handout','lore','quote','rumour','note','info','abstract','aside','example','spell']);

/** The Markdown with DM comments and every callout that isn't for players taken out. */
export function withoutPrep(markdown:string):string{
  const lines=markdown.replaceAll('\r\n','\n')
    // A comment that is never closed hides the rest, as it does in the note.
    .replace(/%%[\s\S]*?(?:%%|$)/g,'').replace(/<!--[\s\S]*?(?:-->|$)/g,'').split('\n');
  const out:string[]=[];
  let hidden=0;
  for(const line of lines){
    const lead=/^(?:\s|>|[-*+]\s|\d+[.)]\s)*/.exec(line)![0];
    const depth=lead.split('>').length-1,rest=line.slice(lead.length);
    const marker=depth?/^\[!([\w-]+)\]/.exec(rest):null;
    // A callout runs on over unmarked lines, so only a blank line, a heading or the next callout ends one.
    if(hidden&&((marker&&depth<=hidden)||(depth<hidden&&(!rest.trim()||/^#{1,6}\s/.test(rest)))))hidden=0;
    if(!hidden&&marker&&!FOR_PLAYERS.has(calloutKind(marker[1])))hidden=depth;
    if(!hidden)out.push(line);
  }
  return out.join('\n');
}

export interface Section {id:string;name:string;level:number;body:string}
/** The note in pieces, one for each heading. Pieces with the same name in the same place count as one. */
export function sections(markdown:string):Section[]{
  const found=new Map<string,Section>();
  const above:{level:number;id:string}[]=[];
  let now:Section={id:'s:',name:'Opening',level:1,body:''},fence='';
  const keep=()=>{
    const old=found.get(now.id);
    if(old)old.body+='\n\n'+now.body;else found.set(now.id,now);
  };
  for(const line of withoutPrep(markdown).split('\n')){
    const mark=/^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if(fence){if(mark?.startsWith(fence)&&line.trim()===mark)fence=''}
    else if(mark)fence=mark;
    const head=fence?null:/^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if(!head){now.body+=line+'\n';continue}
    keep();
    const level=head[1].length;
    while(above.length&&above.at(-1)!.level>=level)above.pop();
    const id=(above.at(-1)?.id??'s:')+'/'+head[2].trim().toLowerCase();
    above.push({level,id});
    now={id,name:plain(head[2]),level,body:''};
  }
  keep();
  return [...found.values()].filter(s=>(s.id!=='s:'||s.body.trim())&&!s.id.split('/').slice(1).some(isPrep));
}
/** A line of Markdown as plain words, with links reduced to what they say. */
export const plain=(s:string)=>s.replace(/!\[\[[^\]]*\]\]/g,'').replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g,(_,t,l)=>l??t).replace(/[*_`]/g,'').trim();

export interface Part {id:string;name:string;level:number;kind:'picture'|'kind'|'summary'|'fact'|'section'|'callout';text:string;empty?:boolean;
  /** The section a callout sits in. Ticking that one brings the callout along. */
  inside?:string}
interface Source {subtype:string;banner:string;summary:string;props:Record<string,unknown>;body:string}
/** Everything a note could share, for the DM to tick. */
export function partsOf<F extends Pick<Field,'key'|'label'>>(page:Source,fields:F[],say:(field:F,value:unknown)=>string|undefined=()=>undefined):Part[]{
  const out:Part[]=[];
  const add=(id:string,name:string,kind:Part['kind'],value:string,level=1)=>out.push({id,name,kind,text:value,level,empty:!value.trim()});
  if(page.banner)add('picture','Picture','picture',page.banner);
  if(page.subtype)add('kind','Kind','kind',page.subtype);
  if(page.summary.trim())add('summary','Summary','summary',withoutPrep(page.summary));
  for(const f of fields){
    if(!describes(f))continue;
    const v=page.props[f.key];
    const said=say(f,v)??(Array.isArray(v)?v.map(x=>plain(String(x))).filter(Boolean).join(', '):v===true?'Yes':v===false||v==null?'':plain(String(v)));
    if(said)add('f:'+f.key,f.label,'fact',withoutPrep(said));
  }
  for(const s of sections(page.body)){
    add(s.id,s.name,'section',s.body.trim(),s.level);
    for(const c of noteCallouts(s.body)){
      // Named by its title, or by how it begins, so a new one never counts as ticked.
      const title=plain(/^> ?\[![\w-]+\][+-]? ?(.*)/.exec(c.body)?.[1]??'');
      const own=title&&title.toLowerCase()!==c.label.toLowerCase()?title:'',begins=plain(c.body.split('\n').slice(1).map(l=>l.replace(/^[> ]+/,'')).join(' ')).slice(0,60);
      const id=`c:${s.id}|${c.kind}|${(own||'~'+begins).toLowerCase()}`;
      if(!out.some(p=>p.id===id))out.push({id,name:own||c.label,kind:'callout',text:c.body,level:s.level+1,inside:s.id});
    }
  }
  return out;
}
/** What a note shares until the DM ticks more: its picture. */
export const FIRST_PARTS=['picture'];

/** The ticked sections as one piece of Markdown, keeping the order of the note. */
export function sharedBody(parts:Part[],ticked:string[]):string{
  return parts.filter(p=>ticked.includes(p.id)&&(p.kind==='section'?p.text||p.id!=='s:':p.kind==='callout'&&!ticked.includes(p.inside!)))
    .map(p=>(p.id==='s:'||p.kind==='callout'?'':'#'.repeat(Math.max(2,p.level))+' '+p.name+'\n\n')+p.text).join('\n\n');
}

/** Embedded notes would bring their secrets along. One that is in the guide becomes a link to it, and any other goes without a word. Pictures stay. */
export const withoutEmbeds=(md:string,inGuide:(title:string)=>boolean)=>md.replace(/!\[\[([^\]|#]+)(?:#[^\]|]*)?(\|[^\]]*)?\]\]/g,(all,title)=>/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(title.trim())?all:inGuide(title.trim())?`[[${title}]]`:'');

/** Real names that still show up in a guide that calls the note something else. */
export function namesGivenAway(entries:{real:string;shown:string}[],said:string):string[]{
  const all=said.toLowerCase();
  return entries.filter(e=>e.shown.trim().toLowerCase()!==e.real.trim().toLowerCase()&&e.real.trim().length>2)
    .filter(e=>{
      const name=e.real.trim().toLowerCase();
      for(let i=all.indexOf(name);i>=0;i=all.indexOf(name,i+1))if(!/[\p{L}\p{N}]/u.test(all[i-1]??' ')&&!/[\p{L}\p{N}]/u.test(all[i+name.length]??' '))return true;
      return false;
    }).map(e=>e.real);
}
