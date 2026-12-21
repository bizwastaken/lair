import type { Field } from '../types';

// Keep live combat values available to the table without putting a stat block in the wiki.
const mechanics=new Set(['ac','armorclass','armourclass','hp','hpmax','maxhp','hitpoints','maximumhitpoints','maxhitpoints','currenthp','temphp','initiative','init','speed','pp','pins','pinv','passiveperception','passiveinsight','passiveinvestigation','player']);
export const isWorldFact=(key:string,type?:string)=>{
  const name=key.toLowerCase().replace(/[ _-]/g,'');
  if(!['character','creature'].includes(type??'')&&['speed','pins','player','pp','pinv'].includes(name))return true;
  return !mechanics.has(name);
};

const priority:Record<string,string[]>={
  character:['role','ancestry','location','faction','status','pronouns'],
  location:['population','trade','region','faction','status'],
  quest:['status','giver','location'],
  faction:['base','leader','alignment'],
  creature:['habitat','size','diet'],
  item:['rarity','owner','origin'],
};

export function referenceRows<T extends Field>(fields:T[],type:string,preset:Field[]=[]){
  const order=[...(priority[type]??[]),...preset.map(f=>f.key)];
  const rank=(key:string)=>order.includes(key)?order.indexOf(key):order.length;
  return fields.filter(f=>isWorldFact(f.key,type)&&['number','text','select','link'].includes(f.kind))
    .sort((a,b)=>rank(a.key)-rank(b.key)).slice(0,4);
}

export function defaultColumns(fields: Field[], type: string, used: Set<string>, width: number) {
  const available = fields.filter(f => used.has(f.key) && isWorldFact(f.key, type));
  const order = ['subtype', 'fc-date', ...referenceRows(available, type).map(f => f.key),
    ...available.map(f => f.key)];
  const keys = new Set(available.map(f => f.key));
  const limit = width < 510 ? 1 : width < 680 ? 2 : width < 900 ? 3 : 4;
  return [...new Set(order)].filter(k => keys.has(k)).slice(0, limit);
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

// Keep blank values at the bottom in either direction.
export function compareValues(a: string, b: string, dir: number, numeric = false) {
  if (!a || !b) return Number(!!b) - Number(!!a);
  if (numeric && Number.isFinite(+a) && Number.isFinite(+b)) return (+a - +b) * dir;
  return collator.compare(a, b) * dir;
}
