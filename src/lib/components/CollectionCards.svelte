<script lang="ts">
  import type {PageSummary, PageType} from '../types';
  import {app} from '../store.svelte';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import CharacterPlaces from './CharacterPlaces.svelte';
  import {findPeople,placeFolders,type Person} from '../people';
  import Icon from './Icon.svelte';

  type Group = {label:string; kinds:string[]; pages:PageSummary[]};
  let {type,groups,query,clear,pictures,cast,places}:{cast?:Person[];places:PageSummary[];type:PageType;groups:Group[];query:string;clear:()=>void;pictures:boolean}=$props();
  const icons=$derived(new Map(app.templatesFor(type.id).map(t=>[t.subtype?.toLowerCase(),t.icon])));
  const needle=$derived(query.trim().toLowerCase());
  const tree=$derived(cast?placeFolders(findPeople(cast,needle),places):[]);
  const visible=$derived(groups.map(g=>({
    ...g, pages:g.pages.filter(p=>!needle || [p.title,p.summary,p.subtype,g.label].some(s=>s?.toLowerCase().includes(needle)))
  })).filter(g=>g.pages.length));
  let closed=$state<string[]>([]);
  let missing=$state<string[]>([]);
  // A collapsed section should not conceal new search results.
  $effect(()=>{ if(needle) closed=[]; });
  function toggle(key:string){
    closed=closed.includes(key)?closed.filter(k=>k!==key):[...closed,key];
  }
</script>

{#snippet cards(pages:PageSummary[],mixed:boolean)}
  <div class="entries">
    {#each pages as p (p.id)}
      {@const src=pictures&&p.banner&&app.asset(p.banner)}
      <button class="entry" onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
        {#if src&&!missing.includes(src)}
          <img src={src} alt="" loading="lazy" onerror={()=>missing.push(src)}/>
        {/if}
        <span class="copy">
          <strong>{p.title}</strong>
          {#if mixed && p.subtype}<span class="kind">{p.subtype}</span>{/if}
          {#if p.summary}<span class="summary">{p.summary}</span>{/if}
        </span>
      </button>
    {/each}
  </div>
{/snippet}

{#if cast}
  {#if tree.length}
    <CharacterPlaces {tree} {query}>
      {#snippet children(residents)}
        {@render cards(residents.map(p=>p.page),true)}
      {/snippet}
    </CharacterPlaces>
  {:else if needle}
    <p>No matching characters. <button class="btn" onclick={clear}>Clear search</button></p>
  {/if}
{:else}
{#each visible as group (group.kinds[0])}
  {@const key=group.kinds[0]}
  {@const open=!closed.includes(key)}
  <section>
    <h2>
      <button class="topic" aria-expanded={open} onclick={()=>toggle(key)}>
        <Icon name={icons.get(key.toLowerCase())||type.icon} size={18}/>
        {group.label}
        <span class="count">{group.pages.length}</span>
        <Icon name={open?'chevron-down':'chevron-right'} size={16}/>
      </button>
    </h2>
    {#if open}
      {@render cards(group.pages,group.kinds.length>1)}
    {/if}
  </section>
{:else}
  <p>No matching notes. <button class="btn" onclick={clear}>Clear search</button></p>
{/each}
{/if}

<style>
  section+section{margin-top:28px}
  h2{margin:0 0 12px}
  .topic{display:flex;align-items:center;width:100%;text-align:left;gap:10px;padding:0 0 8px;
    border-bottom:1px solid var(--line-strong);color:var(--accent);font:600 23px/1.2 var(--font-display);overflow-wrap:anywhere}
  .topic:hover{border-color:var(--accent)}
  .count{margin-right:auto;color:var(--ink-2);font:500 13px var(--font-ui)}
  .entries{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:12px}
  .entry{display:flex;align-items:center;min-width:0;gap:14px;padding:12px;text-align:left;
    border:1px solid var(--line);border-radius:var(--radius);color:var(--ink);background:var(--bg-raised)}
  .entry:hover,.entry:focus-visible{border-color:var(--accent);background:var(--bg-input)}
  .entries:not(:has(img)) .entry{align-items:flex-start}
  img{flex:none;width:min(30%,108px);height:auto;max-height:132px;object-fit:contain}
  .copy{display:grid;gap:5px;min-width:0;overflow-wrap:anywhere}
  strong{font:600 20px/1.16 var(--font-display)}
  .kind{color:var(--accent);font:500 12px/1.25 var(--font-ui)}
  .summary{color:var(--ink-2);font:400 13px/1.45 var(--font-ui);display:-webkit-box;
    -webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden}
  .entry:has(img) .summary{-webkit-line-clamp:5;line-clamp:5}
</style>
