<script lang="ts">
  import {onMount} from 'svelte';
  import {api} from '../api';
  import {app} from '../store.svelte';
  import {movable} from '../floating.svelte';
  import {updates} from '../updates.svelte';
  import Icon from './Icon.svelte';

  let dialog:HTMLDialogElement;
  onMount(()=>dialog.showModal());
  function openPage(){
    void api.openReleases().catch(()=>app.notify('Open github.com/bizwastaken/lair/releases in your browser.'));
    updates.later();
  }
</script>

<dialog use:movable bind:this={dialog} aria-labelledby="update-title" oncancel={e=>{e.preventDefault();updates.later()}} onkeydown={e=>e.stopPropagation()}>
  <header><Icon name="arrow-down-to-line" size={20}/><h2 id="update-title">An update is ready</h2></header>
  <p>{updates.found?.title} is newer than your copy.</p>
  {#if updates.canInstall}
    <p>Gamemaster will download the update, back up the open campaign, then close and open again. Your old copy is kept beside the new one.</p>
  {:else}
    <p>Download it from GitHub, close Gamemaster, then replace your copy with the new one.</p>
  {/if}
  <p class="state" role="status">{updates.installing?'Downloading the update. Gamemaster will restart by itself.':updates.error}</p>
  <footer>
    <button class="btn" disabled={updates.installing} onclick={()=>updates.later()}>Later</button>
    {#if !updates.canInstall||updates.error}<button class="btn" class:primary={!updates.canInstall} disabled={updates.installing} onclick={openPage}>Open download page</button>{/if}
    {#if updates.canInstall}<button class="btn primary" disabled={updates.installing} onclick={()=>updates.install()}>{updates.installing?'Updating…':updates.error?'Try again':'Update now'}</button>{/if}
  </footer>
</dialog>

<style>
  dialog{padding:18px 22px;margin:auto;width:min(440px,94vw);color:var(--ink);background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  dialog::backdrop{background:color-mix(in srgb,var(--binding,var(--ink)) 50%,transparent)}
  header{display:flex;align-items:center;gap:10px;margin-bottom:12px;color:var(--accent)}
  h2{margin:0;font:600 26px/1.15 var(--font-display);color:var(--ink)}
  p{margin:0 0 8px;font:14px/1.5 var(--font-ui);color:var(--ink-2)}
  .state:empty{display:none}
  .state{color:var(--ink)}
  footer{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:16px}
</style>
