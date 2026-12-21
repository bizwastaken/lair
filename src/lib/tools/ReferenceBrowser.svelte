<script lang="ts">
  import {toolkit,showTool} from '../toolkit.svelte';
  import {compendium,crOf,type Entry} from './compendium.svelte';
  import {initiative} from './initiative.svelte';
  import {drawer} from './reference.svelte';
  import ReferenceCard from './ReferenceCard.svelte';
  let {creatures,q=$bindable(''),turn}:{creatures:boolean;q?:string;turn?:string}=$props();
  initiative.sync();
  compendium.load();
  const filters:Record<string,string[]>={Creatures:['monster'],Items:['item','armor','weapon'],Spells:['spell'],Conditions:['condition']};
  let kind=$state('Creatures'),limit=$state(40);
  const hits=$derived(q.trim()?compendium.search(q,filters[kind],6000):compendium.entries.filter(e=>filters[kind].includes(e.kind)));
  const selected=$derived(creatures&&!q.trim()&&compendium.bySlug(toolkit.creature??turn??''));
  let results:HTMLDivElement;
  $effect(()=>{
    void q;
    void selected;
    if(results)results.scrollTop=0;
  });
  function open(e:Entry){
    if(!creatures){drawer.showEntry(e);return}
    toolkit.creature=e.slug;q='';
  }
</script>
<div class="browser" class:creatures>
  {#if !creatures}
    <nav>{#each Object.keys(filters) as name}<button class:active={kind===name} onclick={()=>{kind=name;q='';limit=40;drawer.close()}}>{name}</button>{/each}</nav>
  {/if}
  <input class="input" type="search" onkeydown={e=>{if(e.key==='Escape'&&q){e.preventDefault();e.stopPropagation();q=''}}} placeholder={'Search '+kind.toLowerCase()} bind:value={q} oninput={()=>limit=40}/>
  <div class="results" bind:this={results}>
  {#if selected}
    <ReferenceCard entry={selected}/>
  {:else}
    <div class="heading">
      <small>{hits.length.toLocaleString()} {kind.toLowerCase()}</small>
      {#if kind==='Creatures'}<button class="btn small" onclick={()=>{toolkit.editSlug=undefined;showTool('Statblock Builder')}}>+ New creature</button>{/if}
    </div>
    {#if compendium.status==='loading'}<p>Opening the compendium…</p>
    {:else if compendium.status==='missing'}<p>Choose a shared folder with compendium.json.gz in Settings.</p>{/if}
    {#each hits.slice(0,limit) as e (e.slug)}
      <button class="result" onclick={()=>open(e)}><strong>{e.name}</strong>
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
  .creatures input{flex:none;font-size:12px;padding:6px 9px;margin-bottom:7px}
  .browser{font-size:13px}
  .input{width:100%;margin-bottom:9px}
  nav,.heading{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px}
  nav{border-bottom:1px solid var(--line)}
  nav button{padding:5px 8px;color:var(--ink-2)}
  nav .active{border-bottom:2px solid var(--accent);color:var(--accent)}
  .result{display:grid;grid-template-columns:1fr 74px 70px;width:100%;text-align:left;align-items:center;padding:9px 5px;gap:6px;border-bottom:1px solid var(--line);color:var(--ink)}
  strong{font-weight:550}
  .result:hover{background:var(--accent-soft)}
  small,span{color:var(--ink-2);font-size:12px}
  .result small{text-align:right}
</style>
