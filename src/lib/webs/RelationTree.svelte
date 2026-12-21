<script lang="ts">
  import {api} from '../api';
  import {app} from '../store.svelte';
  import type { Relation } from '../types';
  import NodeCard from './NodeCard.svelte';
  import PanZoom from './PanZoom.svelte';
  import {connections,relationTree} from './relations';

  let data=$state.raw<{relations:Relation[];links:[string,string][]}>();
  let failed=$state(false);
  let focus=$state('');
  let depth=$state(1);
  let includeLinks=$state(true);
  Promise.all([api.listRelations(),api.graph()]).then(([relations,graph])=>{
    data={relations,links:graph.edges};
  }).catch(()=>failed=true);
  const graph=$derived(connections(app.pages,data?.relations??[],includeLinks?data?.links??[]:[]));
  const roots=$derived(app.pages.filter(p=>graph.has(p.id)).sort((a,b)=>a.title.localeCompare(b.title)));
  const root=$derived(graph.has(focus)?focus:roots[0]?.id);
  const tree=$derived(root?relationTree(graph,root,depth):undefined);
</script>

<div class="controls">
  <label>Start from
    <select class="input" value={root} onchange={e=>focus=e.currentTarget.value} disabled={!roots.length}>
      {#each roots as p}<option value={p.id}>{p.title}</option>{/each}
    </select>
  </label>
  <label>Depth
    <select class="input" bind:value={depth}>
      {#each [1,2,3] as n}<option value={n}>{n}</option>{/each}
    </select>
  </label>
  <label><input type="checkbox" bind:checked={includeLinks}/> Include page links</label>
</div>
{#if tree}
  {#key root}
    <PanZoom width={tree.width} height={tree.height}>
      <svg width={tree.width} height={tree.height} aria-hidden="true">
        {#each tree.paths as d}<path {d}/>{/each}
      </svg>
      {#each tree.nodes as n (n.id)}
        {@const page=app.pageById.get(n.id)}
        {#if page}<NodeCard {page} x={n.x} y={n.y} w={202} h={60} focus={n.id===root} sub={n.sub}/>{/if}
      {/each}
    </PanZoom>
  {/key}
  <footer>{tree.nodes.length} cards · Each card appears once, on its shortest path. Choose Everything to see all connections.</footer>
{:else}
  <div class="empty">
    {#if failed}Could not read relationships.
    {:else if data}
      <h2>Connect two cards</h2>
      <p>Add a relationship to a page or choose a parent using Inside. Include page links to see connections from [[wiki links]] too.</p>
      <button class="btn" onclick={()=>app.quickCreate()}>Create a card</button>
    {:else}Reading relationships…{/if}
  </div>
{/if}
<style>
  .controls,label{display:flex;align-items:center;gap:8px}
  .controls{margin-top:76px;padding:8px 15px;justify-content:center;flex-wrap:wrap;gap:18px;color:var(--ink-2);font-size:13px}
  select.input{width:auto;max-width:260px;font-size:13px}
  input{accent-color:var(--accent)}
  .empty{margin:auto;text-align:center;max-width:400px}
  path{stroke:var(--accent);stroke-width:1.6;fill:none}
  footer{padding:12px;text-align:center;color:var(--ink-2);font-size:12px}
</style>
