// Where each simple option is read from and saved. Most are Prefs. The rest already had a setting of
// their own, and stay in it so a tool's own controls and Settings always agree.
import {app} from '../store.svelte';
import {prefDefaults,prefLimits} from '../prefs';
import {readTable,tableDefaults,tableLimits} from '../../modules/vtt/tablePrefs';
import type {Purse} from '../tools/currency';
import type {Option} from './options';

type Values=Record<string,unknown>;
type Limits=Record<string,readonly [number,number,number]>;
interface Store {setting:string;read:()=>Values;usual:Values;limits?:Limits;/** The whole setting, with the change in it. */ write:(patch:Values)=>unknown}
const stores={
  prefs:{setting:'prefsV1',read:()=>app.prefs as unknown as Values,usual:prefDefaults as unknown as Values,limits:prefLimits,write:patch=>({...app.prefs,...patch})},
  table:{setting:'vttV1',read:()=>readTable(app.settings.vttV1) as unknown as Values,usual:tableDefaults as unknown as Values,limits:tableLimits,write:patch=>({...readTable(app.settings.vttV1),...patch})},
  purse:{setting:'purseV1',read:()=>({electrum:(app.settings.purseV1 as Purse|undefined)?.electrum??false}),usual:{electrum:false},write:patch=>({amounts:{},...app.settings.purseV1 as Purse|undefined,...patch})},
  world:{setting:'initiativeTogether',read:()=>({initiativeTogether:app.settings.initiativeTogether!==false}),usual:{initiativeTogether:true},write:patch=>patch.initiativeTogether}
} satisfies Record<string,Store>;
export type StoreName=keyof typeof stores;
const storeOf=(o:Option):Store=>stores[o.store??'prefs'];

export const readOption=(o:Option)=>storeOf(o).read()[o.key];
export const usualOf=(o:Option)=>storeOf(o).usual[o.key];
export const limitsOf=(o:Option)=>storeOf(o).limits?.[o.key];
export const changed=(o:Option)=>JSON.stringify(readOption(o))!==JSON.stringify(usualOf(o));

/** Save any number of options, with one write to each setting. */
export async function saveOptions(changes:[Option,unknown][]){
  for(const name of Object.keys(stores) as StoreName[]){
    const mine=changes.filter(([o])=>(o.store??'prefs')===name);
    if(!mine.length)continue;
    const {setting,write}=stores[name] as Store,world=app.worldPath,before=$state.snapshot(app.settings[setting]);
    try{await app.setSetting(setting,$state.snapshot(write(Object.fromEntries(mine.map(([o,v])=>[o.key,v])))))}
    catch{
      if(app.worldPath===world)app.settings[setting]=before;
      app.notify('Could not save that setting.','error');
      return;
    }
  }
}
