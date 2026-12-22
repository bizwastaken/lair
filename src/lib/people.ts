// Who the characters are, where they are and who they belong to, read from what the notes
// already say. Shared by the People list, the sidebar filter, search and anything
// that asks who is in a place. Nothing here is saved.
import type {PageSummary} from './types';
import type {FactRow} from './api';
import {linkTitle} from './links.ts';
import {characterFolder,characterGroup,isPartyMember} from './noteFolders.ts';

export interface Person {
  page:PageSummary;
  kind:string;
  folder:string;
  role:string;
  /** The place on their note, the place their note sits inside, or a place that names them. */
  place:string;
  /** That place and everything it is inside, nearest first. */
  places:string[];
  factions:string[];
  gone:string;
  /** Lower-case text the search looks through. */
  text:string;
}

// Used when someone's own note names no place, but a place's note names them.
const NAMED_BY=['residents','inhabitants','locals','leaders','leader','ruler','owner'];
const WHERE=['location','settlement','residence','home'];
const values=(v:unknown)=>(Array.isArray(v)?v:[v]).filter(x=>x!=null&&typeof x!=='object').map(x=>linkTitle(String(x))).filter(Boolean);

function facts(rows:FactRow[]){
  const all=new Map<string,Map<string,string[]>>();
  for(const [id,key,value] of rows){
    if(!all.has(id))all.set(id,new Map());
    const list=values(value);
    if(list.length)all.get(id)!.set(key,list);
  }
  return (id:string,...keys:string[])=>{
    for(const key of keys){const found=all.get(id)?.get(key);if(found)return found}
    return [];
  };
}

/** For a place's title: that place and everything it is inside, nearest first. */
export function placeChains(pages:PageSummary[],rows:FactRow[],location:string){
  const get=facts(rows);
  const byId=new Map(pages.map(p=>[p.id,p]));
  const byTitle=new Map(pages.map(p=>[p.title.toLowerCase(),p]));
  const isPlace=(p?:PageSummary)=>p?.type_id===location;
  const chains=new Map<string,string[]>();
  return (title:string)=>{
    const known=chains.get(title);
    if(known)return known;
    const chain:string[]=[];
    const seen=new Set<string>();
    for(let next:string|undefined=title;next&&!seen.has(next.toLowerCase());){
      seen.add(next.toLowerCase());
      const page=byTitle.get(next.toLowerCase());
      chain.push(isPlace(page)?page!.title:next);
      if(!page||!isPlace(page))break;
      const parent=page.parent_id?byId.get(page.parent_id):undefined;
      next=isPlace(parent)?parent!.title:get(page.id,'settlement','location','region')[0];
    }
    chains.set(title,chain);
    return chain;
  };
}

/** Everyone except the party. `character` and `location` are this campaign's type ids. */
export function collectPeople(pages:PageSummary[],rows:FactRow[],character:string,location:string):Person[]{
  const get=facts(rows);
  const byId=new Map(pages.map(p=>[p.id,p]));
  const isPlace=(p?:PageSummary)=>p?.type_id===location;
  const above=placeChains(pages,rows,location);
  const named=new Map<string,string>();
  for(const key of NAMED_BY)for(const p of pages)if(isPlace(p))for(const name of get(p.id,key)){
    if(!named.has(name.toLowerCase()))named.set(name.toLowerCase(),p.title);
  }
  return pages.filter(p=>p.type_id===character&&!isPartyMember(p.subtype)).map(page=>{
    const parent=page.parent_id?byId.get(page.parent_id):undefined;
    const place=get(page.id,...WHERE)[0]??(isPlace(parent)?parent!.title:named.get(page.title.toLowerCase())??'');
    const places=above(place);
    const kind=characterGroup(page.subtype);
    const folder=characterFolder(kind);
    const role=get(page.id,'role').join(', ');
    const factions=get(page.id,'factions','faction');
    const status=get(page.id,'status')[0]??'';
    return {page,kind,folder,role,place:places[0]??'',places,factions,
      gone:/^(dead|deceased|missing)$/i.test(status)?status:'',
      text:[page.title,kind,folder,role,...places,...factions,...get(page.id,'ancestry'),...get(page.id,'aliases'),status,page.summary].join(' ').toLowerCase()};
  });
}

/** Everyone in a place or anywhere inside it. */
export const peopleIn=(people:Person[],place:string)=>
  people.filter(p=>p.places.some(x=>x.toLowerCase()===place.trim().toLowerCase()));

/** Every word has to match something. Names come first, then whole words, then parts of words. */
export function findPeople(people:Person[],query:string){
  const q=query.trim().toLowerCase();
  if(!q)return people;
  const words=q.split(/\s+/);
  const rank=(p:Person)=>{
    const t=p.page.title.toLowerCase();
    if(t.startsWith(q))return 0;
    if(words.every(w=>t.includes(w)))return 1;
    const whole=new Set(p.text.split(/[^\p{L}\p{N}]+/u));
    return words.every(w=>whole.has(w))?2:3;
  };
  return people.filter(p=>words.every(w=>p.text.includes(w))).map(p=>({p,r:rank(p)}))
    .sort((a,b)=>a.r-b.r).map(x=>x.p);
}

export type Grouping='place'|'faction'|'kind'|'name';
const order=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});

/** Headings with people under them. Anyone without a place or faction goes last. */
export function groupPeople(people:Person[],by:Grouping){
  const groups=new Map<string,Person[]>();
  const rest:Person[]=[];
  for(const p of people){
    const keys=by==='place'?[p.place]:by==='faction'?p.factions:by==='kind'?[p.folder]:
      [p.page.title.trim()[0]?.normalize('NFD')[0].toUpperCase()??''];
    const named=keys.filter(Boolean);
    if(!named.length)rest.push(p);
    for(const key of new Set(named)){
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key)!.push(p);
    }
  }
  const list=[...groups].map(([label,people])=>({label,people})).sort((a,b)=>order.compare(a.label,b.label));
  if(rest.length)list.push({label:by==='place'?'No place yet':by==='faction'?'No faction':'Other',people:rest});
  return list;
}

/** What to say beside a name: the role if there is one, otherwise the kind, then the place. */
export const describePerson=(p:Person)=>[p.role||p.kind,p.place].filter(Boolean).join(' · ');
