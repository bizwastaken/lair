import {weathers,type Weather} from '../../modules/vtt/light.ts';
import type {Encounter} from './tableMath';
import type {Mix} from './soundMix';

export interface Plan {
  id:string; name:string; battle:string; battleName?:string; encounter:string; mix:string; weather:Weather|''; art:string;
}
export const newPlan=():Plan=>({id:'',name:'',battle:'',encounter:'',mix:'',weather:'',art:''});
export const configured=(p:Plan)=>Boolean(p.battle||p.encounter||p.mix||p.weather||p.art);
export function sceneSummary(p:Plan,encounters:Encounter[]){
  return [p.battle&&(p.battleName||'Battlemap'),p.weather&&weathers[p.weather],
    p.encounter&&(encounters.find(e=>e.id===p.encounter)?.name??'Missing encounter'),p.mix,p.art&&'Artwork'].filter(Boolean).join(' · ');
}

// Validate the whole selection before touching a running game.
export function resolvePlan(p:Plan,battles:{id:string}[],encounters:Encounter[],mixes:Mix[],on:(id:string)=>boolean){
  if(!configured(p))throw Error('Choose at least one scene element.');
  if((p.battle||p.weather||p.art)&&!on('vtt'))throw Error('Enable VTT in Modules or remove the VTT options.');
  if(p.encounter&&(!on('initiative')||!on('encounters')))throw Error('Enable Initiative and Encounter Builder in Modules to load this encounter.');
  if(p.mix&&!on('soundbar'))throw Error('Enable Soundbar in Modules to play this set list.');
  if(p.battle&&!battles.some(b=>b.id===p.battle))throw Error('Battlemap missing. Edit the scene to choose another map.');
  const encounter=encounters.find(e=>e.id===p.encounter);
  if(p.encounter&&!encounter?.foes.length)throw Error('Encounter missing or empty. Edit the scene to choose another encounter.');
  const mix=mixes.find(m=>m.name===p.mix);
  if(p.mix&&!mix)throw Error('Set list missing. Edit the scene to choose another set list.');
  if(p.weather&&!Object.hasOwn(weathers,p.weather))throw Error('Choose a valid weather effect.');
  return {encounter,mix};
}
