import {shopCatalogue} from './tableMath.ts';
import shopTables from './shopTables.json' with {type:'json'};
import sidekickTables from './sidekickTables.json' with {type:'json'};
import stock from './stockTables.json' with {type:'json'};
import {parseTables,sources,type Source,type Table} from './rollTables.ts';
import type {PageSummary} from '../types';

export const tableKey='sidekickTablesV1';
export type Edits=Record<string,string>;
// Standalone prompts for campaign play, independent of the Sidekick buttons.
const defaults:Edits={...stock,...shopTables,...sidekickTables,
  'Dungeons/Signs of a Trap': '- A crescent of bare stone interrupts the moss.\n- Copper wire glints below the latch.\n- Only the middle steps have dust on them.\n- Shattered arrows lie behind the door.\n- A boot print ends at the edge of a flagstone.\n- Two holes face each other at ankle height.',
  'Dungeons/Behind the Door': '- A flooded stair descends into a cold green glow.\n- A pack of kobolds argues over a map.\n- A bronze bell swings silently above a pit.\n- A wounded scout holds a lantern under a cloak.\n- A stone face asks for the name of the last visitor.\n- An abandoned forge is still warm.',
  'Settlements/Market Day': '- The town crier auctions a key to an unknown door.\n- Every stall has sold out of salt.\n- A tailor recognises the embroidery on a traveller’s cloak.\n- The watch tests each coin with a magnet.\n- Pigeons gather around one covered basket.\n- A spice merchant offers a reward for a runaway mimic.',
  'Settlements/Guild Favours': '- Witness a midnight exchange.\n- Bring a missing apprentice home.\n- Deliver a sealed ledger across the river.\n- Identify a forged maker’s mark.\n- Find the owner of an unclaimed shipment.\n- Escort a cart through a rival guild’s district.',
  'Wilderness/Campsites': '- A sheltered ledge above a waterfall.\n- A dry hollow beneath interlocking roots.\n- An abandoned tollhouse with a barred cellar.\n- A circle of stones warm to the touch.\n- A shepherd’s hut with fresh rushes on the floor.\n- A beached boat large enough to sleep beneath.',
  'Wilderness/Night Watch': '- A stag watches from the treeline.\n- The sound of marching passes along an empty road.\n- The fire burns blue for a heartbeat.\n- A distant lantern answers each flash of lightning.\n- A fox drops a silver spoon beside the sentry.\n- Something enormous settles down to sleep nearby.'
};
export function catalogFor(pages:PageSummary[], edits:Edits={}):Source[]{
  // Campaign notes belong to this world, including setting-specific tables.
  // Keep unrelated vault packs out unless the page is an actual roll table.
  const entries:Source[]=sources(pages.filter(p=>/^roll table$/i.test(p.subtype)||
    !/(brewing|obojima|lantern row|nakudama|penguinfolk|axolotl|corruption|\bdara\b|spirit encounters|places spirit|spirit twists)/i.test(p.obsidian_path??'')),[]);
  const paths=new Set(entries.map(s=>(s.folder+'/'+s.name).toLowerCase()));
  for(const path of new Set([...Object.keys(defaults),...Object.keys(edits)])){
    const i=path.lastIndexOf('/');
    if(i<1||paths.has(path.toLowerCase()))continue;
    entries.push({key:'pack:'+path,folder:path.slice(0,i),name:path.slice(i+1),body:edits[path]??defaults[path],original:defaults[path],edited:Object.hasOwn(edits,path)});
  }
  return entries.sort((a,b)=>Number(b.folder==='Generators')-Number(a.folder==='Generators')||a.folder.localeCompare(b.folder)||a.name.localeCompare(b.name));
}
export function checkTable(text:string,source:Source,all:Source[]){
  if(source.folder==='Shops'&&!shopCatalogue(text).length)
    return 'Use unique lines like “- Rope · 1 gp · 5” with a price and maximum quantity from 1 to 999.';
  const sections=parseTables(text);
  if(!sections.length)return 'Enter at least one list or dice table.';
  const seen=new Set<string>();
  for(const t of sections){
    if(t.error)return t.error;
    if(seen.has(t.name.toLowerCase()))return 'Give each section a different heading.';
    seen.add(t.name.toLowerCase());
  }
  // Validate links in both directions so renaming a heading cannot break another table.
  const byName=new Map<string,Source[]>();
  const tables=new Map<string,Table[]>();
  for(const s of all){
    for(const k of [s.name,s.folder+'/'+s.name]){
      const name=k.toLowerCase();
      byName.set(name,[...byName.get(name)??[],s]);
    }
    if(s.key===source.key)tables.set(s.key,sections);
    else if(s.body)tables.set(s.key,parseTables(s.body));
  }
  const visited=new Set<string>();
  function visit(s:Source,t:Table,chain:string[]):string{
    const id=s.key+'#'+t.name;
    if(chain.includes(id))return 'Circular reference through '+s.name+'.';
    if(visited.has(id))return '';
    for(const row of t.rows)for(const m of row.text.matchAll(/\x60table:\s*([^\x60]+)\x60/gi)){
      const [key,section]=m[1].toLowerCase().split('#').map(v=>v.trim());
      const matches=byName.get(key)??[];
      const near=matches.filter(other=>other.folder===s.folder);
      const candidates=near.length?near:matches;
      if(candidates.length!==1)return s.name+' needs a unique table named '+m[1]+'.';
      const target=candidates[0],items=tables.get(target.key);
      if(!items)continue;
      const sub=section?items.find(it=>it.name.toLowerCase()===section):items[0];
      if(!sub)return s.name+' references a missing section in '+m[1]+'.';
      const issue=visit(target,sub,[...chain,id]);
      if(issue)return issue;
    }
    visited.add(id);
    return '';
  }
  for(const s of all)for(const t of tables.get(s.key)??[]){
    const issue=visit(s,t,[]);
    if(issue)return issue;
  }
  return '';
}
