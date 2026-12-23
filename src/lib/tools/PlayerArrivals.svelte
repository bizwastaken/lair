<script lang="ts">
  // Players who came across from Wayfarer and have no note yet. The DM attaches one, makes one or leaves it for later.
  import {movable} from '../floating.svelte';
  import {onMount} from 'svelte';
  import {initiative} from './initiative.svelte';
  import PlayerNotes from './PlayerNotes.svelte';
  import Icon from '../components/Icon.svelte';
  let dialog:HTMLDialogElement;
  onMount(()=>dialog.showModal());
</script>
<dialog use:movable bind:this={dialog} aria-label="Players from Wayfarer" onclose={()=>initiative.askLater()}>
  <header>
    <img src="/wayfarer-logo.png" alt="" width="34" height="34"/>
    <h3>Players from Wayfarer</h3>
    <button class="btn icon ghost" title="Not now" aria-label="Not now" onclick={()=>dialog.close()}><Icon name="x" size={14}/></button>
  </header>
  <PlayerNotes ids={initiative.unanswered} later={()=>dialog.close()}/>
</dialog>
<style>
  dialog{width:min(460px,94vw);max-height:min(620px,86dvh);overflow:auto;margin:auto;padding:18px;border:1px solid var(--line-strong);border-top:3px solid var(--accent);border-radius:var(--radius);background:var(--bg-note);color:var(--ink-2);font-size:14px;box-shadow:var(--shadow)}
  dialog[open]{display:grid;gap:13px}
  dialog :global(section){padding-bottom:0;border-bottom:0}
  dialog::backdrop{background:rgb(20 12 7 / .48)}
  header{display:flex;align-items:center;gap:9px}
  h3{flex:1;margin:0;font:600 20px/1.1 var(--font-display);color:var(--h1)}
  img{border-radius:var(--radius-sm)}
</style>
