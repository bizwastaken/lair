<script lang="ts">
  // A note tab in a window of its own. The editor is made inside that window, because a
  // text editor can't be moved between windows while it is running.
  import {onMount} from 'svelte';
  import {app} from '../store.svelte';
  import {detached,noteKey,panes} from '../panes.svelte';
  import WindowPane from './WindowPane.svelte';
  import PageScreen from './PageScreen.svelte';
  let {id,at}:{id:string;at?:{x:number;y:number}}=$props();
  // svelte-ignore state_referenced_locally
  const key=noteKey(id);
  onMount(()=>{
    panes.get(key)?.toggle(at);
    if(!detached[key])app.dockNote(id);
  });
</script>
<WindowPane id={key} title={(app.pageById.get(id)?.title||'Untitled')+' (note)'} width={760} onreturn={()=>app.dockNote(id)}>
  {#if detached[key]}<main class="main split-pane"><PageScreen {id} secondary popped/></main>{/if}
</WindowPane>
<style>
  main{flex:1;min-height:0;min-width:0;overflow-y:auto;position:relative;background:var(--bg-note)}
</style>
