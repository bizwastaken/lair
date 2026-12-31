<script lang="ts">
  // Everyone in the campaign on one page, by place, faction, kind or name. Built for finding
  // someone mid-session: any word from their note's facts will do, not only the name.
  import {onMount,untrack} from 'svelte';
  import {app} from '../store.svelte';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import {peopleFeed} from '../peopleFeed.svelte';
  import CharacterPlaces from './CharacterPlaces.svelte';
  import {placeFolders,findPeople,groupPeople,type Grouping,type Person} from '../people';
  import Icon from './Icon.svelte';

  let {find='',folder='',onchange}:{find?:string;folder?:string;onchange:(find:string,folder:string)=>void}=$props();
  const LARGE=150;
  const groupings:[Grouping,string][]=[['place','Region and settlement'],['faction','Faction'],['kind','Kind'],['name','Name']];
  const feed=peopleFeed();
  let query=$state(untrack(()=>find));
  let kind=$state(untrack(()=>folder));
  let input:HTMLInputElement;
  let toggled=$state<Record<string,boolean>>({});

  const by=$derived(groupings.some(([id])=>id===app.settings.peopleGroup)?app.settings.peopleGroup as Grouping:'place');
  const folders=$derived.by(()=>{
    const counts=new Map<string,number>();
    for(const p of feed.people)counts.set(p.folder,(counts.get(p.folder)??0)+1);
    if(kind&&!counts.has(kind))counts.set(kind,0);
    return [...counts].sort((a,b)=>a[0].localeCompare(b[0]));
  });
  const scope=$derived(kind?feed.people.filter(p=>p.folder===kind):feed.people);
  const searching=$derived(!!query.trim());
  const found=$derived(findPeople(scope,query));
  const tree=$derived(by==='place'?placeFolders(found,feed.places):[]);
  const groups=$derived(searching||by==='place'?[]:groupPeople(scope,by));
  // A long cast starts as headings with counts, so the whole campaign fits on a screen or two.
  const startOpen=$derived(scope.length<=LARGE);
  const isOpen=(label:string)=>toggled[by+'/'+label]??startOpen;
  const anyOpen=$derived(groups.some(g=>isOpen(g.label)));

  // Only when they came here to search: a focused box would swallow the Alt shortcuts.
  onMount(()=>{if(query||kind)input.focus({preventScroll:true})});
  const keep=()=>onchange(query,kind);
  function group(value:Grouping){
    app.setSetting('peopleGroup',value).catch(()=>app.notify('Could not save this view.','error'));
  }
  function toggleAll(){
    const open=!anyOpen;
    for(const g of groups)toggled[by+'/'+g.label]=open;
  }
</script>

{#snippet row(p:Person)}
  <button class="person" class:gone={p.gone} data-preview={p.page.id} onclick={e=>app.openPage(p.page.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.page.id))}>
    <strong>{p.page.title}{#if p.gone}<em>{p.gone}</em>{/if}</strong>
    <span>{p.role||p.kind}</span>
    <span class="tie">{by==='place'?p.factions.join(', ')||(!p.spot.some(title=>app.pageByTitle.has(title.toLowerCase()))?p.written:''):p.spot.slice(0,2).join(', ')}</span>
  </button>
{/snippet}

<div class="people">
  <div class="controls">
    <label class="search">
      <Icon name="search" size={15}/>
      <input type="search" bind:this={input} bind:value={query} oninput={e=>onchange(e.currentTarget.value,kind)} aria-label="Find a character" placeholder="Name, role, place or faction…"
        onkeydown={e=>{if(e.key==='Enter'&&!e.isComposing&&searching&&found[0])app.openPage(found[0].page.id,e as unknown as MouseEvent)}}/>
    </label>
    <select class="input" aria-label="Kind of character" bind:value={kind} onchange={e=>onchange(query,e.currentTarget.value)}>
      <option value="">Everyone ({feed.people.length})</option>
      {#each folders as [name,count]}<option value={name}>{name} ({count})</option>{/each}
    </select>
    <label class="by">Group by
      <select class="input" value={by} onchange={e=>group(e.currentTarget.value as Grouping)}>
        {#each groupings as [id,label]}<option value={id}>{label}</option>{/each}
      </select>
    </label>
  </div>
  {#if by==='place' && found.length}
    <CharacterPlaces {tree} {query}>
      {#snippet children(residents)}
        <div class="list">{#each residents as p (p.page.id)}{@render row(p)}{/each}</div>
      {/snippet}
    </CharacterPlaces>
  {:else}
  <div class="status">
    <span aria-live="polite">{searching?(found.length===1?'1 match':found.length+' matches'):scope.length===1?'1 character':scope.length+' characters'}</span>
    {#if !searching&&groups.length>1}<button onclick={toggleAll}>{anyOpen?'Show headings only':'Show everyone'}</button>{/if}
  </div>
  {#if searching}
    <div class="list">{#each found as p (p.page.id)}{@render row(p)}{/each}</div>
    {#if !found.length}
      <p class="none">No matches.
        <button onclick={()=>{query='';kind='';keep();input.focus()}}>Clear the search</button></p>
    {/if}
  {:else}
    {#each groups as g (g.label)}
      {@const open=isOpen(g.label)}
      <section>
        <button class="heading" aria-expanded={open} onclick={()=>toggled[by+'/'+g.label]=!open}>
          <Icon name={open?'chevron-down':'chevron-right'} size={14}/>{g.label}<small>{g.people.length}</small>
        </button>
        {#if open}<div class="list">{#each g.people as p (p.page.id)}{@render row(p)}{/each}</div>{/if}
      </section>
    {:else}<p class="none">No characters yet.</p>{/each}
  {/if}
  {/if}
</div>

<style>
  .people{container-type:inline-size;margin-top:18px;font:13px var(--font-ui)}
  .controls,.search,.by,.status,.heading{display:flex;align-items:center;gap:10px}
  .controls{flex-wrap:wrap}
  .search{flex:1 1 230px;min-width:0;padding:0 11px;color:var(--ink-2);background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .search:focus-within{border-color:var(--accent)}
  .search input{flex:1;min-width:0;height:38px;font-size:14px;color:var(--ink);background:none;border:0;outline:none}
  .search input::placeholder{color:var(--ink-3)}
  .controls .input{width:auto;max-width:100%;height:38px}
  .by{color:var(--ink-2);white-space:nowrap}
  .status{min-height:38px;color:var(--ink-2)}
  .status button,.none button{color:var(--accent)}
  .status button{margin-left:auto}
  .status button:hover,.none button:hover{text-decoration:underline}
  section{border-top:1px solid var(--line)}
  .heading{width:100%;gap:8px;padding:9px 2px;text-align:left;font:600 18px/1.3 var(--font-display);color:var(--ink)}
  .heading :global(svg){flex:none;color:var(--accent)}
  .heading:hover{color:var(--accent)}
  small{font:12px var(--font-ui);color:var(--ink-2)}
  .list{border:1px solid var(--line-strong);border-radius:var(--radius);background:var(--bg-raised);overflow:hidden;margin-bottom:14px}
  .person{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,4fr) minmax(0,4fr);align-items:baseline;gap:14px;width:100%;padding:8px 14px;text-align:left;color:var(--ink-2);
    content-visibility:auto;contain-intrinsic-size:auto 36px}
  .person+.person{border-top:1px solid var(--line)}
  .person:hover,.person:focus-visible{background:color-mix(in srgb,var(--accent) 12%,var(--bg-raised))}
  .person strong,.person span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .person strong{font:600 15.5px/1.3 var(--font-display);color:var(--ink)}
  .gone strong{color:var(--ink-3)}
  em{margin-left:8px;font:12px var(--font-ui);color:var(--accent)}
  .none{padding:20px 0;text-align:center;color:var(--ink-2)}
  @container(max-width:520px){
    .person{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
    .tie{display:none}
  }
</style>
