// The compendium writes saves, checks and dice in shorthand. Turn it into what a DM reads out.
const ABILITIES:Record<string,string>={str:'Strength',dex:'Dexterity',con:'Constitution',int:'Intelligence',wis:'Wisdom',cha:'Charisma'};
const signed=(n:number)=>(n>=0?'+':'')+n;

export interface Scores {abilities?:Record<string,number>;pb:number}
const modifier=(s:Scores,key:string)=>Math.floor((Number(s.abilities?.[key.toLowerCase()]??10)-10)/2);

/** Fill in ability names and proficiency: STR+PB becomes +5, 1d8+STR becomes 1d8+3. */
function fill(text:string,s:Scores){
  return text.replace(/\b(STR|DEX|CON|INT|WIS|CHA|PB)\b/g,k=>String(k==='PB'?s.pb:modifier(s,k))).replace(/\+\s*-/g,'-');
}

/** Difficulty classes and saving throws as plain words. Dice stay marked up as `atk:`, `damage:` or `dice:`. */
export function ruleText(text:string,s:Scores):string{
  return text
    .replace(/(?:\bDC\s+)?`dc:([^`]+)`/g,(_,v:string)=>{
      const key=v.trim();
      if(/^(STR|DEX|CON|INT|WIS|CHA)$/i.test(key))return 'DC '+(8+s.pb+modifier(s,key));
      return /^\d+$/.test(key)?'DC '+key:'the caster’s spell save DC';
    })
    // "dex 21, each creature in a 60-foot Cone"
    .replace(/(^|[^\w`:])(str|dex|con|int|wis|cha) (\d+)\b/g,(_,before,k,dc)=>before+ABILITIES[k]+' save, DC '+dc)
    // Summoned creatures scale with their caster.
    .replace(/\{spell_level\}/g,'the spell’s level').replace(/\{spell_atk\w*\}/g,'the caster’s spell attack')
    .replace(/`(atk|dmg|damage|dice):([\w+\- ]+)`/g,(_,kind:string,v:string)=>{
      const value=fill(v,s);
      if(kind==='atk'&&/^\s*[+\-]?\d+(\s*[+\-]\s*\d+)*\s*$/.test(value))
        return '`atk:'+signed((value.replace(/\s/g,'').match(/[+\-]?\d+/g)??[]).reduce((n,x)=>n+Number(x),0))+'`';
      return '`'+(kind==='dmg'?'damage':kind)+':'+value+'`';
    });
}

export interface Feature {name?:string;recharge?:{type?:string;param?:number}}
/** The name without its limit, and the limit in words: Recharge 5–6, 3/Day. */
export function featureName(item:Feature):{name:string;limit:string;rolls:boolean}{
  let name=String(item.name??''),n=item.recharge?.param,type=item.recharge?.type;
  // Newer entries leave the recharge number at the end of the name: "Fire Breath 5".
  const tail=/^(.*\S) ([2-6])$/.exec(name);
  if(!type&&tail){name=tail[1];n=Number(tail[2]);type='recharge_on_roll'}
  if(!n||!type||/\(.*(recharge|\/)/i.test(name))return {name,limit:'',rolls:false};
  if(type==='recharge_on_roll')return {name,limit:'Recharge '+(n<6?n+'–6':'6'),rolls:true};
  const per=/^per_(long_rest|short_rest|day)$/.exec(type)?.[1];
  return {name,limit:per?n+'/'+(per==='day'?'Day':per==='long_rest'?'Long Rest':'Short Rest'):'',rolls:false};
}
