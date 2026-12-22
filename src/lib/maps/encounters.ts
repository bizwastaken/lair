// What the maps roll: weather, encounters and finds from the DM's own tables. Results only, never written scenes.
import {parseTables,quickRoll,type Source} from '../tools/rollTables.ts';
import {compose} from '../tools/widgetRolls.ts';

type Read=Parameters<typeof quickRoll>[3];
type Roller=Parameters<typeof quickRoll>[4];
const headings=(catalog:Source[],name:string)=>{
  const body=catalog.find(s=>s.folder==='Generators'&&s.name===name)?.body;
  return body?parseTables(body).map(t=>t.name):[];
};
const own=(s:Source)=>!!s.pageId||!!s.edited&&s.original===undefined;
/** What a territory can roll on: the encounter lands, then any table the DM made. */
export function encounterChoices(catalog:Source[]){
  return {lands:headings(catalog,'Encounter'),own:catalog.filter(own).map(s=>({key:s.key,name:s.name}))};
}
export const climates=(catalog:Source[])=>headings(catalog,'Weather');

const capital=(s:string)=>s.replace(/^(\W*)([a-z])/,(_,lead,c)=>lead+c.toUpperCase());
export async function rollEncounter(choice:string|undefined,catalog:Source[],read:Read,roll:Roller):Promise<string>{
  const mine=catalog.find(s=>own(s)&&s.key===choice);
  if(mine)return (await compose(mine,'',catalog,read,roll)).text;
  const lands=headings(catalog,'Encounter');
  const land=choice&&lands.includes(choice)?choice:lands.includes('Wilds')?'Wilds':lands[0]??'';
  return capital((await quickRoll('Encounter',land,catalog,read,roll)).text.replace(/ · (?=[a-z])/g,', '));
}
export async function rollWeather(climate:string,catalog:Source[],read:Read,roll:Roller):Promise<string>{
  const known=climates(catalog);
  return (await quickRoll('Weather',known.length&&!known.includes(climate)?known[0]:climate,catalog,read,roll)).text.replace(/ · (.)/g,(_,c)=>', '+c.toLowerCase());
}
const wilds:Record<string,string[]>={Road:['Road or Pass'],Coast:['Coast'],Underground:['Cave']};
/** Something to find in the wilds: a name for the pin and one line about it. */
export async function rollFind(land:string|undefined,catalog:Source[],read:Read,roll:Roller):Promise<{name:string;text:string}>{
  const source=catalog.find(s=>s.folder==='Generators'&&s.name==='Wilds');
  if(!source)throw new Error('The Wilds table is missing.');
  const kinds=(wilds[land??'']??[]).filter(k=>headings(catalog,'Wilds').includes(k));
  const hit=await compose(source,kinds[0]??'',catalog,read,roll);
  const name=hit.parts?.Name??hit.name;
  return {name,text:hit.text.split('\n').filter(l=>l!==name).join(' ')};
}
