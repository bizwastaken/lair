import {itemPicture} from './itemArt.js';
import type {Entry} from './compendium.svelte';
import {words} from './referenceFormat.ts';
const drawn=new Map<string,string>();
/** Items, weapons and armour have a picture. */
export const pictured=(e:Entry)=>e.kind==='item'||e.kind==='weapon'||e.kind==='armor';
export function itemIcon(e:Entry):string{
  const type=words(e.data.type)||e.kind,base=words(e.data.base_item),key=[e.name,type,base].join('|');
  let svg=drawn.get(key);
  if(!svg)drawn.set(key,svg=itemPicture(e.name,type,base) as string);
  return svg;
}
