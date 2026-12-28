// Item Search: every item once. The same item in two books shares a card, and one enchantment
// on many weapons or suits of armour ("Flame Tongue Dart", "Flame Tongue Spear") shares one too.
import type {Entry} from './compendium.svelte';
import {isWeapon,newest} from './compendiumFilter.ts';
import {cap,sourceName,words} from './referenceFormat.ts';
import {normal,plain,rankRule} from './ruleSearch.ts';

export interface Item {
  entry:Entry; name:string; /** Names other books give it. */ also:string[];
  kind:string; rarity:string; attunement:boolean; cost:string;
  text:string; meta:string; search:string;
  /** The weapons or armour this enchantment comes on. Empty for an ordinary item. */ versions:Item[];
  /** What this version is made on, such as Longsword. */ on:string;
}

const KINDS:Record<string,string>={
  weapon:'Weapon',armor:'Armor',shield:'Armor',potion:'Potion',ring:'Ring',rod:'Rod',staff:'Staff',wand:'Wand',scroll:'Scroll',
  ammunition:'Ammunition',a:'Ammunition',af:'Ammunition',tool:'Tool',"artisan's tools":'Tool','gaming set':'Tool',tb:'Tool',instrument:'Instrument',
  $g:'Treasure',$a:'Treasure',tg:'Trade good',mnt:'Mount or vehicle',veh:'Mount or vehicle',shp:'Mount or vehicle',air:'Mount or vehicle',tah:'Mount or vehicle'
};
export const RARITIES=['common','uncommon','rare','very rare','legendary','artifact'];
const rarityOf=(e:Entry)=>{const r=words(e.data.rarity).toLowerCase();return RARITIES.includes(r)?r:''};
function kindOf(e:Entry){
  if(isWeapon(e.kind,e.data.type))return 'Weapon';
  if(/^(?:ammunition|arrow of)\b/i.test(e.name))return 'Ammunition';
  if(/^(?:enspelled )?staff\b/i.test(e.name))return 'Staff';
  if(e.kind==='armor')return cap(e.kind);
  const known=KINDS[words(e.data.type).toLowerCase()];
  return known??(rarityOf(e)?'Wondrous item':'Adventuring gear');
}

/** Names the free rules changed. Wizards' names are simply left out, so those match by themselves. */
const RENAMED:[RegExp,string][]=[
  [/^restorative ointment$/,'ointment'],[/^efficient quiver$/,'quiver of ehlonna'],[/^apparatus of the crab$/,'apparatus of kwalish'],
  [/^iron bands(?: of (?:binding|bilarro))?$/,'iron bands'],[/^dragon orb$/,'orb of dragonkind'],[/^mysterious deck$/,'deck of many things'],
  [/^bolts?$/,'crossbow bolt'],[/^needles?$/,'blowgun needle'],[/^hempen rope$/,'rope'],[/^elven chain (?:mail|shirt)$/,'elven chain']
];
const WIZARDS=/\b(?:heward|daern|quaal|nolzur|keoghtom|mordenkainen|bigby|tasha|leomund|otiluke|murlynd)s\b/g;
const tokens=(s:string)=>s.split(/[^a-z0-9+$]+/).filter(Boolean).map(w=>w.length>3&&!/ss$/.test(w)?w.replace(/s$/,''):w);
/** The same for "Crossbow, hand" and "Hand Crossbow", or "Acid" and "Acid (vial)". */
export function sameName(name:string,armor=false):string{
  let s=normal(name).replace(/\b(\d)(?:st|nd|rd|th) level\b/g,'level $1')
    .replace(/\((?!level|\d+ pound)(?:\d+[ a-z]*|one sheet|vial|flask|bottle|contact|luckstone|bag of [^)]*)\)/g,' ').replace(WIZARDS,' ').replace(/\s+/g,' ').trim();
  for(const [from,to] of RENAMED)s=s.replace(from,to);
  return tokens(s).filter(w=>!['of','the','a','an','and'].includes(w)&&!(armor&&w==='armor')).sort().join(' ');
}

const baseOf=(e:Entry)=>{const s=words(e.data.base_item),link=/^\[\[([^\]|]+)/.exec(s)?.[1]??s;
  return link.split('/').pop()!.split(/_(?:weapon|armor|item)_/).pop()!.split('|')[0].trim()};
/** "Flame Tongue" for "Flame Tongue Dart", or '' when the name doesn't say what it is made on. */
export function enchantment(name:string,on:string):string{
  const what=on.replace(/[-,\s]+/g,' ').trim();
  if(!what)return '';
  // Books write "Crossbow-Heavy", "Crossbow, heavy" and "Heavy Crossbow", and "Plate" for "Plate Armor".
  const turned=what.split(' ').reverse().join(' '),short=what.replace(/ armou?r$/i,'');
  for(const words of new Set([what,turned,short+' armor',short])){
    const found=words.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'[-,\\s]+');
    const rest=name.replace(new RegExp('\\s*\\('+found+'\\)|\\b'+found+'\\b,?','i'),' ').replace(/\s+/g,' ').trim();
    if(rest!==name.trim())return rest.replace(/^\((.*)\)$/,'$1').replace(/^[,\s]+|[,\s]+$/g,'');
  }
  return '';
}
/** Enchantments that need the rest of their name to read properly. */
const FULL:Record<string,string>={'armor, barding':'Barding',barding:'Barding',berserker:'Berserker Axe',demon:'Demon Armor',dwarven:'Dwarven Plate',elven:'Elven Chain',energy:'Energy Bow',luck:'Luck Blade',oath:'Oathbow'};
/** "Weapon of Warning" and "Glaive of Warning" are one enchantment. */
const familyKey=(rest:string,kind:string)=>kind+' '+tokens(normal(rest)).filter(w=>!['of','the','weapon','sword','armor'].includes(w)).sort().join(' ');

function read(entry:Entry,also:string[]=[]):Item{
  const d=entry.data,kind=kindOf(entry),rarity=rarityOf(entry),attunement=!!d.attunement;
  const text=plain(words(d.description));
  const cost=d.cost!=null&&Number(d.cost)>0?Number(d.cost).toLocaleString(undefined,{maximumFractionDigits:2})+' gp':'';
  const meta=[...also,kind,entry.source,sourceName(entry),rarity,rarity&&'magic',attunement&&'attunement',words(d.damage?.type),words(d.properties),words(d.mastery),words(d.category)].filter(Boolean).join(' ');
  return {entry,name:entry.name,also,kind,rarity,attunement,cost,text,meta,search:normal(text),versions:[],on:''};
}
const worth=(e:Entry)=>(e.data.edition==='2024'?2:0)+(e.source.startsWith('SRD')?0:1);

/** "+1 Rod" goes under R. */
const byName=(a:Item,b:Item)=>a.name.replace(/^\+\d /,'').localeCompare(b.name.replace(/^\+\d /,''),undefined,{numeric:true})||a.name.localeCompare(b.name);
/** Use exact slugs for source-specific lookups and sending equipment to Wayfarer. */
export function itemsIn(entries:Entry[],everyVersion=false):Item[]{
  const gear=entries.filter(e=>['item','weapon','armor'].includes(e.kind));
  if(everyVersion)return gear.map(e=>read(e)).sort(byName);
  const all=newest(gear.filter(e=>!e.data.unidentified&&!/^unidentified /i.test(e.name)));
  const families=new Map<string,{rest:string;kind:string;made:Map<string,Entry[]>}>(),plainOnes:Entry[]=[];
  for(const e of all){
    const kind=kindOf(e),base=words(e.data.base_item),found=base&&(kind==='Weapon'||kind==='Armor')?enchantment(e.name,baseOf(e)):'',rest=FULL[found.toLowerCase()]??found;
    if(!rest){plainOnes.push(e);continue}
    const key=familyKey(rest,kind),held=families.get(key)??{rest:'',kind,made:new Map()};
    if(rest.length>held.rest.length)held.rest=rest;
    const on=sameName(baseOf(e),true);
    held.made.set(on,[...held.made.get(on)??[],e]);
    families.set(key,held);
  }
  const groups=new Map<string,Entry[]>();
  const add=(key:string,e:Entry)=>groups.set(key,[...groups.get(key)??[],e]);
  const out:Item[]=[];
  const enchanted=new Map<string,Item>();
  for(const [key,f] of families){
    const made=[...f.made].map(([on,list])=>({on,e:[...list].sort((a,b)=>worth(b)-worth(a))[0]}));
    // One of a kind, such as a Mace of Disruption, is an item like any other.
    if(made.length<2){for(const m of made)plainOnes.push(m.e);continue}
    const versions=made.map(m=>({...read(m.e),on:baseOf(m.e)})).sort((a,b)=>a.on.localeCompare(b.on));
    let name=f.rest;
    const plus=/^\(?(?:armor |weapon )?(\+\d)\)?$/i.exec(name);
    if(plus)name=f.kind+' '+plus[1];
    if(/^of /i.test(name))name=f.kind+' '+name;
    // The usual one stands for the rest, in its picture and when the card opens.
    const usual=(v:Item)=>/^(?:longsword|longbow|plate)/i.test(v.on)?1:0;
    const first=[...versions].sort((a,b)=>usual(b)-usual(a)||worth(b.entry)-worth(a.entry))[0];
    const item={...first,name,versions,meta:[first.meta,...versions.map(v=>v.name)].join(' ')};
    enchanted.set(key,item);out.push(item);
  }
  for(const e of plainOnes){
    // The book's general entry, such as "Defender", is already the name of the family.
    const kind=kindOf(e),family=(kind==='Weapon'||kind==='Armor')&&enchanted.get(familyKey(e.name,kind));
    if(family&&rarityOf(e)){family.versions.unshift({...read(e),on:'Any'});continue}
    add(sameName(e.name,kind==='Armor'),e);
  }
  for(const list of groups.values()){
    const [best,...rest]=[...list].sort((a,b)=>worth(b)-worth(a));
    out.push(read(best,[...new Set(rest.map(e=>e.name))].filter(n=>normal(n)!==normal(best.name))));
  }
  return out.sort(byName);
}

export type ItemPicks={kind?:string;rarity?:string;attunement?:boolean};
export const kindsOf=(items:Item[])=>[...new Set(items.map(i=>i.kind))].sort((a,b)=>a.localeCompare(b));
export const raritiesOf=(items:Item[])=>RARITIES.filter(r=>items.some(i=>i.rarity===r));

export type ItemHit=Item&{rank:number};
/** Best match first: names, then what the item is, then items that only mention the words. */
export function findItems(items:Item[],query:string,picks:ItemPicks={}):ItemHit[]{
  const hits:ItemHit[]=[],text=query.trim(),rarity=/\bvery rare\b/i.test(text);
  for(const i of items){
    if(picks.kind&&i.kind!==picks.kind||picks.rarity&&i.rarity!==picks.rarity||picks.attunement&&!i.attunement)continue;
    // "rare ring" should not list very rare ones.
    if(!rarity&&/\brare\b/i.test(text)&&i.rarity==='very rare'||/\bcommon\b/i.test(text)&&!/\buncommon\b/i.test(text)&&i.rarity==='uncommon')continue;
    let rank=rankRule(i.name,i.meta,i.search,text);
    for(const other of i.also){const r=text?rankRule(other,'','',text):-1;if(r>=0&&(rank<0||r<rank))rank=r}
    if(rank>=0)hits.push({...i,rank});
  }
  return hits.sort((a,b)=>a.rank-b.rank||byName(a,b));
}
