// Everyone in the campaign, kept current while `watching` is true.
// Call it while a component is being set up, like threadFeed.
import {app} from './store.svelte';
import {api,type FactRow} from './api';
import {cardTypeIds} from './seed';
import {collectPeople,placeFolders} from './people';

export function peopleFeed(watching:()=>boolean=()=>true){
  let rows=$state.raw<FactRow[]>([]);
  let ready=$state(false);
  $effect(()=>{
    void app.pages;
    void app.worldPath;
    if(!watching())return;
    let current=true;
    // Names and kinds still work without the facts, so a failed read is not worth a message.
    api.noteFacts().then(data=>{if(current)rows=data}).catch(()=>{}).finally(()=>{if(current)ready=true});
    return ()=>{current=false};
  });
  const ids=$derived(cardTypeIds(app.types));
  const people=$derived(collectPeople(app.pages,rows,ids.get('character')??'character',ids.get('location')??'location'));
  const places=$derived(app.pages.filter(p=>p.type_id===(ids.get('location')??'location')));
  const tree=$derived(placeFolders(people,places));
  /** `ready` is false until the facts have been read once. */
  return {get tree(){return tree},get places(){return places},get people(){return people},get ready(){return ready}};
}
