<script lang="ts">
  import {untrack} from 'svelte';
  import {toolkit,showTool} from '../toolkit.svelte';
  import {app} from '../store.svelte';
  import {showMenu,type MenuItem} from '../contextmenu.svelte';
  import Icon from '../components/Icon.svelte';
  import SpellSigil from './SpellSigil.svelte';
  import ItemSigil from './ItemSigil.svelte';
  import {pictured} from './itemIcons';
  import StarterNote from './StarterNote.svelte';
  import {compendium,crOf,type Entry} from './compendium.svelte';
  import {RATINGS,facets,find,type Picks} from './compendiumFilter';
  import {initiative} from './initiative.svelte';
  import {drawer} from './reference.svelte';
  import ReferenceCard from './ReferenceCard.svelte';
  let {creatures,q=$bindable(''),turn}:{creatures:boolean;q?:string;turn?:string}=$props();
  initiative.sync();
  compendium.load();
  const kinds:Record<string,string[]>={Creatures:['monster'],Items:['item','armor','weapon'],Spells:['spell'],Conditions:['condition']};
  let kind=$state(untrack(()=>creatures?'Creatures':app.prefs.compendiumOpen)),limit=$state(untrack(()=>app.prefs.listRows)),sort=$state<'name'|'cr'>(untrack(()=>app.prefs.creatureSort));
  // A change in the options shows straight away.
  $effect(()=>{sort=app.prefs.creatureSort});
  $effect(()=>{limit=app.prefs.listRows});
  let picks=$state<Picks>({});
  const pool=$derived(compendium.entries.filter(e=>kinds[kind].includes(e.kind)));
  const lists=$derived(facets(kind,pool));
  const hits=$derived(find(kind,pool,q,picks,kind==='Creatures'?sort:'name'));
  let showFilters=$state(false);
  const filterCount=$derived(Object.values(picks).filter(Boolean).length);
  const selected=$derived(creatures&&!q.trim()&&compendium.bySlug(toolkit.creature??turn??''));
  let results:HTMLDivElement;
  $effect(()=>{
    void q;
    void selected;
    if(results)results.scrollTop=0;
  });
  function reset(){limit=app.prefs.listRows;if(results)results.scrollTop=0}
  function open(e:Entry){
    if(!creatures){drawer.showEntry(e);return}
    toolkit.creature=e.slug;q='';
  }
  function pickOne(){
    if(hits.length)open(hits[Math.floor(Math.random()*hits.length)]);
  }
  function fight(e:Entry,count:number){
    initiative.sync();
    initiative.addCreature(e,count);
    app.notify((count>1?count+' × ':'')+e.name+' added to initiative.');
  }
  function menu(ev:MouseEvent,e:Entry){
    const items:MenuItem[]=[{head:e.name,icon:e.kind==='monster'?'skull':'book-open'},{label:'Open',icon:'scroll-text',run:()=>open(e)}];
    if(e.kind==='monster')items.push(
      {label:'Add to initiative',icon:'swords',run:()=>fight(e,1)},
      {label:'Add several',icon:'users',sub:[2,3,4,5,6,8,10].map(n=>({label:n+' of them',run:()=>fight(e,n)}))},
      {sep:true},{label:'Edit a copy',icon:'pencil',run:()=>{toolkit.editSlug=e.slug;drawer.close();showTool('Statblock Builder')}});
    showMenu(ev,items);
  }
</script>
<div class="browser" class:creatures>
  {#if !creatures}
    <nav>{#each Object.keys(kinds) as name}<button class:active={kind===name} onclick={()=>{kind=name;q='';picks={};reset();drawer.close()}}>{name}</button>{/each}</nav>
  {/if}
  {#if !selected}
    <div class="search">
      <input class="input" type="search" aria-label={'Search '+kind.toLowerCase()} onkeydown={e=>{if(e.key==='Escape'&&q){e.preventDefault();e.stopPropagation();q=''}}}
        placeholder={'Search '+kind.toLowerCase()} bind:value={q} oninput={reset}/>
      {#if pool.length && (kind==='Creatures'||lists.length)}
        <button class="btn small" aria-expanded={showFilters} onclick={()=>showFilters=!showFilters}>
          <Icon name="sliders-horizontal" size={14}/>Filters{filterCount?' ('+filterCount+')':''}
        </button>
      {/if}
    </div>
  {/if}
  <div class="results" bind:this={results}>
  {#if selected}
    <ReferenceCard entry={selected}/>
  {:else}
    {#if showFilters && pool.length && (kind==='Creatures'||lists.length)}
    <div class="filters">
      {#if kind==='Creatures'}
        <select class="input" aria-label="Minimum challenge rating" bind:value={()=>picks.low??'',v=>picks.low=v} onchange={reset}><option value="">Minimum CR</option>{#each RATINGS as r}<option value={r}>CR {r} and up</option>{/each}</select>
        <select class="input" aria-label="Maximum challenge rating" bind:value={()=>picks.high??'',v=>picks.high=v} onchange={reset}><option value="">Maximum CR</option>{#each RATINGS as r}<option value={r}>up to CR {r}</option>{/each}</select>
      {/if}
      {#each lists as f (f.key)}
        <select class="input" aria-label={f.key==='book'?'Source book':f.label} bind:value={()=>picks[f.key]??'',v=>picks[f.key]=v} onchange={reset}>
          <option value="">{f.label}</option>
          {#each f.options as [value,label]}<option {value}>{label}</option>{/each}
        </select>
      {/each}
      {#if filterCount}<button class="link" onclick={()=>{picks={};reset()}}>Clear filters</button>{/if}
    </div>
    {/if}
    <StarterNote/>
    <div class="heading">
      <small>{hits.length.toLocaleString()} {kind.toLowerCase()}</small>
      <span class="gap"></span>
      {#if kind==='Creatures'}<button class="link" title={sort==='cr'?'Sort by name':'Sort by challenge rating'} onclick={()=>{sort=sort==='cr'?'name':'cr';reset()}}>{sort==='cr'?'Sort by name':'Sort by CR'}</button>{/if}
      {#if kind!=='Conditions'}<button class="btn small" title="Open one of these at random" disabled={!hits.length} onclick={pickOne}>Random</button>{/if}
      {#if kind==='Creatures'}<button class="btn small" onclick={()=>{toolkit.editSlug=undefined;showTool('Statblock Builder')}}>+ New creature</button>{/if}
    </div>
    {#if compendium.status==='loading'}<p>Opening the compendium…</p>{/if}
    {#each hits.slice(0,limit) as e (e.slug)}
      <button class="result" onclick={()=>open(e)} oncontextmenu={ev=>menu(ev,e)}><strong>{#if e.kind==='spell'}<SpellSigil school={e.data.school} size={22}/>{:else if pictured(e)}<ItemSigil entry={e} size={22}/>{/if}{e.name}</strong>
        <span>{e.kind==='monster'?'CR '+(crOf(e)||'–'):e.kind==='spell'?(e.data.level?'Level '+e.data.level:'Cantrip'):e.kind}</span><small>{e.source}</small>
      </button>
    {:else}{#if compendium.status==='ready'}<p>No matches found.</p>{/if}{/each}
    {#if hits.length>limit}<button class="btn small" onclick={()=>limit+=60}>More results</button>{/if}
  {/if}
  </div>
</div>
<style>
  .creatures{display:flex;flex-direction:column;min-height:0;flex:1}
  .creatures .results{min-height:0;overflow:auto;overscroll-behavior:contain}
  .search{display:flex;gap:6px;margin-bottom:8px;flex:none}
  .search .input{flex:1;min-width:0;margin:0}
  .creatures input{font-size:12px;padding:6px 9px}
  .search button[aria-expanded=true]{background:var(--accent-soft);border-color:var(--accent)}
  .browser{font-size:13px}
  .input{width:100%;margin-bottom:9px}
  .filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin-bottom:9px;flex:none}
  .filters .input:last-of-type:nth-of-type(odd),.filters .link{grid-column:1/-1}
  .filters .input{margin:0;padding:5px 6px;font-size:12px;min-width:0}
  nav,.heading{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px}
  .heading{gap:8px;flex-wrap:wrap}
  .heading .gap{flex:1}
  .link{color:var(--accent);font-size:12px;text-decoration:underline;text-underline-offset:3px}
  nav{border-bottom:1px solid var(--line)}
  nav button{padding:5px 8px;color:var(--ink-2)}
  nav .active{border-bottom:2px solid var(--accent);color:var(--accent)}
  .result{display:grid;grid-template-columns:1fr 74px 70px;width:100%;text-align:left;align-items:center;padding:9px 5px;gap:6px;border-bottom:1px solid var(--line);color:var(--ink)}
  strong{display:flex;align-items:center;gap:8px;font-weight:550}
  .result:hover{background:var(--accent-soft)}
  small,span{color:var(--ink-2);font-size:12px}
  .result small{text-align:right}
</style>
