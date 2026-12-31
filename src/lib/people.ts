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
  /** What their note gives as a place, as written. */
  written:string;
  /** The directory path, starting at a known address within the recorded location. */
  spot:string[];
  factions:string[];
  gone:string;
  /** Lower-case text the search looks through. */
  text:string;
}

// Used when someone's own note names no place, but a place's note names them.
const NAMED_BY=['residents','inhabitants','locals','leaders','leader','ruler','owner'];
const WHERE=['location','settlement','residence','home','region'];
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

/** Everyone except the party. `character` and `location` are this campaign's type ids. */
export function collectPeople(pages:PageSummary[],rows:FactRow[],character:string,location:string):Person[]{
  const get=facts(rows);
  const byId=new Map(pages.map(p=>[p.id,p]));
  const isPlace=(p?:PageSummary)=>p?.type_id===location;
  // Places last, so a place wins over another note with the same name.
  const byTitle=new Map([...pages.filter(p=>!isPlace(p)),...pages.filter(isPlace)].map(p=>[p.title.toLowerCase(),p]));
  const above=(title:string)=>{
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
    return chain;
  };
  const named=new Map<string,string[]>();
  for(const key of NAMED_BY)for(const p of pages)if(isPlace(p))for(const name of get(p.id,key)){
    const key=name.toLowerCase();
    if(!named.has(key))named.set(key,[]);
    named.get(key)!.push(p.title);
  }
  const chains=new Map<string,string[]>();
  const chainOf=(place:string)=>{
    if(!chains.has(place))chains.set(place,above(place));
    return chains.get(place)!;
  };
  // A role can name a workplace within the recorded town. Only recognise
  // an explicit relationship to a named child, never a passing mention.
  const children=new Map<string,string[][]>();
  for(const place of pages.filter(isPlace)){
    const chain=chainOf(place.title);
    if(chain.length<2)continue;
    const parentTitle=chain[1];
    if(!children.has(parentTitle))children.set(parentTitle,[]);
    children.get(parentTitle)!.push(chain);
  }
  function workplace(place:string,description:string){
    const candidates=children.get(place);
    if(!candidates?.length)return;
    const text=description.toLowerCase().replaceAll('’',"'");
    const matches=candidates.filter(([title])=>{
      const name=title.toLowerCase().replaceAll('’',"'");
      const at=text.indexOf(name);
      return at>=0 && !/[\p{L}\p{N}]/u.test(text[at+name.length]??'')
        && /\b(?:owns|runs|manages|works at|works in|lives at|lives in|based at|behind|(?:owner|proprietor|keeper|master|chef|administrator|head|staff|manager|steward|accounts|leader) of|supervisor for|samples at|harbourmaster at)\s+$/i.test(text.slice(0,at));
    });
    return matches.length===1 ? matches[0] : undefined;
  }
  return pages.filter(p=>p.type_id===character&&!isPartyMember(p.subtype)).map(page=>{
    const parent=page.parent_id?byId.get(page.parent_id):undefined;
    const homes=named.get(page.title.toLowerCase())??[];
    const place=get(page.id,...WHERE)[0]??(isPlace(parent)?parent!.title:homes[0]??'');
    const places=chainOf(place);
    const kind=characterGroup(page.subtype);
    const folder=characterFolder(kind);
    const role=get(page.id,'role').join(', ');
    const factions=get(page.id,'factions','faction');
    const status=get(page.id,'status')[0]??'';
    // Refine only within the recorded place. A second location elsewhere
    // (a former home, for example) must not relocate the character.
    const related=[...(isPlace(parent)?[parent!.title]:[]),...get(page.id,'residence'),...get(page.id,'home'),...homes,...factions];
    const linked=places.length ? related.map(chainOf).filter(chain=>chain.indexOf(places[0])>0)
      .sort((a,b)=>b.length-a.length)[0] : undefined;
    const spot=linked??workplace(places[0],role+' '+page.summary)??places;
    return {page,kind,folder,role,place:places[0]??'',places,written:place,spot,factions,
      gone:/^(dead|deceased|missing)$/i.test(status)?status:'',
      text:[page.title,kind,folder,role,...spot,...factions,...get(page.id,'ancestry'),...get(page.id,'aliases'),status,page.summary].join(' ').toLowerCase()};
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
  if(rest.length)list.push({label:by==='place'?NO_PLACE:by==='faction'?'No faction':'Other',people:rest});
  return list;
}

export interface PlaceFolder {
  label:string;
  /** Names from the top down, so two places called The Inn keep their own folders. */
  path:string;
  page?:PageSummary;
  folders:PlaceFolder[];
  people:Person[];
  /** Everyone in it and in the folders inside it. */
  count:number;
}
export const NO_PLACE='No place yet';

/** Folders that follow the places themselves: region, then town, then shop. Anyone whose note names
 *  no place, or one without a note of its own, goes in the last folder. */
export function placeFolders(people:Person[],places:PageSummary[]):PlaceFolder[]{
  const known=new Map(places.map(p=>[p.title.toLowerCase(),p]));
  const top:PlaceFolder[]=[];
  const none:PlaceFolder={label:NO_PLACE,path:NO_PLACE,folders:[],people:[],count:0};
  for(const person of people){
    const all=person.spot.flatMap(title=>known.get(title.toLowerCase())??[]).reverse();
    // The world holds everything, so as a folder it would only be one more click.
    const inner=all.filter(p=>p.subtype!=='World');
    let level=top,folder=none,path='';
    for(const page of inner.length?inner:all){
      path+=(path&&'/')+page.title;
      let next=level.find(f=>f.path===path);
      if(!next)level.push(next={label:page.title,path,page,folders:[],people:[],count:0});
      next.count++;
      folder=next;
      level=next.folders;
    }
    if(folder===none)none.count++;
    folder.people.push(person);
  }
  const sort=(list:PlaceFolder[])=>{
    list.sort((a,b)=>order.compare(a.label,b.label));
    for(const f of list){sort(f.folders);f.people.sort((a,b)=>order.compare(a.page.title,b.page.title))}
  };
  sort(top);
  sort([none]);
  return none.count?[...top,none]:top;
}

/** The folders to open, outermost first, to reach someone. */
export function pathTo(folders:PlaceFolder[],id:string):string[]{
  for(const f of folders){
    if(f.people.some(p=>p.page.id===id))return [f.path];
    const inside=pathTo(f.folders,id);
    if(inside.length)return [f.path,...inside];
  }
  return [];
}

/** What to say beside a name: the role if there is one, otherwise the kind, then the place. */
export const describePerson=(p:Person)=>[p.role||p.kind,p.spot[0]].filter(Boolean).join(' · ');
