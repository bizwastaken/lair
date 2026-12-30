<script lang="ts">
  import {onMount,untrack} from 'svelte';
  import {movable} from '../floating.svelte';
  import {naming} from '../naming.svelte';
  import {app} from '../store.svelte';
  import Icon from './Icon.svelte';

  let {request}:{request:NonNullable<typeof naming.open>}=$props();
  // The answer outlives the question on screen.
  const {kind,icon,rename,suggestion='',note,self,answer}=untrack(()=>request);
  let dialog:HTMLDialogElement;
  let input:HTMLInputElement;
  let name=$state(suggestion);
  const taken=$derived(note?app.pages.find(p=>p.id!==self&&p.title.trim().toLowerCase()===name.trim().toLowerCase()):undefined);
  onMount(()=>{
    dialog.showModal();
    input.focus();
    input.select();
    // Closing the window it was asked in is a cancel too.
    return ()=>answer(null);
  });
</script>

<dialog use:movable bind:this={dialog} aria-labelledby="name-title" oncancel={e=>{e.preventDefault();answer(null)}}
  onkeydown={e=>e.stopPropagation()} onclick={e=>{if(e.target===dialog)answer(null)}}>
  <form onsubmit={e=>{e.preventDefault();if(name.trim())answer(name)}}>
    <header>
      {#if icon}<Icon name={icon} size={20}/>{/if}
      <h2 id="name-title">{request.save?'Save':rename?'Rename':'New'} {kind}</h2>
    </header>
    <label for="new-name">Name</label>
    <input id="new-name" class="input" bind:this={input} bind:value={name} autocomplete="off" aria-describedby={taken?'name-taken':undefined}/>
    {#if taken}<p id="name-taken" role="status">You already have a note called {taken.title}. Links to that name can only open one of them.</p>{/if}
    <footer>
      <button type="button" class="btn" onclick={()=>answer(null)}>Cancel</button>
      <button class="btn primary" disabled={!name.trim()}>{rename||request.save?'Save':'Create'}</button>
    </footer>
  </form>
</dialog>

<style>
  dialog{padding:0;margin:auto;width:min(420px,94vw);color:var(--ink);background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  dialog::backdrop{background:color-mix(in srgb,var(--binding,var(--ink)) 50%,transparent)}
  form{padding:18px 22px}
  header{display:flex;align-items:center;gap:10px;margin-bottom:14px;color:var(--accent)}
  h2{margin:0;min-width:0;font:600 26px/1.15 var(--font-display);color:var(--ink);overflow-wrap:anywhere}
  label{display:block;margin-bottom:5px;font:600 13px var(--font-ui);color:var(--ink-2)}
  input{width:100%;font-size:16px}
  p{margin:8px 0 0;font:13px/1.45 var(--font-ui);color:var(--ink-2)}
  footer{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}
</style>
