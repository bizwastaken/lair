import {spellsIn} from './spellSearch.ts';
import {normal} from './ruleSearch.ts';
import type {Entry} from './compendium.svelte';

type SpellGroup = {label:string; names:string[]};
const spellNames=(items:unknown):string[]=>Array.isArray(items)
  ?items.flatMap(item=>typeof item==='string'?[item]:typeof item?.entry==='string'?[item.entry]:[]):[];

export function spellGroups(block:Record<string,any>):SpellGroup[]{
  const groups:SpellGroup[]=[];
  function group(key:string,label:string,items:unknown){
    const names=spellNames(items);
    // Hidden lists are already written out in the feature description.
    if(names.length&&!block.hidden?.includes(key))groups.push({label,names});
  }
  group('constant','Constant',block.constant);
  group('will','At will',block.will);
  for(const [key,unit] of Object.entries({daily:'day',rest:'rest',restLong:'long rest',weekly:'week',monthly:'month',yearly:'year'})){
    for(const [uses,items] of Object.entries(block[key]??{})){
      group(key,uses.replace(/e$/,'')+'/'+unit+(uses.endsWith('e')?' each':''),items);
    }
  }
  for(const [level,data] of Object.entries<any>(block.spells??{})){
    const slots=data?.slots;
    group('spells',level==='0'?'Cantrips':'Level '+level+(slots?' ('+slots+(slots===1?' slot)':' slots)'):''),data?.spells??data);
  }
  return groups;
}

export function spellIndex(entries:Entry[]){
  const names=new Map<string,Entry>();
  for(const spell of spellsIn(entries)){
    names.set(normal(spell.name),spell.entry);
    if(spell.also)names.set(normal(spell.also),spell.entry);
  }
  return names;
}

export type Mention={start:number;end:number;entry:Entry};
/** Match whole spell names, longest first. A creature that can fly or shed light isn't necessarily casting a spell. */
export function spellMentions(text:string,index:Map<string,Entry>,casting=false):Mention[]{
  const found:Mention[]=[];
  if(!index.size)return found;
  const words=[...text.matchAll(/[\p{L}\p{N}]+(?:['’\/-][\p{L}\p{N}]+)*['’]?/gu)];
  for(let i=0;i<words.length;i++){
    const start=words[i].index!;
    const before=text.slice(Math.max(0,start-64),start);
    const marked=/(?:\{@spell |\x60spell:|\[\[|\*)$/i.test(before);
    const afterCast=/\bcasts?\s+(?:(?:the|a|an)\s+)?(?:spell\s+)?$/i.test(before);
    const listed=casting&&/(?:^|[:,;\n]|\b(?:and|or|either))\s*$/i.test(before);
    if(!marked&&!afterCast&&!listed&&!casting)continue;
    let last=i;
    while(last+1<words.length&&last-i<11&&words[last+1].index===words[last].index!+words[last][0].length+1&&text[words[last+1].index!-1]===' ')last++;
    for(let j=last;j>=i;j--){
      const end=words[j].index!+words[j][0].length;
      const name=text.slice(start,end),entry=index.get(normal(name));
      if(!entry)continue;
      if(!marked&&!afterCast&&!listed&&!(name[0]===name[0].toUpperCase()&&(j>i||/^\s+spell\b/i.test(text.slice(end)))))continue;
      found.push({start,end,entry});i=j;break;
    }
  }
  return found;
}
