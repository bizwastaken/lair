<script lang="ts">
  // Wayfarer sync as a pop-up over the tracker. The panel inside holds everything else.
  import {movable} from '../floating.svelte';
  import {onMount} from 'svelte';
  import {app} from '../store.svelte';
  import WayfarerPanel from './WayfarerPanel.svelte';
  import {wayfarer} from './wayfarer.svelte';
  import {initiative,type Combat} from './initiative.svelte';
  let {combat,close}:{combat:Combat;close:()=>void}=$props();
  let dialog:HTMLDialogElement;
  // Settings can be a window of its own, so the module can be switched off while this is open.
  $effect(()=>{if(!app.moduleOn('wayfarer'))dialog.close()});
  onMount(()=>{
    dialog.showModal();
    wayfarer.open++;
    // The list was on screen here, so don't ask again straight away.
    return ()=>{wayfarer.open--;initiative.askLater()};
  });
</script>
<dialog use:movable bind:this={dialog} aria-label="Wayfarer sync" onclose={close} onclick={e=>{if(e.target===dialog)dialog.close()}}>
  <WayfarerPanel {combat} close={()=>dialog.close()}/>
</dialog>
<style>
  dialog{width:min(460px,94vw);max-height:none;margin:auto;padding:0;border:0;border-radius:var(--radius);background:transparent;color:var(--ink);box-shadow:var(--shadow)}
  dialog::backdrop{background:rgb(20 12 7 / .48)}
  dialog :global(.wayfarer){max-height:min(620px,86dvh);padding:18px;gap:13px;font-size:14px}
</style>
