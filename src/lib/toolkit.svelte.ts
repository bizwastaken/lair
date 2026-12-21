import {detached,focusPane,panes} from './panes.svelte';
export const tools = [
  {name:'Initiative',group:'Play',key:'I',icon:'swords'},
  {name:'Creatures',group:'Play',key:'B',icon:'skull'},
  {name:'Dice',group:'Play',key:'D',icon:'dices'},
  {name:'Currency',group:'Play',key:'C',icon:'coins'},
  {name:'Soundbar',group:'Play',key:'A',icon:'music'},
  {name:'Travel',group:'Play',key:'T',icon:'compass'},
  {name:'Sidekick',group:'Play',key:'S',icon:'feather'},
  {name:'Encounter Builder',group:'Preparation',key:'E',icon:'layers'},
  {name:'Shops',group:'Preparation',key:'H',icon:'store'},
  {name:'Statblock Builder',group:'Preparation',key:'K',icon:'scroll-text'},
  {name:'Compendium',group:'Reference',key:'L',icon:'book-open'},
  {name:'Rules',group:'Reference',key:'G',icon:'book-marked'},
  {name:'Templates',group:'Preparation',key:'Y',icon:'scroll-text'},
  {name:'Roll Tables',group:'Reference',key:'6',icon:'list-ordered'},
] as const;
export type Tool=typeof tools[number];
export const toolkit=$state<{sidekick:boolean; currencyTarget?:string; tableTarget?:string; templateFilter?:{typeId:string|null}; current?:Tool; editSlug?:string; shop?:string; encounter?:string; creature?:string}>({sidekick:false});

// Keep a builder mounted while its tab is in the background. Drafts belong to
// this campaign session and are never serialized as note IDs.
export const preparation=$state<Tool[]>([]);
export function preparationTabs(){return preparation.filter(t=>!detached[t.name])}
export function leavePreparation(){toolkit.current=undefined}
function activate(tool:Tool){
  if(!preparation.some(t=>t.name===tool.name))preparation.push(tool);
  toolkit.current=tool;
}
export const dock=$state({tracker:false,browser:false,hidden:false,query:'',tool:undefined as Tool|undefined});
export function wideTool(t:Tool){return t.group==='Preparation'||t.name==='Roll Tables'}
export function utility(){return dock.tool&&!detached[dock.tool.name]?dock.tool:undefined}
export function dockVisible(){
  return !dock.hidden && (!!utility()||(!detached.combat&&(dock.tracker||dock.browser)));
}
export function isOpen(name:Tool['name']){
  if(name==='Sidekick')return toolkit.sidekick;
  const combat=detached.combat||(!dock.hidden&&!utility());
  if(name==='Initiative')return combat&&dock.tracker;
  if(name==='Creatures')return combat&&dock.browser;
  return !!detached[name]||toolkit.current?.name===name||(!dock.hidden&&dock.tool?.name===name);
}
export function showTool(name:Tool['name']){
  if(name==='Sidekick'){toolkit.sidekick=true;return}
  if(name==='Roll Tables')toolkit.sidekick=false;
  if(name==='Initiative'||name==='Creatures'){
    if(name==='Initiative'){
      if(!dock.tracker&&!dock.browser){
        toolkit.creature=undefined;
        dock.query='';
        dock.browser=true;
      }
      dock.tracker=true;
    }else dock.browser=true;
    if(!focusPane('combat')){dock.tool=undefined;dock.hidden=false}
    return;
  }
  if(focusPane(name))return;
  const i=parked.findIndex(t=>t.name===name);
  if(i>=0){parkOrReturn(parked.splice(i,1)[0]);return}
  const tool=tools.find(t=>t.name===name)!;
  if(wideTool(tool))activate(tool);
  else {dock.tool=tool;dock.hidden=false}
}
// Returning a second window must never discard the active panel's draft.
export const parked=$state<Tool[]>([]);
export function parkOrReturn(tool:Tool){
  if(wideTool(tool)){activate(tool);return}
  const other=utility();
  if(other&&other.name!==tool.name&&!parked.some(t=>t.name===other.name))parked.push(other);
  dock.tool=tool;
  dock.hidden=false;
}
export function dismiss(name:Tool['name']){
  const t=tools.find(t=>t.name===name)!;
  if(detached[name])panes.get(name)?.reset();
  closeTool(t);
}
export function closeTool(tool:Tool){
  if(tool.name==='Sidekick'){toolkit.sidekick=false;return}
  if(wideTool(tool)){
    if(toolkit.current?.name===tool.name)leavePreparation();
    const idx=preparation.findIndex(t=>t.name===tool.name);
    if(idx>=0)preparation.splice(idx,1);
    return;
  }
  if(dock.tool?.name===tool.name)dock.tool=undefined;
  if(!dock.tool&&parked.length)parkOrReturn(parked.pop()!);
}
export function inspectCreature(slug:string){
  showTool('Creatures');
  dock.query='';
  toolkit.creature=slug;
}
export function toggleDock(){
  if(!utility()&&(!dock.tracker&&!dock.browser||detached.combat))showTool('Initiative');
  else dock.hidden=!dock.hidden;
}
export function closePane(name:'Creatures'|'Initiative'){
  if(name==='Creatures'){
    toolkit.creature=undefined;
    dock.query='';
    dock.browser=false;
  }else dock.tracker=false;
}
export function toggleTool(tool:Tool){
  if(!isOpen(tool.name)||detached[tool.name])showTool(tool.name);
  else if(wideTool(tool))leavePreparation();
  else if(tool.name==='Creatures'||tool.name==='Initiative'){
    if(!focusPane('combat'))closePane(tool.name);
  }else closeTool(tool);
}
