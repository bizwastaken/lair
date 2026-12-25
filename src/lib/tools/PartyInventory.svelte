<script lang="ts">
  // Every player's items and coins, from their Wayfarer sheets.
  import {untrack} from 'svelte';
  import {api} from '../api';
  import {app} from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import WayfarerDialog from './WayfarerDialog.svelte';
  import {compendium} from './compendium.svelte';
  import {initiative} from './initiative.svelte';
  import {partyBags} from './partyBags.svelte';
  import {addCoins,coinText,readBag} from './partyBags';
  import {drawer} from './reference.svelte';
  import {wayfarer} from './wayfarer.svelte';
  void compendium.load();
  let q=$state(''),sync=$state(false);
  $effect(()=>{void wayfarer.linked;void wayfarer.party;untrack(()=>partyBags.refresh())});
  const wanted=$derived(q.trim().toLowerCase());
  const bags=$derived.by(()=>{
    void compendium.status;
    return wayfarer.party.map(m=>{
      const held=partyBags.held[m.characterId];
      const bag=held&&readBag(held,slug=>compendium.bySlug(slug)?.name);
      return {id:m.characterId,name:m.name,problem:partyBags.problems[m.characterId],bag,shown:bag?.items.filter(i=>(i.name+' '+(i.within??'')).toLowerCase().includes(wanted))??[]};
    }).sort((a,b)=>a.name.localeCompare(b.name));
  });
  const purse=$derived(coinText(addCoins(bags.flatMap(b=>b.bag?[b.bag.coins]:[]))));
  const found=$derived(bags.filter(b=>!wanted||b.shown.length));
</script>
<div class="bags">
  {#if !wayfarer.linked}
    <p>See what every player carries, straight from their Wayfarer sheets.</p>
    {#if api.backend==='sqlite'}<button class="btn primary" onclick={()=>sync=true}>Connect Wayfarer</button>
    {:else}<p>Wayfarer needs the desktop app.</p>{/if}
  {:else if !wayfarer.heard}<p role="status">{wayfarer.trouble||'Loading players…'}</p>
  {:else if !bags.length}<p>No characters in this campaign yet.</p>
  {:else}
    <label class="search"><Icon name="search" size={15}/><input type="search" aria-label="Find an item" placeholder="Find an item" bind:value={q}/></label>
    {#if purse}<p class="purse"><Icon name="coins" size={15}/><span>Whole party</span><b>{purse}</b></p>{/if}
    {#if wayfarer.trouble}<p role="status" class="issue">{wayfarer.trouble}</p>{/if}
    <div class="list">
      {#each found as b (b.id)}
        <section aria-label={b.name}>
          <header><h3>{b.name}</h3>{#if b.bag}<span>{coinText(b.bag.coins)||'No coins'}</span>{/if}</header>
          {#if b.problem}<p class="issue">Could not read this inventory. {b.problem} <button class="link" onclick={()=>partyBags.again()}>Try again</button></p>{/if}
          {#if !b.bag}{#if !b.problem}<p>Loading…</p>{/if}
          {:else}
            <ul>
              {#each b.shown as i,n (n)}
                {@const entry=i.slug?compendium.bySlug(i.slug):undefined}
                <li>
                  {#if entry}<button class="name" onclick={()=>drawer.showEntry(entry)}>{i.name}</button>{:else}<span class="name">{i.name}</span>{/if}
                  {#if i.attuned}<i>Attuned</i>{:else if i.equipped}<i>Equipped</i>{/if}
                  {#if i.within}<small>in {i.within}</small>{/if}
                  <b title="Quantity">{i.qty}</b>
                </li>
              {:else}<li class="none">Carrying nothing.</li>{/each}
            </ul>
          {/if}
        </section>
      {:else}<p>Nobody has that.</p>{/each}
    </div>
  {/if}
</div>
{#if sync}<WayfarerDialog combat={initiative.combat} close={()=>sync=false}/>{/if}
<style>
  .bags{height:100%;display:flex;flex-direction:column;gap:9px;color:var(--ink);font-size:13px}
  .bags>.btn{align-self:flex-start}
  p{margin:0;color:var(--ink-2);line-height:1.45}
  .search{display:flex;align-items:center;gap:8px;padding:0 9px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-input);color:var(--ink-2)}
  .search:focus-within{border-color:var(--accent)}
  .search input{flex:1;min-width:0;padding:9px 0;border:0;outline:0;background:none;color:var(--ink);font:inherit}
  .purse{display:flex;align-items:center;gap:7px}
  .purse b{margin-left:auto;color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}
  .list{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
  section+section{margin-top:14px}
  header{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding-bottom:4px;border-bottom:1px solid var(--line-strong)}
  h3{margin:0;font:600 17px/1.2 var(--font-display);color:var(--h1);overflow-wrap:anywhere}
  header span{flex:none;color:var(--ink-2);font-size:12px;font-variant-numeric:tabular-nums}
  ul{margin:0;padding:0;list-style:none}
  li{display:flex;align-items:baseline;gap:7px;padding:6px 2px;border-bottom:1px solid var(--line)}
  .name{min-width:0;text-align:left;color:var(--ink);font:inherit;font-weight:550;overflow-wrap:anywhere}
  button.name:hover{color:var(--accent);text-decoration:underline;text-underline-offset:3px}
  li>b{margin-left:auto;font-variant-numeric:tabular-nums}
  i{flex:none;padding:0 6px;border-radius:20px;background:var(--accent-soft);color:var(--accent);font:500 10.5px/1.6 var(--font-ui)}
  small{color:var(--ink-3)}
  .none{color:var(--ink-3)}
  .issue{color:var(--danger)}
  .link{color:inherit;text-decoration:underline;text-underline-offset:3px}
</style>
