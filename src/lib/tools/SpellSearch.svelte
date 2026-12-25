<script lang="ts">
  import {app} from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import SpellSigil from './SpellSigil.svelte';
  import StarterNote from './StarterNote.svelte';
  import {compendium} from './compendium.svelte';
  import {cap} from './referenceFormat';
  import {drawer} from './reference.svelte';
  import {excerpt,mentionOnly} from './ruleSearch';
  import {byOtherName,choices,findSpells,readQuery,spellsIn,type SpellPicks} from './spellSearch';
  void compendium.load();
  let q=$state(''),picks=$state<SpellPicks>({}),more=$state(false),extra=$state(0);
  let results:HTMLDivElement;
  const spells=$derived(spellsIn(compendium.entries));
  const hits=$derived(findSpells(spells,q,picks));
  const wanted=$derived(readQuery(q).text);
  const limit=$derived(app.prefs.listRows+extra);
  const levels=$derived(choices(spells,'level'));
  const lists=$derived(([['school','Any school'],['cast','Any casting time'],['damage','Any damage'],['save','Any saving throw']] as const)
    .map(([key,label])=>({key,label,values:choices(spells,key)})).filter(l=>l.values.length>1));
  const classes=$derived(choices(spells,'class'));
  const hidden=$derived((['school','cast','damage','save','ritual','concentration'] as const).filter(k=>picks[k]).length);
  const filtered=$derived(!!q.trim()||Object.values(picks).some(Boolean));
  function reset(){extra=0;if(results)results.scrollTop=0}
  function clear(){q='';picks={};reset()}
  const levelName=(l:number|string)=>Number(l)?'Level '+l:'Cantrip';
</script>
<div class="spells">
  <div class="search">
    <Icon name="search" size={15}/>
    <input type="search" aria-label="Search spells" placeholder="Search by name or effect" bind:value={q} oninput={reset}
      onkeydown={e=>{if(e.key==='Enter'&&hits[0])drawer.showEntry(hits[0].entry);if(e.key==='Escape'&&q){e.preventDefault();e.stopPropagation();q='';reset()}}}/>
  </div>
  <div class="levels" role="group" aria-label="Spell level">
    {#each levels as l (l)}
      <button aria-pressed={picks.level===l} title={Number(l)?'Level '+l:'Cantrips'} aria-label={Number(l)?'Level '+l:'Cantrips'} onclick={()=>{picks.level=picks.level===l?undefined:l;reset()}}>{Number(l)?l:'Cantrip'}</button>
    {/each}
  </div>
  <div class="narrow">
    <select class="input" aria-label="Class" bind:value={()=>picks.class??'',v=>picks.class=v} onchange={reset}>
      <option value="">Any class</option>{#each classes as c (c)}<option value={c}>{cap(c)}</option>{/each}
    </select>
    <button class="btn small" aria-expanded={more} onclick={()=>more=!more}><Icon name="sliders-horizontal" size={14}/>Filters{hidden?' ('+hidden+')':''}</button>
  </div>
  {#if more}
    <div class="filters">
      {#each lists as l (l.key)}
        <select class="input" aria-label={l.label.replace('Any ','')} bind:value={()=>picks[l.key]??'',v=>picks[l.key]=v} onchange={reset}>
          <option value="">{l.label}</option>{#each l.values as v (v)}<option value={v}>{l.key==='cast'&&v==='Longer'?'Longer than a turn':cap(v)}</option>{/each}
        </select>
      {/each}
      <button class="btn small" aria-pressed={!!picks.concentration} onclick={()=>{picks.concentration=!picks.concentration;reset()}}>Concentration</button>
      <button class="btn small" aria-pressed={!!picks.ritual} onclick={()=>{picks.ritual=!picks.ritual;reset()}}>Ritual</button>
    </div>
  {/if}
  <div class="results" bind:this={results}>
    <StarterNote/>
    {#if compendium.status==='loading'}<p>Opening the compendium…</p>
    {:else if spells.length}
      <div class="meta"><span>{hits.length.toLocaleString()} {hits.length===1?'spell':'spells'}</span>{#if filtered}<button class="link" onclick={clear}>Clear</button>{/if}</div>
      {#if !hits.length}<p>No spells match.</p>{/if}
      <div class="grid">
        {#each hits.slice(0,limit) as s,i (s.entry.slug)}
          {#if mentionOnly(s.rank)&&!mentionOnly(hits[i-1]?.rank)}<div class="label">Mentioned in</div>{/if}
          <button class="card" class:open={drawer.item?.entry.slug===s.entry.slug} onclick={()=>drawer.showEntry(s.entry)}>
            <span class="top"><SpellSigil school={s.school} size={30}/><span><b>{s.name}</b>
              {#if byOtherName(s,q)}<small>Also called {s.also}</small>{/if}
              <small>{levelName(s.level)} · {s.school}</small></span></span>
            <small>{[s.cast,s.range].filter(Boolean).join(' · ')}</small>
            {#if s.concentration||s.ritual}<span class="tags">{#if s.concentration}<i>Concentration</i>{/if}{#if s.ritual}<i>Ritual</i>{/if}</span>{/if}
            {#if mentionOnly(s.rank)}<small class="said">{#each excerpt(s.text,wanted,s.name,70) as piece}{#if piece.hit}<mark>{piece.text}</mark>{:else}{piece.text}{/if}{/each}</small>{/if}
          </button>
        {/each}
      </div>
      {#if hits.length>limit}<button class="btn small" onclick={()=>extra+=60}>More results</button>{/if}
    {:else if compendium.status==='ready'}<p>This compendium has no spells.</p>{/if}
  </div>
</div>
<style>
  .spells{height:100%;display:flex;flex-direction:column;gap:8px;color:var(--ink);font-size:13px}
  .search{display:flex;align-items:center;gap:8px;padding:0 9px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-input);color:var(--ink-2)}
  .search:focus-within{border-color:var(--accent)}
  .search input{flex:1;min-width:0;padding:9px 0;border:0;outline:0;background:none;color:var(--ink);font:inherit}
  .levels{display:flex;gap:3px}
  .levels button{flex:1;min-width:0;padding:5px 0;border:1px solid var(--line);border-radius:var(--radius-sm);color:var(--ink-2);font:12px var(--font-ui)}
  .levels button:first-child{flex:2.2}
  .levels button:hover{border-color:var(--accent)}
  .levels button[aria-pressed=true],.btn[aria-pressed=true],.btn[aria-expanded=true]{background:var(--accent-soft);border-color:var(--accent);color:var(--ink)}
  .narrow{display:flex;gap:6px}
  .narrow .btn{flex:none;height:auto}
  .input{width:100%;min-width:0;margin:0;padding:5px 6px;font-size:12px}
  .filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
  .filters .btn{justify-content:center}
  .results{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
  .meta{display:flex;justify-content:space-between;padding:2px 2px 6px;color:var(--ink-2);font-size:12px}
  .link{color:var(--accent);font-size:12px;text-decoration:underline;text-underline-offset:3px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:6px;margin-bottom:8px}
  .label{grid-column:1/-1;padding:6px 2px 0;color:var(--ink-2);font-size:12px}
  .card{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0;padding:8px 9px;text-align:left;border:1px solid var(--line);border-radius:var(--radius-sm);color:var(--ink)}
  .card:hover,.card:focus-visible,.card.open{border-color:var(--accent);background:var(--accent-soft)}
  b{font:600 14px/1.2 var(--font-display);overflow-wrap:anywhere}
  small{color:var(--ink-2);font-size:11.5px;line-height:1.35}
  .top{display:flex;gap:7px;align-items:flex-start;min-width:0}
  .top>span{display:flex;flex-direction:column;gap:2px;min-width:0}
  .tags{display:flex;flex-wrap:wrap;gap:3px;margin-top:2px}
  i{padding:0 6px;border-radius:20px;background:var(--accent-soft);color:var(--accent);font:500 10.5px/1.6 var(--font-ui)}
  mark{background:var(--accent-soft);color:var(--ink);font-weight:600}
  p{color:var(--ink-2)}
</style>
