// What each Wayfarer character carries, read into plain rows. Kept free of app state so it can be tested.
export type Coins=Partial<Record<Coin,number>>;
export const COINS=['pp','gp','ep','sp','cp'] as const;
export type Coin=typeof COINS[number];
/** One line of a character's equipment, as the website stores it. */
export interface WebItem {item?:string;name?:string;qty?:number;equipped?:boolean;attuned?:boolean;id?:string;in?:string;/** Its place on the sheet. */at?:number}
export interface BagItem {/** How the sheet names it, to say which one to change. */key:string;at:number;name:string;/** Compendium entry, for catalogue items. */slug?:string;qty:number;equipped:boolean;attuned:boolean;/** The container it is in. */within?:string}
/** One change to send. Coins are amounts to add or take, so a player's own spending is kept. */
export type BagChange={action:'add';name:string;item?:string;qty:number}|{action:'quantity';index:number;item:string;from:number;to:number}|{action:'coins';coins:Coins};
export interface Bag {items:BagItem[];coins:Coins}

const count=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>0?x:0;
const slugOf=(item?:string)=>/^\[\[(.+)\]\]$/.exec(item??'')?.[1];
/** A readable name when the compendium doesn't have the item: "x_item_silver-key" is "Silver key". */
export function slugName(slug:string){
  const words=(slug.split('/').pop()??slug).split('_').pop()!.replace(/-+/g,' ').trim();
  return words?words[0].toUpperCase()+words.slice(1):slug;
}
export function readBag(raw:{items?:WebItem[];coins?:Record<string,unknown>},known:(slug:string)=>string|undefined=()=>undefined):Bag{
  const list=(Array.isArray(raw.items)?raw.items:[]).filter(i=>i&&typeof i==='object');
  const nameOf=(i:WebItem)=>{const slug=slugOf(i.item);return i.name||(slug?known(slug)??slugName(slug):i.item)||'Unnamed item'};
  const items=list.map((i,n)=>{
    const holder=i.in!=null?list.find(c=>c!==i&&c.id===i.in):undefined;
    return {key:i.item??i.name??'',at:i.at??n,name:nameOf(i),slug:slugOf(i.item),qty:typeof i.qty==='number'&&Number.isFinite(i.qty)?i.qty:1,equipped:!!i.equipped,attuned:!!i.attuned,...holder&&{within:nameOf(holder)}};
  });
  items.sort((a,b)=>Number(b.equipped)-Number(a.equipped)||a.name.localeCompare(b.name));
  return {items,coins:Object.fromEntries(COINS.flatMap(c=>count(raw.coins?.[c])?[[c,count(raw.coins![c])]]:[]))};
}
/** What to add or take to get from one purse to another. */
export const coinChange=(from:Coins,to:Coins):Coins=>Object.fromEntries(COINS.flatMap(c=>{const n=(to[c]??0)-(from[c]??0);return n?[[c,n]]:[]}));
export const addCoins=(all:Coins[]):Coins=>Object.fromEntries(COINS.flatMap(c=>{const n=all.reduce((sum,x)=>sum+(x[c]??0),0);return n?[[c,n]]:[]}));
export const coinText=(coins:Coins)=>COINS.filter(c=>coins[c]).map(c=>coins[c]!.toLocaleString()+' '+c).join(' · ');
