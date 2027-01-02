export const coins=[
  ['PP','Platinum',1000],['GP','Gold',100],['EP','Electrum',50],['SP','Silver',10],['CP','Copper',1]
] as const;
export function change(copper:number,electrum=false){
  let left=Math.floor(copper);
  const parts:string[]=[];
  for(const [code,,rate] of coins){
    if(code==='EP'&&!electrum)continue;
    const count=Math.floor(left/rate);
    if(count)parts.push(count.toLocaleString()+' '+code);
    left%=rate;
  }
  return parts.join(' · ')||'0 CP';
}
export function marketPrice(copper:number){
  const gp=Math.floor(copper/100);
  return gp?gp.toLocaleString()+' GP'+(copper%100?' · '+change(copper%100):''):change(copper);
}
export function splitPurse(amounts:Record<string,number>,size:number){
  const copper=coins.reduce((v,[code,,rate])=>v+(amounts[code]||0)*rate,0);
  const n=Math.max(1,Math.trunc(size)||1);
  return {copper,each:Math.floor(copper/n),remainder:copper%n};
}

// The 2024 encounter budgets used by the vault, indexed by character level.
const budgets=[[0,0,0],[50,75,100],[100,150,200],[150,225,400],[250,375,500],[500,750,1100],[600,1000,1400],
  [750,1300,1700],[1000,1700,2100],[1300,2000,2600],[1600,2300,3100],[1900,2900,4100],[2200,3700,4700],
  [2600,4200,5400],[2900,4900,6200],[3300,5400,7800],[3800,6100,9800],[4500,7200,11700],[5000,8700,14200],
  [5500,10700,17200],[6400,13200,22000]];
const awards=[10,200,450,700,1100,1800,2300,2900,3900,5000,5900,7200,8400,10000,11500,13000,15000,
  18000,20000,22000,25000,33000,41000,50000,62000,75000,90000,105000,120000,135000,155000];
export function award(cr:string){
  if(!cr?.trim())return 0;
  const value=cr.includes('/')?1/Number(cr.split('/')[1]):Number(cr);
  return value===.125?25:value===.25?50:value===.5?100:awards[value]??0;
}
export function budget(levels:number[],xp:number){
  const [low,moderate,high]=[0,1,2].map(i=>levels.reduce((n,l)=>n+(budgets[l]?.[i]??0),0));
  return {low,moderate,high,label:!high?'Add a party':!xp?'No foes':xp<=low?'Low':xp<=moderate?'Moderate':xp<=high?'High':'Over budget'};
}
// A budget made from levels alone matches a party with the same levels in any order.
export function sameLevels(a:number[],b:number[]){
  const sort=(list:number[])=>[...list].sort((x,y)=>x-y).join();
  return sort(a)===sort(b);
}
export interface Encounter {id:string;name:string;levels:number[];memberIds?:string[];foes:{slug:string;count:number;version?:string;side?:'ally'}[]}

/** An encounter still being put together, saved or not. */
export interface EncounterDraft {id:string;name:string;q:string;levels:string;foes:Encounter['foes'];selected?:string[];ranks:Record<string,number>}

export interface ShopPricing {percent:number; attitude?:number; haggle?:number}
export function pricePercent(shop:ShopPricing,haggle=shop.haggle??0){
  return Math.max(1,shop.percent+(shop.attitude??0)+haggle);
}
// The compendium quotes gold. Round only once, at the copper piece.
export function asking(gold:number,shop:ShopPricing,haggle?:number){
  return Math.max(1,Math.round(gold*pricePercent(shop,haggle)));
}

export interface StockLine {slug:string;qty:number;name?:string;baseCp?:number;variation?:number}
export interface Sale {id:string;at:number;name:string;price:number;line:StockLine}
export interface Shop extends ShopPricing {
  /** Newest first. */
  sales?:Sale[];
  id:string;name:string;kind:string;detail?:string;keeper?:string;page?:string;
  /** Currency id for displayed prices. Unset follows the shop's location. */
  currency?:string;till:number;stock:StockLine[];
}

export function sellOne(shop:Shop,line:StockLine,price:number,name:string,id:string,at:number){
  if(!price||!line.qty)return;
  line.qty--;shop.till+=price;
  shop.sales=[{id,at,name,price,line:{...line,qty:0}},...shop.sales??[]].slice(0,500);
}
// Return the item to its row, or bring the row back if it has been removed since.
export function reverseSale(shop:Shop,id:string){
  const sale=shop.sales?.find(s=>s.id===id);
  if(!sale)return;
  const row=shop.stock.find(r=>r.slug===sale.line.slug);
  if(row)row.qty++;
  else shop.stock.push({...sale.line,qty:1});
  shop.till-=sale.price;
  shop.sales=shop.sales!.filter(s=>s.id!==id);
}

// Bare prices are gold, while saved overrides and transactions are whole copper.
export function copper(value:unknown):number|undefined{
  const text=String(value??'').trim().toUpperCase();
  let total=0;
  if(/^\d+(?:\.\d+)?$/.test(text))total=Number(text)*100;
  else{
    const rest=text.replace(/(\d+(?:\.\d+)?)\s*(PP|GP|EP|SP|CP)/g,(_,qty,unit)=>{
      total+=Number(qty)*coins.find(([code])=>unit===code)![2];
      return '';
    });
    if(rest.trim())return;
  }
  const cp=Math.round(total);
  return cp>0&&cp<=100_000_000?cp:undefined;
}
export function basePrice(line:StockLine,cost:unknown){
  return line.baseCp??copper(cost);
}
export function stockPrice(line:StockLine,cost:unknown,shop:ShopPricing,haggle?:number){
  const cp=basePrice(line,cost);
  if(!cp)return 0;
  return Math.max(1,Math.round(cp*(100+(line.variation??0))*pricePercent(shop,haggle)/10000));
}
export function priceText(cp:number){
  return [Math.floor(cp/100),Math.floor(cp%100/10),cp%10].map((n,i)=>n?n+[' gp',' sp',' cp'][i]:'').filter(Boolean).join(' ');
}

export function shopCatalogue(text:string){
  const rows=[];
  const seen=new Set<string>();
  for(const line of text.split(/\r?\n/)){
    if(!/^\s*[-*]\s+/.test(line))continue;
    const [name,price,limit,extra]=line.replace(/^\s*[-*]\s+/,'').split('·').map(v=>v.trim());
    const baseCp=copper(price);
    const max=Number(limit);
    const key=name.toLowerCase();
    if(!name||!baseCp||!Number.isInteger(max)||max<1||max>999||extra!==undefined||seen.has(key))return [];
    rows.push({name,baseCp,max});
    seen.add(key);
  }
  return rows;
}
