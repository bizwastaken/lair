export interface Entry { name:string; note?:string }
export interface Asset extends Entry { quantity:number }
export interface Thread extends Entry { done:boolean }
/** An exact place on a map. `of` is the location it belongs to, so a new location retires it. */
export interface PartySpot { map:string; x:number; y:number; pin?:string; of:string; name?:string; note?:string }
export interface PartyDesk {
  location?:Entry;
  spot?:PartySpot;
  inventory:Asset[];
  objectives:Record<string,Thread[]>;
}

export function emptyParty():PartyDesk {
  return {inventory:[],objectives:{}};
}

// A linked entry follows its note ID. Never attach a missing note to a namesake.
export function sameEntry(a:Entry,b:Entry) {
  return a.note || b.note ? a.note===b.note : a.name.trim().toLowerCase()===b.name.trim().toLowerCase();
}

export function addAsset(stock:Asset[],entry:Entry,quantity:number):Asset[]{
  if(!entry.name.trim()||!Number.isSafeInteger(quantity)||quantity<1)return stock;
  const i=stock.findIndex(a=>sameEntry(a,entry));
  if(i<0)return [...stock,{...entry,quantity}];
  if(!Number.isSafeInteger(stock[i].quantity+quantity))return stock;
  return stock.map((a,j)=>i===j?{...a,quantity:a.quantity+quantity}:a);
}

// Gamemaster's own keys first, then the names the Obsidian party notes use.
const STAT_NAMES:Record<string,string[]>={hp_max:['hp_max','max_hp','maxhp'],init:['init','init_bonus','initiative'],
  pp:['pp','passive_perception'],pins:['pins','passive_insight'],pinv:['pinv','passive_investigation']};
export function partyStat(props:Record<string,unknown>,key:string){
  for(const name of STAT_NAMES[key]??[key]){
    const value=props[name];
    if(value!==undefined&&value!==null&&value!=='')return value;
  }
  return undefined;
}
