<script lang="ts">
  // A built-in tool's page in Settings: its options, then its shortcut and anything it sets up elsewhere.
  import {app} from '../store.svelte';
  import {CORE_MODULES} from '../modules/core';
  import {showTool,toolkit} from '../toolkit.svelte';
  import {shortcut} from '../shortcuts.svelte';
  import {mapLook,type MapLook} from '../maps/cartography';
  import MapAppearance from '../maps/MapAppearance.svelte';
  import MapSample from '../maps/MapSample.svelte';
  import Row from './Row.svelte';
  import Conditions from './Conditions.svelte';
  import SongFolders from './SongFolders.svelte';
  import SongLevels from './SongLevels.svelte';
  import ToolRows from './ToolRows.svelte';
  import {canChoose,chooseLibrary} from './sharedLibrary';
  import {compendium} from '../tools/compendium.svelte';
  import {optionsOn} from './options';
  import {changed,saveOptions,usualOf} from './optionStore.svelte';
  let {id}:{id:string}=$props();
  const module=$derived(CORE_MODULES.find(m=>m.id===id));
  const options=$derived(optionsOn('core:'+id));
  const tool=$derived(module?.tools?.[0]);
  const reads=$derived(['creatures','encounters','shops','compendium','spells','items','rules'].includes(id));
  $effect(()=>{if(reads)void compendium.load()});
  const keys=$derived(tool?shortcut('tool:'+tool):'');
  const go=(tab:string)=>app.go({name:'settings',tab});
  async function saveMaps(patch:Partial<MapLook>|null){
    const style=app.style;
    try{await app.setSetting('styleV1',{...style,cartography:patch?mapLook(style.cartography,{...patch,v:2}):mapLook()})}
    catch{app.notify('Could not save that setting.','error')}
  }
  function open(before?:()=>void){before?.();app.settingsOpen=null;showTool(tool!)}
</script>
<h2>{module?.name}</h2>
<p class="lead">{module?.text}</p>
{#if id==='soundbar'}<SongFolders/>{/if}
<ToolRows {id}/>
{#if id==='soundbar'}<SongLevels/>{/if}
{#if id==='initiative'}<Conditions/>{/if}
{#if id==='cartography'}
  <h3>How maps look</h3>
  <p class="lead">For every world map. Each map can still have its own look, from the map itself.</p>
  <div class="maps"><MapAppearance value={app.style.cartography} live={false} change={saveMaps}/><MapSample look={app.style.cartography}/></div>
  <button class="btn small" onclick={()=>saveMaps(null)}>Restore map defaults</button>
{/if}
<h3>More</h3>
{#if reads}
  <Row label="Your library" hint={compendium.starter?'You are using the free D&D rules. Choose the folder with your own compendium.json.gz or Rules folder to use those instead.':app.device.library??'Choose the folder with your compendium.json.gz.'}><button class="btn small" disabled={!canChoose()} onclick={chooseLibrary}>Choose folder</button></Row>
{/if}
{#if id==='currency'}<Row label="Your currencies" hint="Coins for each nation, and the one this campaign uses."><button class="btn small" onclick={()=>open(()=>toolkit.currencies=true)}>Edit currencies</button></Row>{/if}
{#if id==='vtt'}<Row label="Settings for one battlemap" hint="The grid, fog, light, weather and player screen are under Settings in the VTT."><button class="btn small" onclick={()=>{app.settingsOpen=null;app.go({name:'table'})}}>Open the VTT</button></Row>{/if}
{#if id==='travel'||id==='timeline'}<Row label="Calendar" hint="Months, weekdays, moons and ages."><button class="btn small" onclick={()=>go('calendar')}>Calendar settings</button></Row>{/if}
{#if id==='templates'}<Row label="Note types" hint="The properties and icon each kind of note starts with."><button class="btn small" onclick={()=>go('types')}>Edit note types</button></Row>{/if}
{#if tool}<Row label="Keyboard shortcut" hint={keys?'Opens '+module!.name+' with '+keys+'.':'None set.'}><button class="btn small" onclick={()=>go('hotkeys')}>Change</button></Row>{/if}
<Row label="Reset these options" hint="Puts this page back to how it came."><button class="btn small" disabled={!options.some(changed)} onclick={()=>saveOptions(options.filter(changed).map(o=>[o,usualOf(o)]))}>Reset</button></Row>
{#if reads&&compendium.starter}
  <p class="credit">The free rules include material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode. Gamemaster changed its layout, not its wording.</p>
{/if}
<style>.credit{margin-top:14px;font-size:12px;line-height:1.5;color:var(--ink-2);overflow-wrap:anywhere}.maps{display:grid;gap:18px;margin-bottom:14px}</style>
