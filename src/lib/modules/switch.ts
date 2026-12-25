// Switching a built-in module on or off, from Settings and from the Modules panel.
import {app} from '../store.svelte';
import {dismiss,dock,findTool,isOpen} from '../toolkit.svelte';
import {detached,panes} from '../panes.svelte';
import {sound} from '../tools/audio.svelte';
import {wayfarer} from '../tools/wayfarer.svelte';
import {moduleForView,type CoreModule} from './core';
export async function switchModule(m:CoreModule,on:boolean){
  if(m.core)return;
  try{await app.setModule(m.id,on)}
  catch{return app.notify('Could not save that change.','error')}
  if(on){
    if(m.id==='wayfarer')app.notify('Wayfarer is on. To connect, click the light at the right of the Dashboard’s banner.');
    return;
  }
  // Put away anything it has open. Its data stays in the campaign.
  for(const name of m.tools??[])if(isOpen(name)||dock.tabs.some(t=>t.name===name)||detached[name])if(findTool(name))dismiss(name);
  if(m.id==='vtt'&&detached.vtt)panes.get('vtt')?.reset();
  if(m.id==='soundbar')sound.stopAll();
  if(m.id==='wayfarer')wayfarer.reset();
  if(moduleForView(app.view.name)?.id===m.id)app.go({name:'home'});
}
