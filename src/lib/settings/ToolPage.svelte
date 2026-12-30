<script lang="ts">
  // A built-in tool's page in Settings: its options, then its shortcut and anything it sets up elsewhere.
  import Icon from '../components/Icon.svelte';
  import {app} from '../store.svelte';
  import {CORE_MODULES} from '../modules/core';
  import {shortcut} from '../shortcuts.svelte';
  import {mapLook,type MapLook} from '../maps/cartography';
  import MapAppearance from '../maps/MapAppearance.svelte';
  import MapSample from '../maps/MapSample.svelte';
  import Group from './Group.svelte';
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
  const reads=$derived(['creatures','shops','compendium'].includes(id));
  $effect(()=>{if(reads)void compendium.load()});
  const keys=$derived(tool?shortcut('tool:'+tool):'');
  const go=(tab:string)=>app.go({name:'settings',tab});
  async function saveMaps(patch:Partial<MapLook>|null){
    const style=app.style;
    try{await app.setSetting('styleV1',{...style,cartography:patch?mapLook(style.cartography,{...patch,v:2}):mapLook()})}
    catch{app.notify('Could not save that setting.','error')}
  }
</script>
<h2 class="tool-title"><Icon name={module?.icon??'settings'} size={21}/>{module?.name}</h2>
<p class="lead">{module?.text}</p>
{#if id==='soundbar'}<SongFolders/>{/if}
<ToolRows {id}/>
{#if id==='soundbar'}<SongLevels/>{/if}
{#if id==='initiative'}<Conditions/>{/if}
{#if id==='cartography'}
  <Group title="Map appearance" text="These defaults apply to all world maps. To customise one map, open it and select Settings.">
  <div class="maps"><MapAppearance value={app.style.cartography} live={false} change={saveMaps}/><MapSample look={app.style.cartography}/></div>
  <button class="btn small restore" onclick={()=>saveMaps(null)}>Restore map defaults</button>
  </Group>
{/if}
<Group title="Additional settings">
{#if reads}
  <Row label="Your library" hint={compendium.starter?'You are using the free D&D rules. Choose the folder with your own compendium.json.gz or Rules folder to use those instead.':app.device.library??'Choose the folder with your compendium.json.gz.'}><button class="btn small" disabled={!canChoose()} onclick={chooseLibrary}>Choose folder</button></Row>
{/if}
{#if id==='cartography'}<Row label="World map grid" hint="Open a world map and select Settings to choose a square or hex grid."><button class="btn small" onclick={()=>{app.settingsOpen=null;app.go({name:'maps'})}}>Open Cartography</button></Row>{/if}
{#if id==='vtt'}<Row label="Battlemap settings" hint="Open a battlemap and select Settings to adjust its grid, party and scenery."><button class="btn small" onclick={()=>{app.settingsOpen=null;app.go({name:'table'})}}>Open the VTT</button></Row>{/if}
{#if id==='travel'}<Row label="Calendar" hint="Months, weekdays, moons and ages."><button class="btn small" onclick={()=>go('calendar')}>Calendar settings</button></Row>{/if}
{#if tool}<Row label="Keyboard shortcut" hint={keys?'Opens '+module!.name+' with '+keys+'.':'None set.'}><button class="btn small" onclick={()=>go('hotkeys')}>Change</button></Row>{/if}
{#if options.length}<Row label="Restore tool defaults" hint="Reset the options above. Shared options also change in other tools."><button class="btn small" disabled={!options.some(changed)} onclick={()=>saveOptions(options.filter(changed).map(o=>[o,usualOf(o)]))}>Restore</button></Row>{/if}
</Group>
{#if reads&&compendium.starter}
  <p class="credit">The free rules include material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode. Gamemaster changed its layout, not its wording.</p>
{/if}
<style>.tool-title{display:flex;align-items:center;gap:10px}.tool-title :global(svg){color:var(--accent)}.credit{margin-top:14px;font-size:12px;line-height:1.5;color:var(--ink-2);overflow-wrap:anywhere}.maps{display:grid;gap:18px;padding-top:8px;margin-bottom:14px}.restore{margin-bottom:14px}</style>
