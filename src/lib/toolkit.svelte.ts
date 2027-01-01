import {activeTab,destination,restoreTabs,type DockTab,type Slot} from './dockLayout';
import {detached,focusPane,panes} from './panes.svelte';
import {app} from './store.svelte';
import {reorder} from './noteTabs';
import {moduleForTool} from './modules/core';
export const tools = [
  {name:'Initiative',group:'Play',key:'I',icon:'swords'},
  {name:'Creatures',group:'Play',key:'B',icon:'skull'},
  {name:'Dice',group:'Play',key:'D',icon:'dices'},
  {name:'Currency',group:'Play',key:'C',icon:'coins'},
  {name:'Soundbar',group:'Play',key:'A',icon:'music'},
  {name:'Travel',group:'Play',key:'T',icon:'compass'},
  {name:'Sidekick',group:'Play',key:'S',icon:'feather'},
  {name:'Threads',group:'Play',key:'O',icon:'message-square'},
  {name:'Encounter Builder',group:'Preparation',key:'E',icon:'layers'},
  {name:'Handouts',group:'Preparation',key:'',icon:'scroll-text'},
  {name:'Shops',group:'Preparation',key:'H',icon:'store'},
  {name:'Statblock Builder',group:'Preparation',key:'K',icon:'scroll-text'},
  {name:'Item Builder',group:'Preparation',key:'',icon:'gem'},
  {name:'Spell Builder',group:'Preparation',key:'',icon:'wand-sparkles'},
  {name:'Compendium',group:'Reference',key:'L',icon:'book-open'},
  {name:'Party Inventory',group:'Play',key:'W',icon:'box'},
  {name:'Spell Search',group:'Reference',key:'P',icon:'wand-sparkles'},
  {name:'Item Search',group:'Reference',key:'X',icon:'gem'},
  {name:'Rules',group:'Reference',key:'G',icon:'book-marked'},
  {name:'Templates',group:'Preparation',key:'Y',icon:'file-text'},
  {name:'Roll Tables',group:'Reference',key:'6',icon:'list-ordered'},
] as const;
/** The page behind Customise in Sidekick. It opens from Sidekick, so the module lists leave it out. */
export const sidekickPage={name:'Customise Sidekick',group:'Preparation',key:'',icon:'sliders-horizontal'} as const;
export type Tool=typeof tools[number]|typeof sidekickPage|{name:string;group:'Modules';key:'';icon:string;module:string;page?:boolean};
/** Panels added by running community modules. */
export const moduleTools=$state<Extract<Tool,{module:string}>[]>([]);
/** Every tool that is switched on, core first. */
export function availableTools():Tool[]{return [...tools.filter(t=>toolOn(t.name)),...moduleTools]}
export function toolOn(name:string){
  const core=moduleForTool(name);
  return !core||app.moduleOn(core.id);
}
export function findTool(name:string):Tool|undefined{return [...tools,sidekickPage].find(t=>t.name===name)??moduleTools.find(t=>t.name===name)}
export const toolkit=$state<{sidekick:boolean; /** Id of the button to open in Customise. */ sidekickButton?:string; currencyTarget?:string; tableTarget?:string; /** Open that table ready to edit. */ tableEdit?:boolean; templateFilter?:{typeId:string|null}; current?:Tool; editSlug?:string; itemDraft?:string; spellDraft?:string; shop?:string; handout?:string; encounter?:string; creature?:string}>({sidekick:false});

// Keep a builder mounted while its tab is in the background. Drafts belong to
// this campaign session and are never serialized as note IDs.
export const preparation=$state<Tool[]>([]);
export function preparationTabs(){return preparation.filter(t=>!detached[t.name]&&!inDock(t))}
export function leavePreparation(){toolkit.current=undefined}
function activate(tool:Tool){
  if(!preparation.some(t=>t.name===tool.name))preparation.push(tool);
  toolkit.current=tool;
}
/** Page modules open as a tab of their own. The rest are tools, which open beside the page. */
export function wideTool(t:Tool){return t.group==='Preparation'||t.name==='Roll Tables'||'page' in t&&!!t.page}
export function sidebarTools(){return availableTools().filter(t=>t.name!=='Sidekick')}
export function inDock(tool:Tool){return dock.tabs.some(t=>t.name===tool.name)}
export function workspace(tool:Tool){
  dock.tabs=dock.tabs.filter(t=>t.name!==tool.name);
  rememberPins();
  activate(tool);
}
const pinKey='gm-sidebar-pins-v1';
const orderKey='gm-sidebar-order-v1';
function readOrder():string[]{
  try{const saved=JSON.parse(localStorage.getItem(orderKey)??'[]');return Array.isArray(saved)?saved.filter(n=>typeof n==='string'):[]}
  catch{return []}
}
/** Sidebar tabs in the order the DM dragged them into. Tools they never moved follow in the usual order. */
export function sidebarOrder():Tool[]{
  const place=(t:Tool)=>{const i=dock.order.indexOf(t.name);return i<0?dock.order.length:i};
  return sidebarTools().sort((a,b)=>place(a)-place(b));
}
export function orderTool(name:string,before:string|null){
  dock.order=reorder(sidebarOrder().map(t=>t.name),name,before);
  localStorage.setItem(orderKey,JSON.stringify(dock.order));
}
export function orderPreparation(name:string,before:string|null){
  const names=reorder(preparation.map(t=>t.name),name,before);
  preparation.sort((a,b)=>names.indexOf(a.name)-names.indexOf(b.name));
}
export const dock=$state({order:readOrder(),tabs:[] as DockTab[],hidden:false,query:''});
export function resetDock(){
  dock.query='';
  dock.tabs=restoreTabs(localStorage.getItem(pinKey),sidebarTools().map(t=>t.name));
  preparation.splice(0,preparation.length,...sidebarTools().filter(t=>wideTool(t)&&inDock(t)));
  dock.hidden=localStorage.getItem('gm-sidebar-hidden')==='true';
}
function rememberPins(){
  localStorage.setItem(pinKey,JSON.stringify(dock.tabs.filter(t=>t.pinned)));
}
export function pinTab(name:string){
  const tab=dock.tabs.find(t=>t.name===name);
  if(tab){tab.pinned=!tab.pinned;rememberPins()}
}
export function active(slot:Slot){return activeTab(dock.tabs.filter(t=>toolOn(t.name)),slot,detached)}
export function dockVisible(){
  return !dock.hidden && !!(active('top')||active('bottom'));
}
export function isOpen(name:Tool['name']){
  if(name==='Sidekick')return toolkit.sidekick;
  return !!detached[name]||toolkit.current?.name===name||(!dock.hidden&&
    (active('top')?.name===name||active('bottom')?.name===name));
}
export function placeTool(tool:Tool,slot?:Slot){
  if(wideTool(tool)){
    if(!slot&&!inDock(tool)){activate(tool);return}
    if(!preparation.some(t=>t.name===tool.name))preparation.push(tool);
    if(toolkit.current?.name===tool.name)leavePreparation();
  }
  const target=slot??destination(dock.tabs,tool.name);
  const old=dock.tabs.find(t=>t.name===tool.name);
  dock.tabs=[...dock.tabs.filter(t=>t!==old),{name:tool.name,slot:target,pinned:old?.pinned??false}];
  dock.hidden=false;
  if(old?.pinned)rememberPins();
}
export function showTool(name:Tool['name']){
  const tool=findTool(name);
  if(!tool)return;
  if(!toolOn(name)){app.moduleIsOff(moduleForTool(name)!.name);return}
  if(name==='Sidekick'){toolkit.sidekick=true;return}
  if(name==='Roll Tables'||name===sidekickPage.name)toolkit.sidekick=false;
  if(!focusPane(name))placeTool(tool);
}
export function dismiss(name:Tool['name']){
  const t=findTool(name);
  if(!t)return;
  if(detached[name])panes.get(name)?.reset();
  closeTool(t);
}
export function closeTool(tool:Tool){
  if(tool.name==='Sidekick'){toolkit.sidekick=false;return}
  if(wideTool(tool)){
    if(toolkit.current?.name===tool.name)leavePreparation();
    const idx=preparation.findIndex(t=>t.name===tool.name);
    if(idx>=0)preparation.splice(idx,1);
    if(!inDock(tool))return;
  }
  if(tool.name==='Creatures'){toolkit.creature=undefined;dock.query=''}
  dock.tabs=dock.tabs.filter(t=>t.name!==tool.name);
  rememberPins();
}
/** Each builder can stay open in its own tab. Only target the requested draft. */
export function openBuilder(kind:string,slug=''){
  if(kind==='monster'){
    toolkit.editSlug=slug;
    showTool('Statblock Builder');
  }else if(kind==='spell'){
    toolkit.spellDraft=slug;
    showTool('Spell Builder');
  }else{
    toolkit.itemDraft=slug;
    showTool('Item Builder');
  }
}
export function inspectCreature(slug:string){
  showTool('Creatures');
  dock.query='';
  toolkit.creature=slug;
}
export function toggleDock(){
  if(!active('top')&&!active('bottom')){
    const available=sidebarTools().find(t=>!detached[t.name]);
    if(available)showTool(available.name);
  }else dock.hidden=!dock.hidden;
}
export function toggleTool(tool:Tool){
  if(!isOpen(tool.name)||detached[tool.name])showTool(tool.name);
  else if(wideTool(tool)&&!inDock(tool))leavePreparation();
  else if(dock.tabs.some(t=>t.name===tool.name&&t.pinned))dock.hidden=true;
  else closeTool(tool);
}

