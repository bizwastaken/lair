// Open threads read from the notes, kept current while `watching` is true.
// Call it while a component is being set up: the Dashboard and the Threads panel share it.
import {app} from './store.svelte';
import {api} from './api';
import {cardTypeIds} from './seed';
import {isPartyMember} from './noteFolders';
import {collectThreads,type Source} from './threads';
import type {PartyDesk} from './party';

export function threadFeed(watching:()=>boolean=()=>true){
  let sources=$state.raw<Source[]>([]);
  let loaded=$state(false);
  let failed=$state(false);
  let again=$state(0);
  $effect(()=>{
    void again;
    void app.pages;
    void app.worldPath;
    if(!watching())return;
    let current=true;
    api.threadSources().then(data=>{
      if(current){sources=data;failed=false;loaded=true}
    }).catch(()=>{if(current)failed=true});
    return ()=>{current=false};
  });
  const ids=$derived(cardTypeIds(app.types));
  const members=$derived(new Set(app.pages.filter(p=>p.type_id===(ids.get('character')??'character')&&isPartyMember(p.subtype)).map(p=>p.id)));
  const threads=$derived(collectThreads(sources,app.pageById,ids,members,app.settings.partyDeskV1 as PartyDesk|undefined,app.calendar,app.today,true));
  return {
    get sources(){return sources},
    get threads(){return threads},
    get loaded(){return loaded},
    get failed(){return failed},
    retry:()=>{again++}
  };
}
