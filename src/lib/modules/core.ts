// Core modules: the built-in tools and screens a DM can switch off per campaign
// (setting `modulesOff`). Switching one off hides it and never deletes its data.
// Extras (`extra`) start switched off in every campaign, until the DM adds them (setting `modulesOn`).
// Parts that other tools rely on have `core` and are always on.
import {modulesWithout,type Kind} from '../books.ts';
export interface CoreModule {
  id:string; name:string; icon:string; text:string; group:'Table'|'Preparation'|'World'|'Reference';
  /** Tool names in toolkit.svelte.ts and view names in store.svelte.ts that belong to it. */
  tools?:string[]; views?:string[]; options?:boolean;
  /** Why it can't be switched off. */ core?:string;
  /** Other tools with buttons that open it. */ usedBy?:string;
  /** Not part of the standard app: off until the DM switches it on. */ extra?:boolean;
}
export const CORE_MODULES:CoreModule[]=[
  {id:'initiative',name:'Initiative',icon:'swords',group:'Table',tools:['Initiative'],options:true,text:'Track turns, hit points and conditions.'},
  {id:'creatures',name:'Creature Pane',icon:'skull',group:'Table',tools:['Creatures'],options:true,text:'Show statblocks beside the fight and follow the current turn.'},
  {id:'vtt',name:'VTT',icon:'swords',group:'Table',views:['table'],options:true,text:'Battle maps with walls and fog, and the player screen for a TV.'},
  {id:'dice',name:'Dice',icon:'dices',group:'Table',tools:['Dice'],text:'Roll any dice and keep a log.'},
  {id:'soundbar',name:'Soundbar',icon:'music',group:'Table',tools:['Soundbar'],options:true,text:'Play music and ambience from any folder.'},
  {id:'travel',name:'Travel',icon:'compass',group:'Table',tools:['Travel'],options:true,text:'Work out pace and travel time, and roll weather.'},
  {id:'timer',name:'Timer',icon:'hourglass',group:'Table',text:'Count down turns, breaks and rituals on the Dashboard.'},
  {id:'currency',name:'Currency',icon:'coins',group:'Table',tools:['Currency'],text:'Convert between the coins of each nation.'},
  {id:'sidekick',name:'Sidekick',icon:'feather',group:'Table',tools:['Sidekick','Customise Sidekick'],text:'Roll names, people and places from your tables, with a DM Screen.'},
  {id:'threads',name:'Threads',icon:'message-square',group:'Table',tools:['Threads'],options:true,text:'Follow what is still open: jobs, promises, tasks and loose ends. Each can hold who gave it, a reward and steps.'},
  {id:'wayfarer',name:'Wayfarer',icon:'globe',group:'Table',tools:['Party Inventory'],extra:true,text:'Connect to your campaign on the Wayfarer website to bring in players, their initiative rolls and their inventories. Connect from the light on the Dashboard.'},
  {id:'scenes',name:'Scenes',icon:'clapperboard',group:'Preparation',text:'Prepare and start scenes from Session Notes with a battlemap, encounter, sound, weather or artwork.'},
  {id:'encounters',name:'Encounter Builder',icon:'layers',group:'Preparation',tools:['Encounter Builder'],usedBy:'Initiative',text:'Balance fights against your party.'},
  {id:'statblocks',name:'Library builders',icon:'scroll-text',group:'Preparation',tools:['Statblock Builder','Item Builder','Spell Builder'],core:'The Library uses these tools to create and edit entries',options:true,text:'Build creature statblocks, items and spells for all campaigns.'},
  {id:'handouts',name:'Handouts',icon:'scroll-text',group:'Preparation',tools:['Handouts'],text:'Create letters, notices and other documents for your players.'},
  {id:'shops',name:'Shops',icon:'store',group:'Preparation',tools:['Shops'],options:true,text:'Stock shops and record sales.'},
  {id:'templates',name:'Templates',icon:'file-text',group:'Preparation',tools:['Templates'],core:'New notes start here',text:'Start notes from a layout.'},
  {id:'notepad',name:'Notepad',icon:'feather',group:'Preparation',views:['notepad'],text:'A page for quick ideas, with rolls, tasks and other sections you can add.'},
  {id:'cartography',name:'Cartography',icon:'map',group:'World',views:['maps','map'],options:true,text:'World maps with pins, routes and territories.'},
  {id:'timeline',name:'Timeline',icon:'chart-gantt',group:'World',views:['timeline'],text:'See dated notes in order on your calendar.'},
  {id:'webs',name:'Webs',icon:'network',group:'World',views:['graph'],text:'Family trees, diplomacy and the note graph.'},
  {id:'boards',name:'Boards',icon:'shapes',group:'World',views:['boards','board'],options:true,text:'Freeform canvases for cards and pictures.'},
  {id:'compendium',name:'Compendium',icon:'book-open',group:'Reference',tools:['Compendium'],options:true,text:'Browse the shared Library and manage your homebrew.'},
  {id:'spells',name:'Spell Search',icon:'wand-sparkles',group:'Reference',tools:['Spell Search'],text:'Find a spell by name, level, class or what it does.'},
  {id:'items',name:'Item Search',icon:'gem',group:'Reference',tools:['Item Search'],text:'Find an item by name, kind, rarity or what it does.'},
  {id:'rules',name:'Rules Glossary',icon:'book-marked',group:'Reference',tools:['Rules'],text:'Search conditions and rules at the table.'},
  {id:'tables',name:'Roll Tables',icon:'list-ordered',group:'Reference',tools:['Roll Tables'],core:'Sidekick and Shops roll on these',text:'Keep and roll on your own tables.'},
  {id:'previews',name:'Hover previews',icon:'eye',group:'Reference',text:'Show a short preview when you point at a link.'},
  {id:'history',name:'Note history',icon:'history',group:'Reference',text:'Show the button for old versions and deleted notes. Versions are kept either way.'}
];
/** The switched-off modules: the DM's own choice, or what this kind of book starts without, and any extra not added. */
export const availableIn=(id:string,kind:Kind)=>id!=='cartography'||kind!=='oneshot';
export function readOff(value:unknown,kind:Kind='campaign',added?:unknown):string[]{
  const off=Array.isArray(value)?value:modulesWithout(kind),on=Array.isArray(added)?added:[];
  return CORE_MODULES.filter(m=>!availableIn(m.id,kind)||(m.extra?!on.includes(m.id):!m.core&&off.includes(m.id))).map(m=>m.id);
}
/** The setting to save for one switch. Extras keep their own list, so a campaign made before them starts without them. */
export function switched(id:string,on:boolean,off:string[],added:unknown):{key:'modulesOn'|'modulesOff';value:string[]}{
  const list=(ids:string[],keep:boolean)=>[...ids.filter(m=>m!==id),...keep?[id]:[]];
  if(CORE_MODULES.find(m=>m.id===id)?.extra)return {key:'modulesOn',value:list(Array.isArray(added)?added:[],on)};
  return {key:'modulesOff',value:list(off.filter(m=>!CORE_MODULES.find(c=>c.id===m)?.extra),!on)};
}
export const moduleForTool=(name:string)=>CORE_MODULES.find(m=>m.tools?.includes(name));
export const moduleForView=(name:string)=>CORE_MODULES.find(m=>m.views?.includes(name));
