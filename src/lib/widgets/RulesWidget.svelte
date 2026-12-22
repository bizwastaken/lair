<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import { app } from '../store.svelte';
  import { compendium, type Entry } from '../tools/compendium.svelte';
  import { drawer } from '../tools/reference.svelte';
  import { library, type RuleFile } from '../tools/library.svelte';
  import {newest} from '../tools/compendiumFilter';
  import {excerpt,mentionOnly,normal,plain,rankRule} from '../tools/ruleSearch';
  import {words} from '../tools/referenceFormat';
  void library.readRules();
  // The library may still be loading for another tool, or change in Settings.
  $effect(()=>{if(library.status==='ready')void library.readRules()});
  compendium.load();
  const groups=['All','Rules','Conditions','Spells'] as const;
  let group=$state<typeof groups[number]>('All');
  let q=$state(''), cat=$state(''), level=$state(''), limit=$state(40);
  let results:HTMLDivElement;
  type Found=typeof index[number]&{rank:number};
  type Hit={key:string;name:string;kind:string;detail:string;rule?:RuleFile;entry?:Entry};
  const index=$derived.by(()=>{
    const list:Hit[]=library.listed.map(rule=>({key:rule.url,name:rule.name,kind:rule.category.toLowerCase()==='conditions'?'Conditions':'Rules',detail:rule.category,rule}));
    // The DM's own note comes first, so a condition in both places shows once.
    const written=new Set(library.listed.filter(r=>library.ruleNotes.get(r.url)?.text).map(r=>normal(r.name)));
    for(const entry of newest(compendium.entries.filter(e=>e.kind==='spell'||e.kind==='condition'))){
      const spell=entry.kind==='spell';
      if(!spell&&written.has(normal(entry.name)))continue;
      const detail=[spell?(entry.data.level?'Level '+entry.data.level:'Cantrip'):'Condition',entry.source,entry.data.edition].filter(Boolean).join(' · ');
      list.push({key:entry.kind+entry.slug,name:entry.name,kind:spell?'Spells':'Conditions',detail,entry});
    }
    return list.map(h=>{
      const text=h.rule?library.ruleNotes.get(h.rule.url)?.text??'':plain(words(h.entry?.data.description));
      return {...h,text,search:normal(text),meta:h.detail+' '+(h.entry?.data.school??'')};
    });
  });
  const categories=$derived([...new Set(library.listed.map(r=>r.category))].sort());
  const needle=$derived(normal(q));
  const hits=$derived.by(()=>{
    const found:Found[]=[];
    for(const h of index){
      if(group!=='All'&&h.kind!==group||cat&&h.rule?.category!==cat||level&&String(h.entry?.data.level)!==level)continue;
      const rank=rankRule(h.name,h.meta,h.search,needle);
      if(rank>=0)found.push({...h,rank});
    }
    return found.sort((a,b)=>a.rank-b.rank||Number(!!b.rule)-Number(!!a.rule)||a.name.localeCompare(b.name));
  });
  const browsing=$derived(!needle&&!cat&&group==='All');
  function reset(){limit=40;if(results)results.scrollTop=0;}
  function open(hit:Hit){
    if(hit.rule)drawer.showRule(hit.name,hit.detail,hit.rule.url);
    if(hit.entry)drawer.showEntry(hit.entry);
  }
</script>
<div class="rules">
  <div class="search">
    <Icon name="search" size={15}/>
    <input type="search" placeholder="Search rules, conditions and spells" bind:value={q} oninput={reset} onkeydown={e=>{if(e.key==='Enter' && hits[0]&&!browsing)open(hits[0])}}/>
  </div>
  <nav>
    {#each groups as g}<button aria-pressed={g===group&&!cat} onclick={()=>{group=g;cat='';level='';reset()}}>{g}</button>{/each}
  </nav>
  {#if group==='Spells'}
    <select class="input" aria-label="Spell level" bind:value={level} onchange={reset}>
      <option value="">All spell levels</option>
      {#each Array(10) as _,i}<option value={String(i)}>{i?'Level '+i:'Cantrips'}</option>{/each}
    </select>
  {/if}
  <div class="results" bind:this={results}>
    {#if browsing && index.length}
      <div class="label">Rulebooks</div>
      {#each categories as c}
        <button class="row" onclick={()=>{cat=c;reset()}}><Icon name="book-open" size={14}/><b>{c}</b><small>{library.listed.filter(r=>r.category===c).length}</small></button>
      {/each}
      {#if !categories.length}<p>Choose Conditions or Spells to browse the compendium.</p>{/if}
    {:else if hits.length}
      <div class="meta">
        {#if cat}<button onclick={()=>{cat='';reset()}}>‹ {cat}</button>{:else}<span>{group}</span>{/if}
        <span>{hits.length} {hits.length===1?'entry':'entries'}</span>
      </div>
      {#each hits.slice(0,limit) as h,i (h.key)}
        {#if mentionOnly(h.rank)&&!mentionOnly(hits[i-1]?.rank)}<div class="label">Mentioned in</div>{/if}
        <button class="row hit" onclick={()=>open(h)}>
          <b>{h.name}</b><small>{h.detail}</small>
          {#if h.text}<span>{#each excerpt(h.text,needle,h.name,90) as piece}{#if piece.hit}<mark>{piece.text}</mark>{:else}{piece.text}{/if}{/each}</span>{/if}
        </button>
      {/each}
      {#if hits.length>limit}<button class="btn" onclick={()=>limit+=40}>Show more</button>{/if}
    {:else if library.status!=='loading' && !library.reading && compendium.status!=='loading'}
      <p>{index.length?'No entries match these filters.':'Connect a library with a Rules folder or a compendium file.'}</p>
      {#if index.length}<button class="btn" onclick={()=>{q=cat=level='';group='All';reset()}}>Clear filters</button>{/if}
    {/if}
    {#if library.status==='loading'||library.reading||compendium.status==='loading'}<p>Reading local books…</p>
    {:else if !categories.length||compendium.status==='missing'}
      <button class="setup" onclick={()=>app.go({name:'settings',tab:categories.length?'world':'device'})}>{categories.length?'Choose a shared assets folder with spells and conditions':'Set up the rules library'} ↗</button>
    {/if}
  </div>
</div>
<style>
.rules{height:100%;display:flex;flex-direction:column;gap:9px;color:var(--ink);font-size:13px}
.search,nav,.meta,.row{display:flex;align-items:center}
.search{border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-input);padding:0 9px;gap:8px;color:var(--ink-2)}
.search:focus-within{border-color:var(--accent)}
input{min-width:0;flex:1;background:none;color:var(--ink);border:none;outline:none;padding:9px 0;font:inherit}
nav{gap:3px;flex-wrap:wrap}
button{color:inherit;font:inherit}
nav button{font-size:12px;flex:auto;padding:6px;border-bottom:2px solid var(--line)}
nav button[aria-pressed=true]{border-color:var(--accent);color:var(--accent);font-weight:600}
.results{overflow:auto;min-height:0;flex:1}
.meta,.label{justify-content:space-between;padding:5px;color:var(--ink-2);font-size:12px}
.row{width:100%;border-bottom:1px solid var(--line);gap:9px;padding:9px 6px;text-align:left}
.row.hit{flex-wrap:wrap;gap:1px 9px;padding:6px}
.row.hit span{flex-basis:100%;min-width:0;color:var(--ink-2);font-size:12px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
mark{background:var(--accent-soft);color:var(--ink);font-weight:600}
.row b{flex:1;font-weight:500;overflow-wrap:anywhere}
small{max-width:45%;text-align:right;color:var(--ink-2);font-size:11px}
.row :global(svg),.setup{color:var(--accent)}
.setup{padding:12px 4px}
.row:hover,nav button:hover{background:color-mix(in srgb,var(--accent) 8%,transparent)}
</style>
