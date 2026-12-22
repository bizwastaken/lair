import {coins,change,marketPrice} from './tableMath.ts';
import {linkTitle} from '../links.ts';

export interface Denomination { id:string; code:string; name:string; rate:number }
export interface Currency { id:string; name:string; coins:Denomination[]; nations:string[] }
export interface Purse {
  amounts:Record<string,number>;
  size?:number;
  electrum?:boolean;
  currencies?:Currency[];
  defaultId?:string;
  balances?:Record<string,Record<string,number>>;
}
export const standard:Currency={
  id:'standard',name:'Standard D&D',nations:[],
  coins:coins.map(([code,name,rate])=>({id:code,code,name,rate}))
};

export function validateCurrency(draft:Currency,existing:Currency[]){
  const key=(s:string)=>s.trim().toLowerCase();
  if(!key(draft.name))return 'Name this currency.';
  if(existing.some(c=>c.id!==draft.id&&key(c.name)===key(draft.name)))return 'Choose a different currency name.';
  if(!draft.coins.length)return 'Add at least one coin.';
  const codes=new Set<string>(),names=new Set<string>(),rates=new Set<number>();
  for(const {code,name,rate} of draft.coins){
    if(!key(code)||!key(name))return 'Give each coin a code and a name.';
    if(codes.has(key(code))||names.has(key(name)))return 'Give each coin a different name and code.';
    if(!Number.isSafeInteger(rate)||rate<=0||rate>1000000)return 'Enter a whole value from 1 to 1,000,000 CP.';
    if(rates.has(rate))return 'Give each coin a different value.';
    codes.add(key(code));names.add(key(name));rates.add(rate);
  }
  const unit=Math.min(...rates);
  if(draft.coins.some(c=>c.rate%unit))return 'Use multiples of the smallest coin ('+unit+' CP) so payouts can be made exactly.';
  return '';
}

export function purseValue(currency:Currency,amounts:Record<string,number>){
  return currency.coins.reduce((sum,c)=>sum+(amounts[c.id]||0)*c.rate,0);
}

// Set aside the indivisible portion before dividing the available whole units.
export function exchange(value:number,currency:Currency,people:number,electrum=false){
  const sorted=[...currency.coins].sort((a,b)=>b.rate-a.rate);
  const unit=sorted[sorted.length-1].rate;
  const size=Math.max(1,Math.trunc(people)||1);
  const each=Math.floor(Math.floor(value/unit)/size)*unit;
  function format(copper:number){
    if(currency.id===standard.id)return change(copper,electrum);
    let left=copper;
    const parts:string[]=[];
    for(const coin of sorted){
      const n=Math.floor(left/coin.rate);
      if(n)parts.push(n.toLocaleString()+' '+coin.code);
      left%=coin.rate;
    }
    if(left)parts.push(left.toLocaleString()+' CP');
    return parts.join(' · ')||'0 '+sorted[sorted.length-1].code;
  }
  const remainder=value-each*size;
  return {each,remainder,share:format(each),total:format(value),left:format(remainder)};
}

// Shops store copper. This only changes how a price reads.
export function localPrice(copper:number,currency:Currency){
  return currency.id===standard.id?marketPrice(copper):exchange(copper,currency,1).total;
}
export interface Place { id:string; parent_id:string|null; props:Record<string,unknown> }
// Walk outwards from a place to the closest one with its own currency.
export async function currencyNear(id:string|undefined,currencies:Currency[],
  getPlace:(id:string)=>Promise<Place|null>,idOf:(title:string)=>string|undefined){
  const seen=new Set<string>();
  let ring=id?[id]:[];
  while(ring.length&&seen.size<60){
    for(const at of ring){
      const found=currencies.find(c=>c.nations.includes(at));
      if(found)return found;
      seen.add(at);
    }
    const next:string[]=[];
    for(const at of ring){
      const place=await getPlace(at);
      if(!place)continue;
      const linked=['settlement','location','region','nation'].flatMap(key=>[place.props[key]??[]].flat())
        .map(value=>idOf(linkTitle(String(value)).toLowerCase()));
      for(const near of [place.parent_id,...linked])if(near&&!seen.has(near)&&!next.includes(near))next.push(near);
    }
    ring=next;
  }
}
