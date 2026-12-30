<script lang="ts">
  import {app} from '../store.svelte';
  import {rowKey,sceneRow} from '../sceneRow';
  let {home,id,open}:{home:string;id:string;open:(id:string)=>void}=$props();
  const row=$derived(sceneRow(app.settings[rowKey(home)],key=>app.pageById.get(key)?.parent_id===home));
  const title=(key:string)=>app.pageById.get(key)?.title??'';
  // "Session 1 · Recap" sits beside its own session, so only the end is needed.
  const name=(key:string)=>title(key).replace(title(home)+' · ','');
</script>
{#if row.length&&(id===home||row.flat().includes(id))}
  <label>
    Linked notes
    <select class="input" value={id} onchange={e=>open(e.currentTarget.value)}>
      <option value={home}>{title(home)}</option>
      {#each row.flat() as key}
        <option value={key}>{name(key)}</option>
      {/each}
    </select>
  </label>
{/if}
<style>
  label{display:flex;align-items:center;gap:10px;padding:10px 0 0;color:var(--ink-2);font:500 13px var(--font-ui)}
  select{max-width:min(65%,300px)}
</style>
