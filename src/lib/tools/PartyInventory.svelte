<script lang="ts">
  // Every player's items and coins, from their Wayfarer sheets.
  import {untrack} from 'svelte';
  import {api} from '../api';
  import {app} from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import CoinIcon from './CoinIcon.svelte';
  import CoinRow from './CoinRow.svelte';
  import WayfarerDialog from './WayfarerDialog.svelte';
  import {compendium} from './compendium.svelte';
  import {initiative} from './initiative.svelte';
  import {partyBags} from './partyBags.svelte';
  import {COINS,addCoins,coinChange,readBag,type Bag,type BagChange,type BagItem,type Coin} from './partyBags';
  import {sourceName} from './referenceFormat';
  import {findItems,itemsIn} from './itemSearch';
  import {drawer} from './reference.svelte';
  import {wayfarer} from './wayfarer.svelte';
  void compendium.load();
  let q=$state(''),sync=$state(false);
  $effect(()=>{void wayfarer.linked;void wayfarer.party;untrack(()=>partyBags.refresh())});
  // One thing open for changing at a time.
  let edit=$state<{id:string;what:'add'|'coins'|'item';at?:number}>(),busy=$state(false),wrong=$state('');
  let qty=$state<number|null>(1),name=$state(''),picked=$state<{name:string;slug:string;source:string}>();
  let purseEdit=$state<Record<Coin,number|null>>({pp:0,gp:0,ep:0,sp:0,cp:0});
  const catalogue=$derived(edit?.what==='add'?itemsIn(compendium.entries,true):[]);
  const offers=$derived(edit?.what==='add'&&name.trim().length>1&&picked?.name!==name?findItems(catalogue,name).slice(0,40):[]);
  const whole=(n:number|null,low:number)=>n!==null&&Number.isSafeInteger(n)&&n>=low;
  const isOpen=(id:string,what:string,at?:number)=>edit?.id===id&&edit.what===what&&edit.at===at;
  function open(id:string,what:'add'|'coins'|'item',bag:Bag,item?:BagItem){
    if(isOpen(id,what,item?.at)){edit=undefined;return}
    edit={id,what,at:item?.at};wrong='';name='';picked=undefined;qty=item?.qty??1;
    for(const c of COINS)purseEdit[c]=bag.coins[c]??0;
    before=bag.coins;
  }
  // The purse as it was when opened, so coins a player spends meanwhile stay spent.
  let before:Bag['coins']={};
  async function send(change:BagChange){
    if(!edit||busy)return;
    busy=true;wrong='';
    const mine=edit,problem=await partyBags.change(edit.id,change);
    busy=false;
    if(edit!==mine){if(problem)app.notify(problem,'error');return}
    if(problem&&mine.what!=='item')wrong=problem;
    else{edit=undefined;if(problem)app.notify(problem,'error')}
  }
  function saveCoins(){
    const to=Object.fromEntries(COINS.map(c=>[c,purseEdit[c]??0]));
    const coins=coinChange(before,to);
    if(Object.keys(coins).length)void send({action:'coins',coins});else edit=undefined;
  }
  function saveItem(i:BagItem,to:number){if(to===i.qty)edit=undefined;else void send({action:'quantity',index:i.at,item:i.key,from:i.qty,to})}
  const saveNew=()=>void send({action:'add',name:name.trim(),...picked?.name===name&&{item:'[['+picked.slug+']]'},qty:qty!});
  const focus=(node:HTMLInputElement)=>{node.focus();node.select()};
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();edit=undefined}};
  const wanted=$derived(q.trim().toLowerCase());
  const bags=$derived.by(()=>{
    void compendium.status;
    return wayfarer.party.map(m=>{
      const held=partyBags.held[m.characterId];
      const bag=held&&readBag(held,slug=>compendium.bySlug(slug)?.name);
      return {id:m.characterId,name:m.name,problem:partyBags.problems[m.characterId],bag,shown:bag?.items.filter(i=>(i.name+' '+(i.within??'')).toLowerCase().includes(wanted))??[]};
    }).sort((a,b)=>a.name.localeCompare(b.name));
  });
  const purse=$derived(addCoins(bags.flatMap(b=>b.bag?[b.bag.coins]:[])));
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
    {#if Object.keys(purse).length}<p class="purse"><span>Whole party</span><b><CoinRow coins={purse} size={17}/></b></p>{/if}
    {#if wayfarer.trouble}<p role="status" class="issue">{wayfarer.trouble}</p>{/if}
    <div class="list">
      {#each found as b (b.id)}
        <section aria-label={b.name}>
          <header><h3>{b.name}</h3>{#if b.bag}{@const bag=b.bag}{#if wayfarer.canChange}
            <button class="money" title="Change coins" aria-expanded={isOpen(b.id,'coins')} onclick={()=>open(b.id,'coins',bag)}><CoinRow coins={bag.coins}/></button>
            <button class="btn icon small ghost" title="Add an item" aria-label={'Add an item to '+b.name} aria-expanded={isOpen(b.id,'add')} onclick={()=>open(b.id,'add',bag)}><Icon name="plus" size={14}/></button>
          {:else}<CoinRow coins={bag.coins}/>{/if}{/if}</header>
          {#if isOpen(b.id,'coins')}
            <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
            <form onsubmit={e=>{e.preventDefault();saveCoins()}} onkeydown={escape}>
              <div class="coins">{#each COINS as c (c)}<label><CoinIcon coin={c} size={20}/><input class="input" type="number" min="0" step="1" bind:value={purseEdit[c]}/></label>{/each}</div>
              <div class="row"><button class="btn small primary" disabled={busy||COINS.some(c=>!whole(purseEdit[c]??0,0))}>Save</button><button type="button" class="btn small ghost" onclick={()=>edit=undefined}>Cancel</button></div>
              {#if wrong}<p class="issue" role="alert">{wrong}</p>{/if}
            </form>
          {:else if isOpen(b.id,'add')}
            <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
            <form onsubmit={e=>{e.preventDefault();saveNew()}} onkeydown={escape}>
              <div class="row"><input class="input" aria-label="Item" placeholder="Item name" maxlength="150" bind:value={name} oninput={()=>picked=undefined} use:focus/><input class="input qty" type="number" min="1" step="1" aria-label="Quantity" bind:value={qty}/></div>
              {#if picked?.name===name}<small>{picked.source}</small>{/if}
              {#if offers.length}<div class="offers">{#each offers as o (o.entry.slug)}<button type="button" onclick={()=>{name=o.entry.name;picked={name:o.entry.name,slug:o.entry.slug,source:sourceName(o.entry)}}}>{o.entry.name}<small>{sourceName(o.entry)||o.kind}</small></button>{/each}</div>{/if}
              <div class="row"><button class="btn small primary" disabled={busy||!name.trim()||/\[\[|\]\]/.test(name)||!whole(qty,1)}>Add</button><button type="button" class="btn small ghost" onclick={()=>edit=undefined}>Cancel</button></div>
              {#if wrong}<p class="issue" role="alert">{wrong}</p>{/if}
            </form>
          {/if}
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
                  {#if isOpen(b.id,'item',i.at)}
                    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                    <form class="row amount" onsubmit={e=>{e.preventDefault();saveItem(i,qty!)}} onkeydown={escape}>
                      <input class="input qty" type="number" min="1" step="1" aria-label={'Quantity of '+i.name} bind:value={qty} use:focus/>
                      <button class="btn small primary" disabled={busy||!whole(qty,1)}>Save</button>
                      <button type="button" class="btn small danger" disabled={busy} onclick={()=>saveItem(i,0)}>Remove</button>
                    </form>
                  {:else if wayfarer.canChange}<button class="count" title="Change quantity or remove" aria-label={i.name+', quantity '+i.qty+', change'} onclick={()=>open(b.id,'item',b.bag!,i)}>{i.qty}</button>
                  {:else}<b title="Quantity">{i.qty}</b>{/if}
                </li>
              {:else}<li class="none">No items.</li>{/each}
            </ul>
          {/if}
        </section>
      {:else}<p>No matches.</p>{/each}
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
  header :global(.held){color:var(--ink-2);font-size:12px}
  ul{margin:0;padding:0;list-style:none}
  li{display:flex;align-items:baseline;gap:7px;padding:6px 2px;border-bottom:1px solid var(--line)}
  .name{min-width:0;text-align:left;color:var(--ink);font:inherit;font-weight:550;overflow-wrap:anywhere}
  button.name:hover{color:var(--accent);text-decoration:underline;text-underline-offset:3px}
  li>b{margin-left:auto;font-variant-numeric:tabular-nums}
  i{flex:none;padding:0 6px;border-radius:20px;background:var(--accent-soft);color:var(--accent);font:500 10.5px/1.6 var(--font-ui)}
  small{color:var(--ink-3)}
  .money,.count{border-radius:var(--radius-sm);color:var(--ink-2);font:12px var(--font-ui);font-variant-numeric:tabular-nums}
  .money{margin-left:auto;padding:2px 6px}
  .count{margin-left:auto;min-width:30px;padding:1px 6px;border:1px solid var(--line);color:var(--ink);font-weight:600}
  .money:hover,.count:hover{background:var(--accent-soft);color:var(--ink)}
  header .btn.icon{align-self:center}
  li{flex-wrap:wrap}
  form{display:flex;flex-direction:column;gap:7px;padding:8px 2px}
  form.amount{margin-left:auto;padding:0}
  .row{display:flex;flex-direction:row;align-items:center;gap:6px}
  .input{min-width:0;margin:0;padding:5px 7px;font-size:12.5px}
  .input.qty{flex:none;width:64px}
  .coins{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}
  .coins label{display:flex;flex-direction:column;align-items:center;gap:4px}
  .coins .input{width:100%}
  .offers{max-height:12rem;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;border:1px solid var(--line);border-radius:var(--radius-sm)}
  .offers button{flex:none;display:flex;justify-content:space-between;gap:8px;padding:5px 8px;text-align:left;color:var(--ink);font-size:12.5px}
  .offers button:hover,.offers button:focus-visible{background:var(--accent-soft)}
  .none{color:var(--ink-3)}
  .issue{color:var(--danger)}
  .link{color:inherit;text-decoration:underline;text-underline-offset:3px}
</style>
