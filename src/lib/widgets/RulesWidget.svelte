<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import { app } from '../store.svelte';
  import { compendium, type Entry } from '../tools/compendium.svelte';
  import { drawer } from '../tools/reference.svelte';
  import { library, type RuleFile } from '../tools/library.svelte';
  library.load();
  compendium.load();
  const groups=['All','Rules','Conditions','Spells'] as const;
  let group=$state<typeof groups[number]>('All');
  let q=$state(''), cat=$state(''), level=$state(''), limit=$state(40);
  let results:HTMLDivElement;
  type Hit={key:string;name:string;kind:string;detail:string;rule?:RuleFile;entry?:Entry};
  const normalized=(s:string)=>s.toLowerCase().replace(/[’']/g,'').replace(/[-_]/g,' ').trim();
  const index=$derived.by(()=>{
    const list:Hit[]=library.rules.map(rule=>({key:rule.url,name:rule.name,kind:rule.category.toLowerCase()==='conditions'?'Conditions':'Rules',detail:rule.category,rule}));
    for(const entry of compendium.entries){
      if(!['spell','condition'].includes(entry.kind))continue;
      const spell=entry.kind==='spell';
      const detail=[spell?(entry.data.level?'Level '+entry.data.level:'Cantrip'):'Condition',entry.source,entry.data.edition].filter(Boolean).join(' · ');
      list.push({key:entry.kind+entry.slug,name:entry.name,kind:spell?'Spells':'Conditions',detail,entry});
    }
    return list.map(h=>({...h,text:normalized(h.name),meta:normalized(h.detail+' '+(h.entry?.data.school??''))}));
  });
  const categories=$derived([...new Set(library.rules.map(r=>r.category))].sort());
  const needle=$derived(normalized(q));
  const hits=$derived.by(()=>{
    const words=needle.split(/\s+/);
    const score=(h:typeof index[number])=>h.text===needle?0:h.text.startsWith(needle)?1:h.text.includes(needle)?2:3;
    return index.filter(h=>(group==='All'||h.kind===group)&&(!cat||h.rule?.category===cat)&&(!level||String(h.entry?.data.level)===level)&&words.every(w=>h.text.includes(w)||h.meta.includes(w)))
      .sort((a,b)=>score(a)-score(b)||a.name.localeCompare(b.name)||Number(!!b.rule)-Number(!!a.rule)||b.detail.localeCompare(a.detail));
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
    <input type="search" placeholder="Rule, spell, condition or school" bind:value={q} oninput={reset} onkeydown={e=>{if(e.key==='Enter' && hits[0]&&!browsing)open(hits[0])}}/>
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
        <button class="row" onclick={()=>{cat=c;reset()}}><Icon name="book-open" size={14}/><b>{c}</b><small>{library.rules.filter(r=>r.category===c).length}</small></button>
      {/each}
      {#if !categories.length}<p>Choose Conditions or Spells to browse the compendium.</p>{/if}
    {:else if hits.length}
      <div class="meta">
        {#if cat}<button onclick={()=>{cat='';reset()}}>‹ {cat}</button>{:else}<span>{group}</span>{/if}
        <span>{hits.length} {hits.length===1?'entry':'entries'}</span>
      </div>
      {#each hits.slice(0,limit) as h}
        <button class="row" onclick={()=>open(h)}><Icon name={h.rule?'book-open':h.kind==='Spells'?'sparkles':'shield'} size={14}/><b>{h.name}</b><small>{h.detail}</small></button>
      {/each}
      {#if hits.length>limit}<button class="btn" onclick={()=>limit+=40}>Show more</button>{/if}
    {:else if library.status!=='loading' && compendium.status!=='loading'}
      <p>{index.length?'No entries match these filters.':'Connect a library with a Rules folder or a compendium file.'}</p>
      {#if index.length}<button class="btn" onclick={()=>{q=cat=level='';group='All';reset()}}>Clear filters</button>{/if}
    {/if}
    {#if library.status==='loading'||compendium.status==='loading'}<p>Reading local books…</p>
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
.row b{flex:1;font-weight:500;overflow-wrap:anywhere}
small{max-width:45%;text-align:right;color:var(--ink-2);font-size:11px}
.row :global(svg),.setup{color:var(--accent)}
.setup{padding:12px 4px}
.row:hover,nav button:hover{background:color-mix(in srgb,var(--accent) 8%,transparent)}
</style>
