<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import ItemSigil from './ItemSigil.svelte';
  import StarterNote from './StarterNote.svelte';
  import {compendium} from './compendium.svelte';
  import {cap,sourceName} from './referenceFormat';
  import {drawer} from './reference.svelte';
  import {excerpt,mentionOnly,normal,wordsOf} from './ruleSearch';
  import {findItems,itemsIn,kindsOf,raritiesOf,type ItemHit,type ItemPicks} from './itemSearch';
  void compendium.load();
  let q=$state(''),picks=$state<ItemPicks>({}),extra=$state(0),opened=$state('');
  let results:HTMLDivElement;
  let everyVersion=$state(false);
  const items=$derived(itemsIn(compendium.entries,everyVersion));
  const hits=$derived(findItems(items,q,picks));
  const limit=$derived(40+extra);
  const kinds=$derived(kindsOf(items)),rarities=$derived(raritiesOf(items));
  const filtered=$derived(!!q.trim()||Object.values(picks).some(Boolean));
  const shown=$derived(drawer.item?.entry.slug);
  function reset(){extra=0;opened='';if(results)results.scrollTop=0}
  function clear(){q='';picks={};reset()}
  /** "+1 longsword" opens the longsword, not the first weapon on the list. */
  function open(hit:ItemHit){
    if(!hit.versions.length){opened='';drawer.showEntry(hit.entry);return}
    opened=opened===hit.name?'':hit.name;
    if(!opened)return;
    const more=wordsOf(q).some(w=>!normal(hit.name).includes(w));
    const named=more?findItems(hit.versions,q).find(v=>!mentionOnly(v.rank)):undefined;
    drawer.showEntry((named??hit).entry);
  }
</script>
<div class="items">
  <div class="search">
    <Icon name="search" size={15}/>
    <input type="search" aria-label="Search items" placeholder="Search by name or effect" bind:value={q} oninput={reset}
      onkeydown={e=>{if(e.key==='Enter'&&hits[0])open(hits[0]);if(e.key==='Escape'&&q){e.preventDefault();e.stopPropagation();q='';reset()}}}/>
  </div>
  <div class="narrow">
    <select class="input" aria-label="Kind" bind:value={()=>picks.kind??'',v=>picks.kind=v} onchange={reset}>
      <option value="">Any kind</option>{#each kinds as k (k)}<option value={k}>{k}</option>{/each}
    </select>
    <select class="input" aria-label="Rarity" bind:value={()=>picks.rarity??'',v=>picks.rarity=v} onchange={reset}>
      <option value="">Any rarity</option>{#each rarities as r (r)}<option value={r}>{cap(r)}</option>{/each}
    </select>
    <button class="btn small" title="Only items that need attunement" aria-pressed={!!picks.attunement} onclick={()=>{picks.attunement=!picks.attunement;reset()}}>Attunement</button>
  </div>
  <div class="results" bind:this={results}>
    <StarterNote/>
    {#if compendium.status==='loading'}<p>Opening the compendium…</p>
    {:else if items.length}
      <div class="meta"><span>{hits.length.toLocaleString()} {hits.length===1?'item':'items'}</span><label><input type="checkbox" bind:checked={everyVersion} onchange={reset}/>Every version</label>{#if filtered}<button class="link" onclick={clear}>Clear</button>{/if}</div>
      {#if !hits.length}<p>No items match.</p>{/if}
      <div class="grid">
        {#each hits.slice(0,limit) as i,n (i.name+i.entry.slug)}
          {#if mentionOnly(i.rank)&&!mentionOnly(hits[n-1]?.rank)}<div class="label">Mentioned in</div>{/if}
          <button class="card" class:open={opened===i.name||!i.versions.length&&shown===i.entry.slug} aria-expanded={i.versions.length?opened===i.name:undefined} onclick={()=>open(i)}>
            <span class="top"><ItemSigil entry={i.entry} size={30}/><span><b>{i.name}</b>
              <small>{[i.kind,cap(i.rarity)].filter(Boolean).join(' · ')}</small></span></span>
            {#if everyVersion}<small>{sourceName(i.entry)}</small>{/if}
            {#if i.versions.length}<small>{i.versions.length} versions</small>{:else if i.cost}<small>{i.cost}</small>{/if}
            {#if i.attunement}<span class="tags"><i>Attunement</i></span>{/if}
            {#if mentionOnly(i.rank)}<small>{#each excerpt(i.text,q,i.name,70) as piece}{#if piece.hit}<mark>{piece.text}</mark>{:else}{piece.text}{/if}{/each}</small>{/if}
          </button>
          {#if i.versions.length&&opened===i.name}
            <div class="versions" role="group" aria-label={i.name+' versions'}>
              {#each i.versions as v (v.entry.slug)}<button aria-pressed={shown===v.entry.slug} onclick={()=>drawer.showEntry(v.entry)}>{cap(v.on)}</button>{/each}
            </div>
          {/if}
        {/each}
      </div>
      {#if hits.length>limit}<button class="btn small" onclick={()=>extra+=60}>More results</button>{/if}
    {:else if compendium.status==='ready'}<p>This compendium has no items.</p>{/if}
  </div>
</div>
<style>
  .items{height:100%;display:flex;flex-direction:column;gap:8px;color:var(--ink);font-size:13px}
  .search{display:flex;align-items:center;gap:8px;padding:0 9px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-input);color:var(--ink-2)}
  .search:focus-within{border-color:var(--accent)}
  .search input{flex:1;min-width:0;padding:9px 0;border:0;outline:0;background:none;color:var(--ink);font:inherit}
  .narrow{display:flex;gap:6px}
  .narrow .btn{flex:none;height:auto}
  .btn[aria-pressed=true]{background:var(--accent-soft);border-color:var(--accent);color:var(--ink)}
  .input{flex:1;width:0;min-width:0;margin:0;padding:5px 6px;font-size:12px}
  .results{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
  .meta label{display:flex;align-items:center;gap:4px;cursor:pointer}
  .meta{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;justify-content:space-between;padding:2px 2px 6px;color:var(--ink-2);font-size:12px}
  .link{color:var(--accent);font-size:12px;text-decoration:underline;text-underline-offset:3px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));grid-auto-flow:dense;gap:6px;margin-bottom:8px}
  .label{grid-column:1/-1;padding:6px 2px 0;color:var(--ink-2);font-size:12px}
  .card{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0;padding:8px 9px;text-align:left;border:1px solid var(--line);border-radius:var(--radius-sm);color:var(--ink)}
  .card:hover,.card:focus-visible,.card.open{border-color:var(--accent);background:var(--accent-soft)}
  .versions{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px;padding:2px 0 4px}
  .versions button{padding:3px 8px;border:1px solid var(--line);border-radius:var(--radius-sm);color:var(--ink-2);font:12px var(--font-ui)}
  .versions button:hover{border-color:var(--accent)}
  .versions button[aria-pressed=true]{background:var(--accent-soft);border-color:var(--accent);color:var(--ink)}
  b{font:600 14px/1.2 var(--font-display);overflow-wrap:anywhere}
  small{color:var(--ink-2);font-size:11.5px;line-height:1.35}
  .top{display:flex;gap:7px;align-items:flex-start;min-width:0}
  .top>span{display:flex;flex-direction:column;gap:2px;min-width:0}
  .tags{margin-top:2px}
  i{padding:0 6px;border-radius:20px;background:var(--accent-soft);color:var(--accent);font:500 10.5px/1.6 var(--font-ui)}
  mark{background:var(--accent-soft);color:var(--ink);font-weight:600}
  p{color:var(--ink-2)}
</style>
