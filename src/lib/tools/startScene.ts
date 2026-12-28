import {app} from '../store.svelte';
import {api} from '../api';
import {showTool} from '../toolkit.svelte';
import {initiative} from './initiative.svelte';
import {library} from './library.svelte';
import {compendium} from './compendium.svelte';
import {type Mix,prepareMix} from './soundMix';
import {resolvePlan,type Plan} from './scenePlan';
import {sceneWeather} from './sceneWeather.svelte';
import {tv} from '../../modules/vtt/tv.svelte';
import type {Encounter} from './tableMath';

let starting=false;
export function encounterBusy(){
  return initiative.combat.started||initiative.combat.list.some(c=>c.side==='foe');
}

/** Launch only the selected tools. Loading an encounter does not roll initiative or start turns. */
export async function startScene(p:Plan,active:()=>boolean){
  if(starting)throw Error('Another scene is starting.');
  starting=true;
  const world=app.worldPath;
  const live=()=>world&&world===app.worldPath&&active()&&app.moduleOn('scenes');
  try{
    const battles=p.battle||p.weather?await api.listBattlemaps():[];
    if(!live())return;
    const {mix,encounter}=resolvePlan(p,battles,(app.settings.encountersV1 as Encounter[])??[],
      (app.settings.soundMixes as Mix[])??[],id=>app.moduleOn(id));
    if(p.art){
      const image=new Image();
      image.src=app.asset(p.art);
      await image.decode().catch(()=>{throw Error('Artwork unavailable. Choose another picture or start without artwork.')});
    }
    if(!live())return;
    // The library and compendium may already be loading in another pane.
    await Promise.all([mix&&library.load(),encounter&&compendium.load()]);
    if(!world||!live())return;
    if(mix&&library.status==='loading'||encounter&&compendium.status==='loading')throw Error('Resources are still loading. Try starting the scene again in a moment.');
    const play=mix&&prepareMix(mix);
    const foes=encounter?.foes.map(f=>{
      const entry=compendium.bySlug(f.slug);
      if(!entry)throw Error('Creature unavailable. Check the saved encounter in Encounter Builder.');
      return {entry,count:f.count};
    });
    if(foes&&encounterBusy())throw Error('Initiative already has an encounter. Finish it or start without the encounter.');
    if(p.battle)await app.setSetting('tableMap',p.battle);
    if(!live())return;
    if(foes&&encounter){
      await initiative.addEncounter(foes,false,encounter.memberIds,encounter.memberIds?encounter.levels:undefined,encounter.name);
      if(world!==app.worldPath)return;
      showTool('Initiative');
    }
    play?.();
    if(p.art)tv.push({kind:'picture',src:app.asset(p.art),title:p.name});
    if(p.battle||p.weather){
      const id=p.battle||battles.find(b=>b.id===app.settings.tableMap)?.id||'blank';
      sceneWeather.next=p.weather?{world,key:'battle.'+id,weather:p.weather}:undefined;
      app.go({name:'table'});
    }
    app.notify('Scene started — '+p.name);
  }finally{starting=false}
}
