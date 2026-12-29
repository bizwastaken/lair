import type {PageSummary,Relation} from './types';

export interface NoteLink {
  page:PageSummary;
  group:string;
  reason:string;
  mention:boolean;
}

const buildings=/^(shop|tavern|temple|fortress|inn|building)$/i;
export const settlements=/^(town|city|village|hamlet|settlement|outpost|port)$/i;

// Keep the stored edge in one direction regardless of which note the DM starts on.
const pairs = [
  ['character','location','Lives in','Has resident','Residence','Residents'],
  ['location','location','Located in','Contains','Part of','Places within'],
  ['faction','location','Based in','Hosts faction','Headquarters','Local factions'],
  ['character','faction','Belongs to','Has member','Affiliations','Members'],
  ['character','location','Rules over','Ruled by','Territory','Rulers'],
  ['faction','location','Rules over','Ruled by','Territory','Local factions'],
  ['character','faction','Leads','Led by','Affiliations','Leadership'],
  ['character','session','Appears in','Features','Session appearances','Cast'],
  ['character','location','Owns','Owned by','Properties','Owners'],
  ['faction','location','Owns','Owned by','Properties','Owners'],
  ['character','item','Owns','Owned by','Possessions','Owners'],
  ['faction','item','Owns','Owned by','Possessions','Owners'],
  ['character','character','Rivals','Rivals','Rivals','Rivals'],
  ['faction','faction','Rivals','Rivals','Rivals','Rivals'],
  ['location','location','Rivals','Rivals','Rivals','Rivals'],
] as const;

export function suggestedRole(from:PageSummary,to:PageSummary,options:{text:string}[]){
  if(options.some(o=>o.text==='Contains') &&
     (buildings.test(to.subtype)||settlements.test(from.subtype)&&!settlements.test(to.subtype)))return 'Contains';
  return options.find(o=>o.text!=='Rivals')?.text??'';
}

export function rolesFor(from:string,to:string) {
  const options=[];
  for(const [left,right,label,inverse,group,other] of pairs){
    if(left===from && right===to)options.push({text:label,label,reverse:false,group});
    if(left===to && right===from && inverse!==label)options.push({text:inverse,label,reverse:true,group:other});
  }
  return options;
}

export function describeRelation(r:Relation,from:string,to:string,reverse:boolean) {
  const option=rolesFor(from,to).find(o=>o.label===r.label && (o.reverse===reverse || o.label==='Rivals'));
  return option ?? {text:r.label||r.attitude,group:'Relationships'};
}

function placeGroup(p:PageSummary) {
  if(buildings.test(p.subtype))return 'Establishments';
  return settlements.test(p.subtype)?'Settlements':'Places within';
}

function incoming(home:string,kind:string,source:PageSummary,keys:string[],child:boolean) {
  const has=(...fields:string[])=>fields.some(key=>keys.includes(key));
  if(home==='location'){
    if(kind==='character'&&(child||has('location','home','residence','settlement')))return 'Residents';
    if(kind==='location'&&(child||has('location','region','settlement'))){
      return placeGroup(source);
    }
    if(kind==='faction'&&(child||has('base','location','headquarters','settlement')))return 'Local factions';
    if(kind==='location'&&has('services','establishments','businesses'))return 'Part of';
    if(kind==='creature'&&has('habitat'))return 'Wildlife';
    if(kind==='quest'&&has('location'))return 'Local threads';
    if(kind==='event'&&has('location'))return 'Local events';
  }
  if(home==='character'){
    if(kind==='location'&&(has('residents','inhabitants')||(source.subtype==='Hamlet'&&has('locals'))))return 'Residence';
    if(kind==='location'&&has('leaders','ruler'))return 'Territory';
    if(kind==='location'&&has('owner','proprietor'))return 'Properties';
    if(kind==='item'&&has('owner'))return 'Possessions';
    if(kind==='quest'&&has('giver'))return 'Threads given';
    if(kind==='faction'&&has('leader','members'))return 'Affiliations';
  }
  if(home==='faction'){
    if(kind==='character'&&(child||has('faction','factions')))return 'Members';
    if(kind==='location'&&has('faction'))return 'Territory';
    if(kind==='location'&&has('factions','guilds'))return 'Local presence';
  }
  if(home==='species'&&kind==='character'&&has('species','ancestry'))return 'Known members';
  if(kind==='session')return source.subtype==='Scene'?'Scenes':'Session appearances';
  if(kind==='event')return 'Events';
  if(child)return 'Inside this note';
  return '';
}

// Classify explicit links only. A narrative mention never establishes membership or residency.
export function collectLinks(
  page:PageSummary, pages:ReadonlyMap<string,PageSummary>, types:ReadonlyMap<string,string>,
  backlinks:PageSummary[], relations:Relation[], outgoing:Map<string,string[]>
){
  const result=new Map<string,NoteLink>();
  const kind=(p:PageSummary)=>types.get(p.type_id)??p.type_id;
  const home=kind(page);
  const add=(p:PageSummary|undefined,group:string,reason:string,mention=false)=>{
    if(!p||p.id===page.id)return;
    const current=result.get(p.id);
    if(current && !current.mention && (mention || !['Linked properties','Relationships'].includes(current.group)))return;
    result.set(p.id,{page:p,group,reason,mention});
  };
  const fields=new Map(backlinks.map(p=>[p.id,(p.via??[]).map(k=>k.toLowerCase())]));
  for(const p of pages.values()){
    const child=p.parent_id===page.id;
    if(!child&&!fields.has(p.id))continue;
    const keys=fields.get(p.id)??[];
    const section=incoming(home,kind(p),p,keys,child);
    const hint=keys.length?keys.join(', ').replaceAll('_',' '):child?'Inside':'Mentioned in';
    add(p,section||(keys.length?'Linked properties':'Mentioned in'),hint,!child&&!keys.length&&!section);
  }
  if(page.parent_id)add(pages.get(page.parent_id),'Part of','Inside');
  for(const relation of relations){
    const reverse=relation.b===page.id;
    if(!reverse && relation.a!==page.id)continue;
    const p=pages.get(reverse?relation.a:relation.b);
    if(!p)continue;
    const {group,text}=describeRelation(relation,home,kind(p),reverse);
    add(p,group==='Places within'?placeGroup(p):group==='Session appearances'&&p.subtype==='Scene'?'Scenes':group,text);
  }
  for(const [id,rawKeys] of outgoing){
    const p=pages.get(id);
    if(!p)continue;
    const label=rawKeys[0];
    const keys=rawKeys.map(k=>k.toLowerCase());
    let group='Linked notes';
    const has=(...fields:string[])=>fields.some(k=>keys.includes(k));
    if(home==='location'&&kind(p)==='location'&&has('region','settlement','location'))group='Part of';
    else if(home==='faction'&&has('members'))group='Members';
    else if(home==='faction'&&has('leader','leaders'))group='Leadership';
    else if(home==='faction'&&kind(p)==='location'&&has('base','headquarters','settlement','location'))group='Headquarters';
    else if(home==='character'&&kind(p)==='faction'&&has('faction','factions'))group='Affiliations';
    else if(home==='character'&&kind(p)==='location'&&has('location','home','residence','settlement'))group='Residence';
    else if(home==='location'&&kind(p)==='location'&&has('services','establishments','businesses'))group=placeGroup(p);
    else if(home==='location'&&kind(p)==='faction'&&has('faction','factions','guilds'))group='Local factions';
    else if(home==='location'&&kind(p)==='character'&&(has('residents','inhabitants')||(page.subtype==='Hamlet'&&has('locals'))))group='Residents';
    else if(home==='location'&&kind(p)==='character'&&has('leaders','ruler'))group='Rulers';
    else if(home==='location'&&kind(p)==='character'&&has('owner','proprietor'))group='Owners';
    else if(label)group='Linked properties';
    add(p,group,label?.replaceAll('_',' ')||'In this note',!label);
  }
  return [...result.values()].sort((a,b)=>a.group.localeCompare(b.group)||a.page.title.localeCompare(b.page.title));
}

// Keep small locations readable inline, with a fixed set of shortcuts for larger ones.
export function needsDirectory(links:NoteLink[]) {
  if(links.length>6)return true;
  const counts=new Map<string,number>();
  for(const {group} of links){
    const count=(counts.get(group)??0)+1;
    if(count>3)return true;
    counts.set(group,count);
  }
  return counts.size>3;
}

export const directorySections=['Residents','Factions','Places','Other','Mentions'] as const;
export type DirectorySection=typeof directorySections[number];
export function directorySection(link:NoteLink):DirectorySection {
  if(link.mention)return 'Mentions';
  switch(link.group){
    case 'Residents':return 'Residents';
    case 'Local factions':return 'Factions';
    case 'Establishments':
    case 'Settlements':
    case 'Places within':return 'Places';
    default:return 'Other';
  }
}

export function directoryCounts(links:NoteLink[]){
  const totals=new Map<DirectorySection,number>();
  for(const link of links){
    const key=directorySection(link);
    totals.set(key,(totals.get(key)??0)+1);
  }
  return directorySections.flatMap(key=>totals.has(key)?[{key,count:totals.get(key)!}]:[]);
}

export function matchesDirectory(link:NoteLink, query:string) {
  const {page,group,reason}=link;
  const text=[page.title,page.subtype,page.summary,group,reason].join(' ').toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(word=>text.includes(word));
}
