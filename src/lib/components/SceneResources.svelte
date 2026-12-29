<script lang="ts">
  import type {Page} from '../types';
  import Icon from './Icon.svelte';
  let {page,locked,touch}:{page:Page;locked:boolean;touch:()=>void}=$props();
  const fields=[{key:'_sceneEncounter',label:'Encounter',icon:'swords',hint:'Who is here and what starts the encounter?'},{key:'_sceneTreasure',label:'Treasure',icon:'gem',hint:'What can the party find or earn?'}];
  let active=$state('');
</script>
{#if !locked||fields.some(f=>page.props[f.key])}
  <div class="resources">
    {#each fields as f}
      {#if !locked||page.props[f.key]}
        <button class="btn small" class:chosen={active===f.key} aria-expanded={active===f.key} onclick={()=>active=active===f.key?'':f.key}>
          <Icon name={f.icon} size={14}/>{f.label}
          {#if String(page.props[f.key]??'').trim()}<i></i>{/if}
        </button>
      {/if}
    {/each}
  </div>
  {#each fields as f}
    {#if active===f.key}
      <textarea class="input" aria-label={f.label+' notes'} readonly={locked} rows="3" placeholder={f.hint} value={String(page.props[f.key]??'')} oninput={e=>{page.props[f.key]=e.currentTarget.value;touch()}}></textarea>
    {/if}
  {/each}
{/if}
<style>
  .resources{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
  .chosen{color:var(--accent);border-color:var(--accent)}
  i{width:6px;height:6px;border-radius:50%;background:var(--accent)}
  textarea{width:100%;resize:vertical;margin-bottom:12px}
</style>
