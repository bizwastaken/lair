<script lang="ts">
  import {app} from '../store.svelte';
  import {openBuilder} from '../toolkit.svelte';
  import {initiative} from './initiative.svelte';
  import {drawer} from './reference.svelte';
  import {compendium,type Entry} from './compendium.svelte';
  import Icon from '../components/Icon.svelte';
  let {entry,npc}:{entry:Entry;npc?:string}=$props();
  const edit=$derived(compendium.custom.some(e=>e.slug===entry.slug)?'Edit':'Edit a copy');
</script>
<button type="button" aria-label={edit} title={edit} onclick={()=>{drawer.close();openBuilder(entry.kind,entry.slug)}}><Icon name="pencil" size={13}/></button>
<button type="button" title="Add to initiative" aria-label="Add to initiative" onclick={()=>{initiative.sync();initiative.addCreature(npc?{...entry,name:npc}:entry);app.notify((npc||entry.name)+' added to initiative')}}><Icon name="plus" size={15}/></button>
<style>
 button{display:grid;place-items:center;background:none;color:var(--card-muted);width:23px;height:24px}
 button:hover{background:var(--card-tint);color:var(--card-red)}
</style>