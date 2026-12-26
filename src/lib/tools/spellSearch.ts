// Spell Search: every spell once, found by name, level, class or what it does.
import type {Entry} from './compendium.svelte';
import {classesOf,newest} from './compendiumFilter.ts';
import {cap,castingTime,words} from './referenceFormat.ts';
import {normal,plain,rankRule} from './ruleSearch.ts';

/** The free rules leave the wizards' names out, and 2024 renamed two spells. The full name comes first. */
const TWINS:[string,string][]=[
  ["Melf's Acid Arrow",'Acid Arrow'],["Bigby's Hand",'Arcane Hand'],["Mordenkainen's Sword",'Arcane Sword'],
  ["Nystul's Magic Aura","Arcanist's Magic Aura"],["Evard's Black Tentacles",'Black Tentacles'],
  ["Mordenkainen's Faithful Hound",'Faithful Hound'],["Tenser's Floating Disk",'Floating Disk'],
  ["Otiluke's Freezing Sphere",'Freezing Sphere'],["Tasha's Hideous Laughter",'Hideous Laughter'],
  ["Drawmij's Instant Summons",'Instant Summons'],["Otto's Irresistible Dance",'Irresistible Dance'],
  ["Mordenkainen's Magnificent Mansion",'Magnificent Mansion'],["Mordenkainen's Private Sanctum",'Private Sanctum'],
  ["Otiluke's Resilient Sphere",'Resilient Sphere'],["Leomund's Secret Chest",'Secret Chest'],
  ["Rary's Telepathic Bond",'Telepathic Bond'],["Leomund's Tiny Hut",'Tiny Hut'],
  ['Befuddlement','Feeblemind'],['Shining Smite','Branding Smite']
];
const twin=new Map(TWINS.flatMap(([a,b])=>[[normal(a),b],[normal(b),a]] as [string,string][]));
const shorter=new Set(TWINS.map(([,b])=>normal(b)));

export interface Spell {
  entry:Entry; name:string; /** The same spell's name in another book. */ also:string;
  level:number; school:string; classes:string[]; cast:string; range:string;
  damage:string[]; save:string; ritual:boolean; concentration:boolean;
  text:string; meta:string; search:string;
}
const list=(v:unknown)=>Array.isArray(v)?v.map(x=>words(x).toLowerCase()).filter(Boolean):[];
const CASTS=['Action','Bonus action','Reaction'];

function read(entry:Entry):Spell{
  const d=entry.data,also=twin.get(normal(entry.name))??'';
  const level=Number(d.level)||0,school=cap(words(d.school).toLowerCase()),classes=classesOf(entry);
  // The trigger in brackets belongs on the full card.
  const cast=castingTime(d.casting_time).replace(/\s*\(.*$/,'');
  const damage=list(d.damage?.types),save=cap(words(d.saving_throw?.ability).toLowerCase());
  const ritual=!!d.ritual,concentration=!!d.concentration;
  const text=plain(words(d.description)+' '+words(d.at_higher_levels));
  const meta=[also,school,...classes,cast,level?'':'cantrip',...damage,save&&save+' saving throw',ritual&&'ritual',concentration&&'concentration'].filter(Boolean).join(' ');
  return {entry,name:entry.name,also,level,school,classes,cast,range:cap(words(d.range)),damage,save,ritual,concentration,text,meta,search:normal(text)};
}

/** Each spell once, in its newest version, even where two books name it differently. */
export function spellsIn(entries:Entry[]):Spell[]{
  const all=newest(entries.filter(e=>e.kind==='spell'));
  const names=new Set(all.map(e=>normal(e.name)));
  return all.filter(e=>!(shorter.has(normal(e.name))&&names.has(normal(twin.get(normal(e.name))!)))).map(read)
    .sort((a,b)=>a.name.localeCompare(b.name));
}

export type SpellPicks={level?:string;class?:string;school?:string;cast?:string;damage?:string;save?:string;ritual?:boolean;concentration?:boolean};
const has:Record<string,(s:Spell)=>string[]>={
  level:s=>[String(s.level)],class:s=>s.classes,school:s=>[s.school],
  cast:s=>[CASTS.find(c=>s.cast.startsWith(c))??'Longer'],damage:s=>s.damage,save:s=>[s.save]
};
/** The values that occur for one filter. */
export function choices(spells:Spell[],key:keyof typeof has):string[]{
  const found=[...new Set(spells.flatMap(has[key]))].filter(Boolean);
  const order=[...CASTS,'Longer'];
  return key==='cast'?order.filter(c=>found.includes(c)):found.sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
}

/** "level 3 fire", "3rd level fire" and "fire cantrip" name a level. The rest is looked for. */
export function readQuery(query:string):{level?:string;text:string}{
  let level:string|undefined;
  const text=query.replace(/\blevel\s*([0-9])\b|\b([1-9])(?:st|nd|rd|th)[\s-]*level\b|\bcantrips?\b/gi,(_,a,b)=>{level=a??b??'0';return ' '});
  // "fire damage" means the kind of damage, which is listed as "fire".
  return {level,text:text.replace(/(\S)\s+damage\b/gi,'$1').replace(/\s+/g,' ').trim()};
}

export type SpellHit=Spell&{rank:number};
/** Best match first: names, then what the spell is, then spells that only mention the words. */
export function findSpells(spells:Spell[],query:string,picks:SpellPicks={}):SpellHit[]{
  const {level,text}=readQuery(query);
  const hits:SpellHit[]=[];
  for(const s of spells){
    if(level!==undefined&&String(s.level)!==level)continue;
    if(picks.ritual&&!s.ritual||picks.concentration&&!s.concentration)continue;
    if(!Object.entries(has).every(([key,values])=>{const want=picks[key as keyof SpellPicks];return !want||values(s).includes(String(want))}))continue;
    const own=rankRule(s.name,s.meta,s.search,text);
    // Its other name counts as much as the one it is listed under.
    const other=s.also&&text?rankRule(s.also,'','',text):-1;
    const rank=other>=0&&(own<0||other<own)?other:own;
    if(rank>=0)hits.push({...s,rank});
  }
  // "invisible" is most likely about Invisibility.
  const stems=normal(text).split(/\s+/).filter(w=>w.length>5).map(w=>w.slice(0,-2));
  const near=(s:Spell)=>Number(!stems.some(w=>normal(s.name).includes(w)));
  return hits.sort((a,b)=>a.rank-b.rank||near(a)-near(b)||a.level-b.level||a.name.localeCompare(b.name));
}
/** True when the search found the spell by its other name. */
export const byOtherName=(s:Spell,query:string)=>{
  const words=normal(readQuery(query).text).split(/\s+/).filter(Boolean),name=normal(s.name),also=normal(s.also);
  return !!words.length&&!!also&&words.every(w=>also.includes(w))&&!words.every(w=>name.includes(w));
};
