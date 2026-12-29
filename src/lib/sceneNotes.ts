import {app} from './store.svelte';
import type {Page} from './types';
import {steps,scenes,leadsTo,sceneWords,readScene,writeScene,isLeads} from './oneShot';
import {mapKey,emptyMap,cleanMap,type SceneMap} from './sceneMap';
import type {Plan} from './tools/scenePlan';

export function sceneMap(id:string){
  const stored=app.settings[mapKey(id)] as SceneMap|undefined;
  return stored&&cleanMap(stored,key=>app.pageById.get(key)?.parent_id===id);
}

export function scenePlans(){
  return (app.settings.sessionScenesV1 as Record<string,Plan[]>|undefined)??{};
}

// A session owns its own notes. Snapshot the previous recap so editing the
// opening never changes the record of what happened in an earlier session.
async function lastRecap(page:Page){
  if(page.subtype==='One-shot')return '';
  const sessions=app.pages.filter(p=>p.type_id===page.type_id&&p.id!==page.id&&
    p.subtype!=='One-shot'&&app.settings[mapKey(p.id)]).sort((a,b)=>b.updated-a.updated);
  let previous:Page|undefined;
  for(const p of sessions){
    const other=await app.readNote(p.id);
    if(other&&other.created<=page.created&&(!previous||other.created>previous.created))previous=other;
  }
  const id=previous&&sceneMap(previous.id)?.finish;
  return id?(await app.readNote(id))?.body??'':'';
}

export async function createSceneNote(page:Page,name:string,body:string,world:string|null){
  if(world!==app.worldPath||!app.pageById.has(page.id))throw Error('Session closed');
  let title=name;
  for(let n=2;app.pageByTitle.has(title.toLowerCase());n++)title=name+' '+n;
  const note=await app.savePage({type_id:page.type_id,subtype:'Scene',parent_id:page.id,title,body,props:{}});
  return note.id;
}

export async function withRecaps(page:Page,map:SceneMap,world:string|null){
  const start=map.start||await createSceneNote(page,page.title+' · Last session',await lastRecap(page),world);
  const finish=map.finish||await createSceneNote(page,page.title+' · Recap','',world);
  return {...map,start,finish};
}

export function outlineSteps(page:Page){
  const groups=steps(page.body);
  // Older campaign sessions stored named launchers without an outline.
  if(!groups.length)return (scenePlans()[page.id]??[]).map(({name},at)=>[{name,at,number:String(at+1),alt:false}]);
  return groups;
}

// Import is explicit and leaves the source outline intact.
export async function importOutline(page:Page,world:string|null){
  const map=emptyMap(),parts=scenes(page.body),groups=outlineSteps(page),ids:string[]=[];
  const copied:Record<string,Plan[]>={};
  for(const group of groups){
    const column:string[]=[];
    for(const stop of group){
      const text=parts[stop.at]?.text??'';
      const facts=readScene(text).facts.filter(f=>!isLeads(f)&&f.text.trim());
      const name=stop.name||'Scene '+stop.number;
      const id=await createSceneNote(page,name,writeScene(facts,sceneWords(text)),world);
      ids[stop.at]=id;
      column.push(id);
      const plans=parts.length?scenePlans()[page.id]?.filter(p=>p.name.trim().toLowerCase()===name.toLowerCase()):scenePlans()[page.id]?.slice(stop.at,stop.at+1);
      if(plans?.length)copied[id]=plans;
    }
    map.steps.push(column);
  }
  for(const stop of groups.flat()){
    const next=leadsTo(page.body,stop.at);
    if(next.chosen)for(const target of next.stops)map.routes.push([ids[stop.at],ids[target.at]]);
  }
  if(world!==app.worldPath)throw Error('Session closed');
  if(Object.keys(copied).length)await app.setSetting('sessionScenesV1',{...scenePlans(),...copied});
  return map;
}
