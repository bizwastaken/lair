<script lang="ts">
  import {app} from '../store.svelte';
  import {rowKey,sceneRow} from '../sceneRow';
  import Icon from './Icon.svelte';
  let {home,id,open}:{home:string;id:string;open:(id:string)=>void}=$props();
  const row=$derived(sceneRow(app.settings[rowKey(home)],key=>app.pageById.get(key)?.parent_id===home));
  const title=(key:string)=>app.pageById.get(key)?.title??'';
  // "Session 1 · Recap" sits beside its own session, so only the end is needed.
  const name=(key:string)=>title(key).replace(title(home)+' · ','');
</script>
{#if row.length&&(id===home||row.flat().includes(id))}
  <nav aria-label="Scenes">
    <button class:on={id===home} aria-current={id===home?'page':undefined} onclick={()=>open(home)}>{title(home)}</button>
    {#each row as group}
      <i><Icon name="arrow-right" size={14}/></i>
      {#each group as key,n (key)}
        {#if n}<small>or</small>{/if}
        <button class:on={id===key} aria-current={id===key?'page':undefined} onclick={()=>open(key)}>{name(key)}</button>
      {/each}
    {/each}
  </nav>
{/if}
<style>
  nav{display:flex;flex-wrap:wrap;align-items:center;gap:2px 6px;padding:10px 0 0;font:500 14px var(--font-ui)}
  button{padding:6px 4px;color:var(--ink-2);border-bottom:2px solid transparent}
  button:hover{color:var(--accent)}
  button.on{color:var(--ink);border-color:var(--accent)}
  i{display:flex;color:var(--ink-3)}
  small{color:var(--ink-3);font-size:12px}
</style>
