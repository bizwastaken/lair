<script lang="ts">
  // Named relationships between pages (ally, rival, family...), shown on both pages.
  import { app } from '../store.svelte';
  import { api } from '../api';
  import { describeRelation } from '../connections';
  import { cardTypeIds } from '../seed';
  import type { Relation } from '../types';
  import Icon from './Icon.svelte';
  import RelationForm from './RelationForm.svelte';

  let { pageId, relations = $bindable([]) }: { pageId: string; relations?: Relation[] } = $props();

  const ATTITUDES = [
    { id: 'ally', label: 'Ally', color: '#9cc28a' },
    { id: 'friendly', label: 'Friendly', color: '#b9d6a0' },
    { id: 'family', label: 'Family', color: '#d6b56d' },
    { id: 'neutral', label: 'Neutral', color: '#a9a596' },
    { id: 'rival', label: 'Rival', color: '#e0a86f' },
    { id: 'hostile', label: 'Hostile', color: '#e08b7a' },
  ];
  const att = (id: string) => ATTITUDES.find((a) => a.id === id) ?? ATTITUDES[3];

  let adding = $state(false);
  let filtering=$state('');
  let expanded=$state(false);
  const many=$derived(relations.length>6);
  const matches=$derived(!many||!filtering.trim()?relations:relations.filter(r=>{
    const other=app.pageById.get(r.a===pageId?r.b:r.a);
    if(!other)return false;
    const role=describeRelation(r,kind(pageId),kind(other.id),r.b===pageId).text;
    return [other.title,r.attitude,role].join(' ').toLowerCase().includes(filtering.trim().toLowerCase());
  }));
  const kinds=$derived(new Map([...cardTypeIds(app.types)].map(([key,id])=>[id,key])));
  const kind=(id:string)=>kinds.get(app.pageById.get(id)?.type_id??'')??'';

  async function remove(id: string) {
    try{await api.deleteRelation(id)}catch{return app.notify('Could not remove the relationship.','error')}
    relations = relations.filter((r) => r.id !== id);
    app.relationVersion++;
  }
</script>

<section class="panel glass">
  <div class="head">
    {#if many}
      <button class="toggle" aria-expanded={expanded} onclick={()=>expanded=!expanded}>
        <Icon name={expanded?'chevron-down':'chevron-right'} size={14}/>Manage relationships ({relations.length})
      </button>
    {:else}<span class="label">Relationships</span>{/if}
    <button class="btn icon sm" title="Add relationship" onclick={() => (adding = !adding)}><Icon name={adding ? 'x' : 'plus'} size={13} /></button>
  </div>

  {#if !many||expanded}
    {#if many}<input class="input" type="search" aria-label="Filter relationships" placeholder="Find a name or relationship…" bind:value={filtering}/>{/if}
    <div class="list">
  {#each matches as r (r.id)}
    {@const other = app.pageById.get(r.a === pageId ? r.b : r.a)}
    {@const a = att(r.attitude)}
    {#if other}
      <div class="rel">
        <span class="dot" style:background={a.color} title={a.label}></span>
        <button class="name" data-preview={other.id} onclick={e => app.openPage(other.id,e)}>{other.title}</button>
        <span class="rl">{r.label ? describeRelation(r,kind(pageId),kind(other.id),r.b===pageId).text : a.label}</span>
        <button class="del" title="Remove" onclick={() => remove(r.id)}><Icon name="x" size={12} /></button>
      </div>
    {/if}
  {:else}
    {#if !adding}<p class="none">{many?'No matching relationships.':'No relationships yet.'}</p>{/if}
  {/each}
    </div>
  {/if}

  {#if adding}
    <RelationForm {pageId} {relations} close={()=>adding=false}/>
  {/if}
</section>

<style>
  .toggle{display:flex;align-items:center;gap:6px;color:var(--accent);font-size:13px}
  .list{max-height:245px;overflow:auto;overflow-wrap:anywhere}
  .panel {
    padding: 14px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }
  .head .label {
    font-size: 10.5px;
  }
  .sm.btn {
    width: 24px;
    height: 24px;
  }
  .rel {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 2px;
    font-size: 13px;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
  }
  .name {
    color: var(--ink);
    text-align: left;
  }
  .name:hover {
    color: var(--accent);
  }
  .rl {
    margin-left: auto;
    color: var(--ink-3);
    font-size: 12px;
  }
  .del {
    color: var(--ink-4);
    display: grid;
    opacity: 0;
  }
  .rel:focus-within .del, .rel:hover .del {
    opacity: 1;
  }
  .none {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-4);
  }
</style>
