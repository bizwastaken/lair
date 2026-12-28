import type {Entry} from './compendium.svelte';
import {marketPrice} from './tableMath.ts';

const books:Record<string,string>={
  XPHB:"Player’s Handbook",XMM:"Monster Manual",XDMG:"Dungeon Master’s Guide",
  PHB:"Player’s Handbook",MM:"Monster Manual",DMG:"Dungeon Master’s Guide"
};
const categories:Record<string,string>={
  '$G':'Gemstone','$A':'Art object',EXP:'Explosive',TG:'Trade good',SCF:'Spellcasting focus',
  AF:'Ammunition',TB:'Tool',OTH:'Item',AIR:'Airship',FD:'Food and drink',A:'Ammunition',
  MNT:'Mount',VEH:'Vehicle',TAH:'Tack and harness',SHP:'Ship'
};
export const cap=(s:string)=>s? s[0].toUpperCase()+s.slice(1):'';
export function sourceName(e:Entry){
  return books[e.source] ? books[e.source]+(e.data.edition?' · '+e.data.edition:'') : e.book || e.source;
}
export function words(x:unknown):string{
  if(x==null||typeof x==='boolean')return '';
  if(typeof x!=='object')return String(x);
  if(Array.isArray(x))return x.map(words).filter(Boolean).join(', ');
  const r=x as Record<string,unknown>;
  const main=words(r.special??r.name??r.resist??r.immune??r.vulnerable??r.entry??r.conditionImmune);
  return [main,r.note].filter(Boolean).join(' ');
}
const props:Record<string,string>={af:'Ammunition',rld:'Reload',fin:'Finesse',l:'Light',h:'Heavy',v:'Versatile',t:'Thrown'};
const display=(x:unknown)=>words(x).split(', ').map(k=>props[k]??cap(k)).join(', ');
/** Books write it several ways: "bonus-action", "1 bonus (after a hit)", "1minute", "1 action". */
export function castingTime(x:unknown){
  return cap(words(x).replace(/^(?:1 )?bonus(?:[- ]action)?(?=$| )/i,'bonus action').replace(/^1 (action|reaction)\b/i,'$1').replace(/^(\d+)(?=[a-z])/i,'$1 '));
}
export function referenceType(e:Entry){
  const d=e.data;
  if(e.kind==='condition')return 'Condition';
  if(e.kind==='rule')return words(d.type);
  if(e.kind==='spell')return [d.level?'Level '+d.level:'Cantrip',cap(words(d.school)),d.ritual?'Ritual':''].filter(Boolean).join(' · ');
  const type=words(d.type);
  const label=e.kind==='item'?(categories[type]??cap(type||'Item')):cap([words(d.category).replace(/-/g,' '),e.kind].filter(Boolean).join(' '));
  const attune=d.attunement?'requires attunement'+(typeof d.attunement==='string'?' '+d.attunement:''):'';
  return [label,d.rarity,attune].filter(Boolean).join(', ');
}
export function referenceFacts(e:Entry){
  const d=e.data, facts:[string,string][]=[];
  function add(label:string,value:unknown){
    const text=words(value).trim();
    if(text)facts.push([label,text]);
  }
  if(e.kind==='spell'){
    const components=typeof d.components==='object'&&d.components?Object.entries(d.components)
      .filter(([,v])=>v).map(([k,v])=>{const what=typeof v==='string'?v:words((v as {text?:string}).text);return k.toUpperCase()+(what?' ('+what+')':'')}).join(', '):d.components;
    add('Casting Time',castingTime(d.casting_time));
    add('Range',cap(words(d.range)));add('Components',components);
    add('Duration',d.concentration&&!/concentration/i.test(d.duration)?'Concentration, '+words(d.duration):cap(words(d.duration)));
    add('Saving Throw',cap(words(d.saving_throw?.ability)));
    return facts;
  }
  if(e.kind==='condition'||e.kind==='rule')return facts;
  if(d.ac?.base!=null)add('Armor Class',d.ac.base+(d.ac.add_dex?' + Dex modifier'+(d.ac.dex_max?' (max '+d.ac.dex_max+')':''):''));
  if(d.stealth_disadvantage)add('Stealth','Disadvantage');
  add('Strength',d.strength_required??d.strength_requirement);
  const dmg=d.damage;
  if(dmg?.dice)add('Damage',[dmg.dice,dmg.type,dmg.versatile_dice?'('+dmg.versatile_dice+' versatile)':''].filter(Boolean).join(' '));
  if(d.range?.normal)add('Range',[d.range.normal,d.range.long].filter(Boolean).join('/')+' ft.');
  add('Properties',display(d.properties));add('Mastery',display(d.mastery));
  if(d.charges?.max)add('Charges',d.charges.max+(d.charges.recharge?' · regains '+(d.charges.recharge_amount||'all')+' at '+d.charges.recharge:''));
  if(d.weight!=null)add('Weight',d.weight+' lb.');
  if(d.cost!=null&&Number.isFinite(+d.cost))add('Cost',marketPrice(Math.round(+d.cost*100)));
  return facts;
}
export function speedLine(speed:Record<string,any>){
  return Object.entries(speed??{}).map(([k,v])=>{
    if(typeof v==='boolean'||!v&&v!==0)return '';
    const n=v.number??v;
    if(typeof n!=='number')return words(n);
    return (k==='walk'?'':k+' ')+n+' ft.'+(v.condition?' '+v.condition:'');
  }).filter(Boolean).join(', ');
}
