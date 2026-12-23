import {app} from '../store.svelte';
import {api} from '../api';
import {standard,currencyNear,type Purse} from './currency';
import type {Shop} from './tableMath';

/** The coins a shop quotes: its own choice, then its location's, then the campaign default. */
export function shopCurrency(shop:()=>Shop|undefined){
  let local=$state<string>();
  const purse=$derived(app.settings.purseV1 as Purse|undefined);
  const all=$derived([standard,...purse?.currencies??[]]);
  const place=$derived.by(()=>{
    const s=shop();
    if(!s)return;
    if(s.page&&app.pageById.has(s.page))return s.page;
    const named=app.pageByTitle.get(s.name.trim().toLowerCase());
    return named?.subtype==='Shop'?named.id:undefined;
  });
  $effect(()=>{
    const start=place,currencies=purse?.currencies??[];
    void app.pages;
    if(!start||!currencies.length){local=undefined;return}
    let active=true;
    currencyNear(start,currencies,id=>api.getPage(id),title=>app.pageByTitle.get(title)?.id)
      .then(found=>{if(active)local=found?.id}).catch(()=>{if(active)local=undefined});
    return ()=>{active=false};
  });
  const automatic=$derived(all.find(c=>c.id===local)??all.find(c=>c.id===purse?.defaultId)??standard);
  const current=$derived(all.find(c=>c.id===shop()?.currency)??automatic);
  return {
    get all(){return all},
    get automatic(){return automatic},
    get current(){return current},
  };
}
