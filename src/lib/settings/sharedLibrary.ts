// Choosing the shared library folder, from Settings or from any tool that reads it.
import {api} from '../api';
import {app} from '../store.svelte';
import {compendium} from '../tools/compendium.svelte';
import {homebrew} from '../tools/homebrew.svelte';
import {library} from '../tools/library.svelte';

/** Folders are picked in the desktop app, not in the browser preview. */
export const canChoose=()=>api.backend==='sqlite';

/** Ask for a folder, open what is in it, and say what was found. */
export async function chooseLibrary(){
  const path=await api.pickFolder('Choose your shared library folder');
  if(!path)return;
  try{
    app.device=await api.setLibrary(path);
    if(app.worldPath)await homebrew.open(app.worldPath,app.settings);
    await Promise.all([compendium.load(true),library.load(true)]);
  }catch{app.notify('Could not open that folder.','error');return}
  const songs=library.files.filter(f=>f.kind==='audio').length;
  const count=(n:number,one:string)=>n?[n.toLocaleString()+' '+one+(n===1?'':'s')]:[];
  const found=[
    ...(compendium.starter||compendium.status!=='ready'?[]:['a compendium']),
    ...count(library.rules.length,'rule'),...count(songs,'sound')
  ];
  app.notify(found.length?'Found '+found.join(', ')+'.':'No supported files in that folder. The free starter rules remain active.');
}
