// Damage, healing and temporary hit points for one combatant or a whole group.
export type Amount={kind:'damage'|'heal'|'temp';value:number};
type Body={hp:number;max:number;temp:number;conditions:string[];timers?:Record<string,unknown>};

/** Reads what a DM types: 12, 8+5, 27/2, +5 to heal, t5 for temporary hit points. */
export function readAmount(text:string):Amount|undefined{
  const m=/^(t|[+\-−])?(\d+(?:[+\-*/]\d+)*)$/i.exec(text.replace(/\s+/g,''));
  if(!m)return;
  // Left to right, one step at a time, rounding down at the end as the rules do.
  let value=0;
  for(const [,op,n] of m[2].matchAll(/([+\-*/]?)(\d+)/g)){
    if(op==='*')value*=+n;
    else if(op==='/')value/=+n;
    else value+=op==='-'?-n:+n;
  }
  if(!Number.isFinite(value)||value<0||value>99999)return;
  return {kind:/t/i.test(m[1]??'')?'temp':m[1]==='+'?'heal':'damage',value:Math.floor(value)};
}

/** The Constitution save that keeps a spell going. */
export const concentrationDC=(damage:number)=>Math.min(30,Math.max(10,Math.floor(damage/2)));

/**
 * Damage comes off temporary hit points first. Returns the save a concentrating
 * creature must make. Dropping to 0 ends concentration outright.
 */
export function applyAmount(c:Body,{kind,value}:Amount):number|undefined{
  if(kind==='temp'){c.temp=value;return}
  if(!value)return;
  if(kind==='heal'){c.hp=Math.max(c.hp,Math.min(c.max||Infinity,c.hp+value));return}
  const soaked=Math.min(c.temp,value);
  c.temp-=soaked;
  c.hp=Math.max(0,c.hp-(value-soaked));
  if(!c.conditions.includes('Concentrating'))return;
  if(c.max>0&&c.hp<=0){
    c.conditions=c.conditions.filter(k=>k!=='Concentrating');
    if(c.timers)delete c.timers.Concentrating;
    return;
  }
  return concentrationDC(value);
}

// Reminders in our own words, as in the owner's Obsidian tracker. The full rule is in the Rules tool.
export const CONDITION_HELP:Record<string,string>={
  Blinded:'Can’t see. Attacks against it have advantage; its own attacks have disadvantage.',
  Charmed:'Won’t attack the charmer, who has advantage on social checks against it.',
  Concentrating:'Holding a spell. Taking damage means a Constitution save to keep it.',
  Deafened:'Can’t hear, and fails any check that relies on hearing.',
  Exhaustion:'Stacking levels that wear down every roll. Too many is fatal.',
  Frightened:'Disadvantage on checks and attacks while it can see the source, and can’t move closer to it.',
  Grappled:'Speed 0 until it breaks free or the grappler lets go.',
  Incapacitated:'Can’t take actions or reactions.',
  Invisible:'Can’t be seen. Its attacks have advantage; attacks against it have disadvantage.',
  Paralyzed:'Incapacitated and can’t move or speak. Fails Strength and Dexterity saves; hits from 5 feet are critical.',
  Petrified:'Turned to stone: incapacitated, unaware, and resistant to all damage.',
  Poisoned:'Disadvantage on attack rolls and ability checks.',
  Prone:'Can only crawl. Melee attacks against it have advantage, ranged attacks disadvantage.',
  Restrained:'Speed 0. Attacks against it have advantage; its attacks and Dexterity saves have disadvantage.',
  Stunned:'Incapacitated and barely able to speak. Fails Strength and Dexterity saves; attacks against it have advantage.',
  Unconscious:'Out cold: drops what it holds and falls prone. Hits from 5 feet are critical.'
};
