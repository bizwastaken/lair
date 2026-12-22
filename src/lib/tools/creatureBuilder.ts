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

// Estimate one attack. A DM can override the per-round total for multiattack or area effects.
export function bestAttack(actions:string[]){
  let best={damage:0,bonus:0};
  for(const text of actions){
    const hit=/atk:([+-]?\d+)|([+-]\d+)\s+to hit/i.exec(text);
    if(!hit)continue;
    let damage=0;
    for(const m of text.matchAll(/(?:damage:|\()(\d+)d(\d+)\s*([+-]\s*\d+)?/gi)){
      damage+=Math.floor(Number(m[1])*(Number(m[2])+1)/2+Number(m[3]?.replace(/\s/g,'')??0));
    }
    if(damage>best.damage)best={damage,bonus:Number(hit[1]??hit[2])};
  }
  return best;
}
