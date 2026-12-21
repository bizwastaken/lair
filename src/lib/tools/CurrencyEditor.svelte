<script lang="ts">
  import { app } from '../store.svelte';
  import { cardTypeIds } from '../seed';
  import { standard,validateCurrency,type Currency,type Denomination,type Purse } from './currency';
  import Icon from '../components/Icon.svelte';

  let {purse,all,done,cancel}:{
    purse:Purse; all:Currency[];
    done:(change:Partial<Purse>,id:string)=>Promise<boolean>;
    cancel:()=>void;
  }=$props();

  const atlas=$derived(cardTypeIds(app.types).get('location'));
  const places=$derived(app.pages.filter(p=>p.type_id===atlas).sort((a,b)=>a.title.localeCompare(b.title)));
  let draft=$state<Currency>();
  let query=$state(''),primary=$state(false),busy=$state(false),confirm=$state(false);
  const issue=$derived(draft?validateCurrency(draft,all):'');
  const results=$derived(places.filter(p=>!draft?.nations.includes(p.id)&&
    (p.title+' '+p.subtype).toLowerCase().includes(query.toLowerCase().trim())).slice(0,8));
  function coin(code='',name='',rate=1):Denomination{return {id:crypto.randomUUID(),code,name,rate}}
  function edit(currency?:Currency){
    draft=currency?$state.snapshot(currency):{id:crypto.randomUUID(),name:'',nations:[],coins:[
      coin('CR','Crown',100),coin('SH','Shilling',10),coin('P','Penny',1)
    ]};
    primary=draft.id===purse.defaultId;
    confirm=false;
    query='';
  }
  async function save(remove=false){
    if(!draft||busy||(!remove&&issue))return;
    busy=true;
    const id=draft.id;
    const currencies=(purse.currencies??[]).filter(c=>c.id!==id);
    const balances={...purse.balances};
    if(remove)delete balances[id];
    else{
      const coins=draft.coins.map(c=>({...c,name:c.name.trim(),code:c.code.trim().toUpperCase()})).sort((a,b)=>b.rate-a.rate);
      currencies.push({id,name:draft.name.trim(),coins,nations:[...draft.nations]});
      balances[id]=Object.fromEntries(coins.map(c=>[c.id,balances[id]?.[c.id]??0]));
    }
    const fallback=purse.defaultId===id?standard.id:purse.defaultId??standard.id;
    const defaultId=primary&&!remove?id:fallback;
    await done({currencies,balances,defaultId},remove?defaultId:id);
    busy=false;
  }
</script>

{#if !draft}
  <header><h3>Currencies</h3><button class="btn small ghost" onclick={cancel}>Done</button></header>
  <label>Campaign default
    <select class="input" value={purse.defaultId??standard.id} onchange={e=>done({defaultId:e.currentTarget.value},e.currentTarget.value)}>
      {#each all as c}<option value={c.id}>{c.name}</option>{/each}
    </select>
  </label>
  {#each all as c (c.id)}
    <div class="system">
      <div><strong>{c.name}</strong>
        <small>{c.coins.map(x=>x.code).join(' · ')}</small>
        {#if c.nations.length}<small>{c.nations.map(id=>app.pageById.get(id)?.title).filter(Boolean).join(', ')}</small>{/if}
      </div>
      {#if c.id!==standard.id}<button class="btn small" aria-label={'Edit '+c.name} onclick={()=>edit(c)}>Edit</button>{/if}
    </div>
  {/each}
  <button class="btn small primary" onclick={()=>edit()}><Icon name="plus" size={14}/>New currency</button>
{:else}
  <header><h3>{all.some(c=>c.id===draft?.id)?'Edit currency':'New currency'}</h3>
    <button class="btn small ghost" disabled={busy} onclick={()=>draft=undefined}>Cancel</button>
  </header>
  <label>Currency name<input class="input" placeholder="Royal coinage" maxlength="50" bind:value={draft.name}/></label>
  <label class="tick"><input type="checkbox" bind:checked={primary}/>Use as campaign default</label>
  <div class="coins">
    <span>Code</span><span>Coin name</span><span>Value in CP</span><span></span>
    {#each draft.coins as c,i (c.id)}
      <input class="input" aria-label={'Coin code '+(i+1)} maxlength="6" bind:value={c.code}/>
      <input class="input" aria-label={'Coin name '+(i+1)} maxlength="36" bind:value={c.name}/>
      <input class="input" aria-label={'Copper value '+(i+1)} type="number" min="1" max="1000000" bind:value={c.rate}/>
      {@const held=purse.balances?.[draft.id]?.[c.id]}
      <button class="btn ghost icon" disabled={!!held||draft.coins.length===1}
        title={held?'Clear this coin from the purse first':'Remove coin'} aria-label={'Remove coin '+(i+1)} onclick={()=>draft?.coins.splice(i,1)}><Icon name="x" size={14}/></button>
    {/each}
  </div>
  <small>1 GP equals 100 CP. Coin values are shared across this campaign.</small>
  {#if draft.coins.length<12}<button class="btn small" onclick={()=>draft?.coins.push(coin())}><Icon name="plus" size={13}/>Add coin</button>{/if}
  <label>Nations <small>Optional</small>
    <input class="input" type="search" placeholder="Find a nation or Atlas location…" bind:value={query}/>
  </label>
  {#if query.trim()}
    <div class="matches">
      {#each results as p}
        <button onclick={()=>{draft?.nations.push(p.id);query=''}}>{p.title}<small>{p.subtype}</small></button>
      {:else}<small>No matching Atlas notes.</small>{/each}
    </div>
  {/if}
  {#each draft.nations as id,i}
    <div class="place">{app.pageById.get(id)?.title??'Missing location'}
      <button class="btn ghost icon" title="Unlink location" onclick={()=>draft?.nations.splice(i,1)}><Icon name="x" size={13}/></button>
    </div>
  {/each}
  {#if issue}<small role="alert">{issue}</small>{/if}
  <footer>
    {#if all.some(c=>c.id===draft?.id)}
      <button class="btn ghost small" disabled={busy} onclick={()=>confirm?save(true):confirm=true}>{confirm?'Confirm deletion':'Delete'}</button>
    {/if}
    <button class="btn small primary" disabled={busy||!!issue} onclick={()=>save()}>Save currency</button>
  </footer>
  {#if confirm}<small role="alert">Deleting this currency also removes its purse and nation links. <button onclick={()=>confirm=false}>Cancel</button></small>{/if}
{/if}

<style>
  header,footer,.system,.place,.matches button,.tick{display:flex;align-items:center;justify-content:space-between;gap:7px}
  h3{font:600 20px var(--font-display);margin:0}
  .system{padding:9px 0;border-top:1px solid var(--line);overflow-wrap:anywhere}
  small{color:var(--ink-2);font-size:12px}
  .system small{display:block;margin-top:4px}
  label{font-weight:550}
  label small{margin-left:5px;font-weight:400}
  label .input{margin-top:6px;display:block;width:100%}
  .tick{justify-content:flex-start;font-weight:400;accent-color:var(--accent)}
  .coins{display:grid;grid-template-columns:minmax(42px,.75fr) minmax(70px,1.6fr) minmax(70px,1fr) 26px;gap:6px;align-items:center;color:var(--ink-2);font-size:12px}
  .input{min-width:0;font-size:13px;padding:6px}
  .matches{max-height:156px;overflow:auto}
  .matches button,.place{width:100%;text-align:left;overflow-wrap:anywhere;border-bottom:1px solid var(--line);padding:5px 2px}
  .matches button:hover{color:var(--accent);background:var(--bg-embed)}
  footer{margin-top:6px}
  footer .primary{margin-left:auto}
  [role=alert]{color:var(--danger)}
</style>
