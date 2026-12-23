const hitDice:Record<string,number>={T:4,S:6,M:8,L:10,H:12,G:20};
const bonus=(n:number)=>n<0?String(n):'+'+n;
export function hitPoints(count:number,size:string,constitution:number){
  const faces=hitDice[size?.[0]?.toUpperCase()];
  if(!faces||!Number.isInteger(count)||count<1||count>999||!Number.isFinite(constitution))return;
  const extra=count*Math.floor((constitution-10)/2);
  return {formula:count+'d'+faces+(extra?bonus(extra):''),average:Math.max(1,Math.floor(count*(faces+1)/2+extra))};
}
export const damageTypes=['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'];
export const defenceKeys=['damage_vulnerabilities','damage_resistances','damage_immunities'];
export const splitTags=(text:string)=>text.split(',').map(s=>s.trim()).filter(Boolean);
export function toggleDefence(fields:Record<string,string>,key:string,tag:string){
  const affected=defenceKeys.includes(key)?defenceKeys:[key];
  const changes:Record<string,string>={};
  for(const group of affected){
    const values=splitTags(fields[group]);
    const rest=values.filter(v=>v.toLowerCase()!==tag);
    if(rest.length!==values.length)changes[group]=rest.join(', ');
    else if(group===key)changes[group]=[...values,tag].join(', ');
  }
  return changes;
}
export function attackText(ranged:boolean,distance:number,modifier:number,proficiency:number,dice:string,damage:string){
  const match=/^(\d{1,2})d(4|6|8|10|12|20)$/i.exec(dice.trim());
  if(!match||!Number(match[1])||!Number.isInteger(distance)||distance<=0||!Number.isFinite(modifier))return;
  const avg=Math.max(0,Math.floor(Number(match[1])*(Number(match[2])+1)/2+modifier));
  const type=ranged?'Ranged':'Melee';
  const range=ranged?'range':'reach';
  const roll=dice.trim()+(modifier?bonus(modifier):'');
  return type+' attack `atk:'+bonus(modifier+proficiency)+'` to hit, '+range+' '+distance+' ft., one target. Hit '+avg+' (`damage:'+roll+'`) '+damage+' damage.';
}

// Vault challenge benchmarks by CR. AC, HP range, attack, damage range and save DC.
const targets=[
  [13,1,6,3,0,1,13],
  [13,7,35,3,2,3,13],
  [13,36,49,3,4,5,13],
  [13,50,70,3,6,8,13],
  [13,71,85,3,9,14,13],
  [13,86,100,3,15,20,13],
  [13,101,115,4,21,26,13],
  [14,116,130,5,27,32,14],
  [15,131,145,6,33,38,15],
  [15,146,160,6,39,44,15],
  [15,161,175,6,45,50,15],
  [16,176,190,7,51,56,16],
  [16,191,205,7,57,62,16],
  [17,206,220,7,63,68,16],
  [17,221,235,8,69,74,17],
  [17,236,250,8,75,80,17],
  [18,251,265,8,81,86,18],
  [18,266,280,8,87,92,18],
  [18,281,295,8,93,98,18],
  [18,296,310,9,99,104,18],
  [19,311,325,10,105,110,19],
  [19,326,340,10,111,116,19],
  [19,341,355,10,117,122,19],
  [19,356,400,10,123,140,19],
  [19,401,445,11,141,158,20],
  [19,446,490,11,159,176,20],
  [19,491,535,11,177,194,20],
  [19,536,580,12,195,212,21],
  [19,581,625,12,213,230,21],
  [19,626,670,12,231,248,21],
  [19,671,715,13,249,266,22],
  [19,716,760,13,267,284,22],
  [19,761,805,13,285,302,22],
  [19,806,850,14,303,320,23]
];

const ratings=['0','1/8','1/4','1/2',...Array.from({length:30},(_,i)=>String(i+1))];
export const benchmark=(cr:string)=>targets[ratings.indexOf(cr)];
export function challengeCheck(hp:number,ac:number,damage:number,attack:number){
  function score(value:number,stat:number,high:number,expected:number){
    const found=targets.findIndex(row=>value<=row[high]);
    const index=found<0?targets.length-1:found;
    return Math.min(targets.length-1,Math.max(0,index+Math.trunc((stat-targets[index][expected])/2)));
  }
  const defence=score(hp,ac,2,0);
  const offence=score(damage,attack,5,3);
  const numeric=(i:number)=>[0,.125,.25,.5][i]??i-3;
  const mean=(numeric(defence)+numeric(offence))/2;
  const closest=ratings.reduce((best,_,i)=>Math.abs(numeric(i)-mean)<=Math.abs(numeric(best)-mean)?i:best,0);
  return {defence:ratings[defence],offence:ratings[offence],estimate:ratings[closest]};
}

export type Stats={abilities:Record<string,number>;proficiency:number};
export type ActionRow={name:string;text:string};

// Compendium rolls can name an ability or PB, as in atk:STR+PB.
function modifier(text:string,stats?:Stats){
  let total=0;
  for(const [,sign,term] of text.matchAll(/([+-]?)\s*(\d+|[a-z]+)/gi)){
    const key=term.toLowerCase();
    const value=/^\d+$/.test(term)?Number(term):key==='pb'?stats?.proficiency
      :stats&&key in stats.abilities?Math.floor((stats.abilities[key]-10)/2):undefined;
    if(value===undefined)return;
    total+=sign==='-'?-value:value;
  }
  return total;
}
function rolledDamage(text:string,stats?:Stats){
  // Versatile weapons list a second roll. Count only the first.
  const main=text.replace(/\bor\s+(?:\d+\s*)?[(`]*(?:(?:damage|dmg):)?\d+d\d+[^)`]*[)`]*/gi,'');
  let damage=0;
  for(const m of main.matchAll(/(?:(?:damage|dmg):|\()(\d+)d(\d+)((?:\s*[+-]\s*(?:\d+|str|dex|con|int|wis|cha|pb)\b)*)/gi))
    damage+=Math.floor(Number(m[1])*(Number(m[2])+1)/2+(modifier(m[3],stats)??0));
  return damage;
}
function strikeOf(text:string,stats?:Stats){
  const hit=/atk:([+-]?\s*\w+(?:\s*[+-]\s*\w+)*)|([+-]\d+)\s+to hit/i.exec(text);
  const bonus=hit?modifier(hit[1]??hit[2],stats):undefined;
  return bonus===undefined?undefined:{damage:rolledDamage(text,stats),bonus};
}

export function bestAttack(actions:string[],stats?:Stats){
  let best={damage:0,bonus:0};
  for(const text of actions){
    const found=strikeOf(text,stats);
    if(found&&found.damage>best.damage)best=found;
  }
  return best;
}

const counts=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
const number='('+counts.slice(1).join('|')+'|\\d+)';
const amount=(word:string)=>/^\d+$/.test(word)?Number(word):counts.indexOf(word.toLowerCase());

// Damage in one round of attacks, following the wording of Multiattack. A DM can override it.
export function roundOfAttacks(rows:ActionRow[],stats?:Stats){
  const best={...bestAttack(rows.map(r=>r.text),stats),attacks:1};
  const multi=rows.find(r=>/^multiattack/i.test(r.name.trim()));
  if(!multi)return best;
  const attacks=rows.flatMap(r=>{
    const found=r===multi?undefined:strikeOf(r.text,stats);
    const name=r.name.replace(/\(.*?\)/g,'').trim().toLowerCase();
    return found&&name?[{...found,name,text:r.text,pattern:name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:e?s)?'}]:[];
  }).sort((a,b)=>b.name.length-a.name.length);
  if(!attacks.length)return best;
  const top=(list:typeof attacks)=>list.reduce((a,b)=>b.damage>a.damage?b:a);
  let result=best;
  const options=multi.text.toLowerCase().split(/[.\n]+/).map(s=>s.split(/,? each of which|\b(?:it )?can replace|\binstead of\b/)[0])
    .flatMap(s=>s.split(new RegExp('\\bor (?='+number+'\\b)')).filter((_,i,all)=>all.length===1||i%2===0));
  for(const option of options){
    const total=new RegExp('\\b'+number+"\\s+(?:[\\w'’-]+\\s+){0,6}?attacks?\\b").exec(option);
    if(!total)continue;
    let named=0,damage=0,lead={damage:0,bonus:0},rest=option;
    const mentioned:typeof attacks=[];
    for(const a of attacks){
      const count=new RegExp('\\b'+number+'\\s+(?:(?:attacks?\\s+)?with\\s+(?:its|his|her|their)\\s+)?'+a.pattern+'\\b').exec(rest);
      if(new RegExp('\\b'+a.pattern+'\\b').test(rest))mentioned.push(a);
      rest=rest.replace(new RegExp('\\b'+a.pattern+'\\b','g'),'·');
      // "one Vine Lash or Thorn Burst attack" is a choice, settled below.
      if(!count||/^\s*or\b/.test(option.slice(option.indexOf(count[0])+count[0].length)))continue;
      named+=amount(count[1]);
      damage+=amount(count[1])*a.damage;
      if(a.damage>lead.damage)lead=a;
    }
    const left=Math.max(0,amount(total[1])-named);
    if(left){
      const reach=/\bmelee\b/.test(total[0])?'melee':/\branged\b/.test(total[0])?'ranged':'';
      const kind=attacks.filter(a=>a.text.slice(0,20).toLowerCase().includes(reach));
      const pick=top(mentioned.length?mentioned:kind.length?kind:attacks);
      damage+=left*pick.damage;
      if(pick.damage>lead.damage)lead=pick;
    }
    if(damage>result.damage)result={damage,bonus:lead.bonus,attacks:named+left};
  }
  return result;
}

// Failed-save damage to one target. Offered to the DM, since recharge and area vary.
export function saveDamage(rows:ActionRow[],stats?:Stats){
  return rows.flatMap(r=>{
    if(strikeOf(r.text,stats)||!/saving throw|\bdc\b|fail/i.test(r.text))return [];
    const damage=rolledDamage(r.text.split(/\*{0,2}success/i)[0],stats);
    return damage?[{name:r.name.replace(/\(.*?\)/g,'').trim(),damage}]:[];
  });
}
