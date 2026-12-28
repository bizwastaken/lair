<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import {mapStill} from '../mapFile';
  import type {MapSummary,WorldMap} from '../types';
  let {maps,current,choose,close,add,browse}:{
    maps:MapSummary[];current:WorldMap;choose:(id:string)=>void;
    close:()=>void;add:()=>void;browse:()=>void;
  }=$props();
  let query=$state('');
  const shown=$derived(maps.map(m=>m.id===current.id
    ?{...m,name:current.name,category:current.data.category,pins:current.data.pins.length,image:current.image}:m)
    .filter(m=>[m.name,m.category].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>a.name.localeCompare(b.name)));
</script>
<aside aria-label="Cartography library">
  <div class="top"><h2>Library</h2><button class="btn icon ghost" aria-label="Close library" onclick={close}><Icon name="x" size={16}/></button></div>
  <div class="actions">
    <button class="btn small primary" onclick={add}><Icon name="plus" size={14}/>Add map</button>
    <button class="btn small" onclick={browse}><Icon name="grid-2x2" size={14}/>All maps</button>
  </div>
  <label><Icon name="search" size={14}/><input type="search" placeholder="Search maps and categories" aria-label="Search the library" bind:value={query} onkeydown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}/></label>
  <div class="list">
    {#each shown as m (m.id)}
      <button class="entry" aria-current={m.id===current.id?'true':undefined} onclick={()=>m.id===current.id?close():choose(m.id)}>
        {#if m.image}<img loading="lazy" src={mapStill(m.image)} alt=""/>{:else}<Icon name="map"/>{/if}
        <span><b>{m.name}</b><small>{m.category?m.category+' · ':''}{m.pins} {m.pins===1?'place':'places'}</small></span>
      </button>
    {:else}
      <p>No matching maps.</p>
    {/each}
  </div>
</aside>
<style>
  aside{flex:none;display:flex;flex-direction:column;width:300px;max-width:100%;min-height:0;gap:10px;border-left:1px solid var(--line-strong);background:var(--bg-raised);color:var(--ink);font:13px var(--font-ui)}
  @container cartography (max-width:760px){aside{position:absolute;inset:0 0 0 auto;z-index:15;box-shadow:var(--paper-shadow)}}
  .top,.actions,label,.entry{display:flex;align-items:center;gap:8px}
  .top,.actions,label{margin:0 12px}
  .top{justify-content:space-between;margin-top:10px}
  h2{font:600 21px var(--font-display);margin:0}
  label{padding:0 9px;background:var(--bg-input);border:1px solid var(--line-strong);border-radius:var(--radius-sm)}
  label:focus-within{outline:1px solid var(--accent)}
  input{height:32px;min-width:0;flex:1;color:inherit;background:none;border:0;outline:0}
  .list{overflow:auto;min-height:0;padding:6px 8px;border-top:1px solid var(--line)}
  .entry{width:100%;padding:6px;border-radius:var(--radius-sm);color:inherit;text-align:left}
  img{width:56px;height:38px;object-fit:cover;border-radius:var(--radius-sm)}
  span{display:grid;gap:3px;min-width:0}
  b,small{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  small{font-size:12px;color:var(--ink-2)}
  .entry:hover,.entry[aria-current]{background:color-mix(in srgb,var(--accent) 12%,transparent)}
  .entry[aria-current]{box-shadow:inset 2px 0 var(--accent);color:var(--accent)}
</style>
