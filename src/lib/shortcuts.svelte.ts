// Every shortcut that can be changed in Settings › Keyboard shortcuts. App.svelte runs them by id.
import {app} from './store.svelte';
import {comboLabel,withCustom,type Hotkey} from './hotkeys';
import {moduleForView} from './modules/core';
import {community} from './modules/community.svelte';
import {tools,toolOn} from './toolkit.svelte';

const VIEWS=[['home','Dashboard'],['boards','Boards'],['maps','Cartography'],['timeline','Timeline'],['graph','Webs'],['','Roll Tables'],['table','VTT'],['quests','Quest Journal']] as const;
export const isMac=navigator.platform.includes('Mac');

export function hotkeys():Hotkey[]{
  const viewOn=(view:string)=>{const m=moduleForView(view);return !m||app.moduleOn(m.id)};
  return withCustom([
    {id:'app:search',label:'Search and recent notes',group:'General',combo:'Mod+KeyK'},
    {id:'app:settings',label:'Settings',group:'General',combo:'Mod+Comma'},
    {id:'app:shortcuts',label:'Shortcut list',group:'General',combo:'Mod+Slash'},
    {id:'note:new',label:'Create a card or open a view',group:'General',combo:'Alt+KeyN'},
    {id:'nav:back',label:'Back',group:'General',combo:'Alt+ArrowLeft'},
    {id:'nav:forward',label:'Forward',group:'General',combo:'Alt+ArrowRight'},
    {id:'sidebar:left',label:'Show or hide notes sidebar',group:'General',combo:'Alt+KeyF'},
    {id:'sidebar:right',label:'Show or hide right sidebar',group:'General',combo:'Alt+KeyJ'},
    {id:'size:up',label:'Make everything larger',group:'General',combo:'Mod+Equal'},
    {id:'size:down',label:'Make everything smaller',group:'General',combo:'Mod+Minus'},
    {id:'size:auto',label:'Automatic size',group:'General',combo:'Mod+Digit0'},
    {id:'sound:stop',label:'Stop all sound',group:'General',combo:'Alt+KeyM'},
    ...VIEWS.flatMap(([view,label],i)=>view&&viewOn(view)?[{id:'view:'+view,label,group:'Screens',combo:'Alt+Digit'+(i+1)}]:[]),
    ...tools.filter(t=>toolOn(t.name)).map(t=>({id:'tool:'+t.name,label:t.name==='Creatures'?'Creature Pane':t.name,group:'Tools',
      combo:'Alt+'+(t.key==='6'?'Digit6':'Key'+t.key)})),
    ...community.commands().map(c=>({id:c.key,label:`${c.module}: ${c.name}`,group:'Community modules',combo:''}))
  ],app.prefs.hotkeys);
}
/** The shortcut for an action, ready to show, or '' when it has none. */
export function shortcut(id:string){
  const combo=hotkeys().find(k=>k.id===id)?.combo;
  return combo?comboLabel(combo,isMac):'';
}
/** A title with its shortcut in brackets. */
export function hinted(label:string,id:string){
  const keys=shortcut(id);
  return keys?`${label} (${keys})`:label;
}
