<script lang="ts">
  import {onMount,untrack} from 'svelte';
  import {app} from '../store.svelte';
  import type {Template} from '../templates';
  import Icon from './Icon.svelte';

  let {initial, fixedKinds, cancel, saved}:{
    initial:Template;fixedKinds?:string[];cancel:()=>void;saved:(template:Template)=>void
  }=$props();
  let draft=$state<Template>(untrack(()=>$state.snapshot(initial)));
  let name:HTMLInputElement;
  let busy=$state(false),error=$state('');
  const type=$derived(app.typeById.get(draft.typeId));
  const kinds=$derived(fixedKinds??[...new Set([...(type?.subtypes??[]),draft.subtype??''].filter(Boolean))]);
  onMount(()=>name.focus());
  async function save(){
    if(!draft.name.trim()||busy||!type)return;
    busy=true;
    try{
      const template={...$state.snapshot(draft),id:draft.id||'mine-'+crypto.randomUUID(),custom:true,
        name:draft.name.trim(),description:draft.description.trim(),subtype:draft.subtype||undefined};
      await app.storeTemplate(template);
      saved(template);
    }catch{error='Could not save the template. Please try again.'}
    finally{busy=false}
  }
</script>

<form onsubmit={e=>{e.preventDefault();save()}}>
  <h2>{initial.id?'Edit':'New'} template</h2>
  <label>Template name<input class="input" required bind:this={name} bind:value={draft.name}/></label>
  <div class="pair">
    <label>Note type
      <select class="input" disabled={!!fixedKinds||!!initial.id} bind:value={draft.typeId} onchange={()=>draft.subtype=''}>
        {#each app.types as t}<option value={t.id}>{t.name}</option>{/each}
      </select>
    </label>
    {#if kinds.length}
      <label>Kind
        <select class="input" bind:value={draft.subtype}>
          {#if !fixedKinds}<option value="">Choose when creating a note</option>{/if}
          {#each kinds as k}<option value={k}>{k}</option>{/each}
        </select>
      </label>
    {/if}
  </div>
  <label>Description (optional)<input class="input" bind:value={draft.description}/></label>
  <label>Starting content
    <textarea class="input" rows="8" placeholder={'## Overview\n\n## Details'} bind:value={draft.body}></textarea>
    <small>Start each section with ## followed by its title. Add a prompt with %%? Your question %% on the next line.</small>
  </label>
  {#if error}<p role="alert">{error}</p>{/if}
  <footer>
    <button type="button" class="btn" disabled={busy} onclick={cancel}>Cancel</button>
    <button class="btn primary" disabled={!draft.name.trim()||busy}><Icon name="check" size={15}/>Save template</button>
  </footer>
</form>

<style>
  form{display:grid;gap:15px;width:min(100%,680px);margin:auto;padding:22px;overflow:auto;background:var(--bg-raised);color:var(--ink);font:14px var(--font-ui)}
  h2{font:600 26px var(--font-display);margin:0}
  label{display:grid;gap:6px;min-width:0}
  .pair{display:flex;gap:12px;flex-wrap:wrap}
  .pair label{flex:1 1 190px}
  .input{width:100%;min-width:0}
  textarea{resize:vertical;line-height:1.5;min-height:90px}
  small{color:var(--ink-2);line-height:1.5}
  footer{display:flex;gap:8px;justify-content:flex-end}
</style>
