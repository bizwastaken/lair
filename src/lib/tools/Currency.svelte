<script lang="ts">
  import {app} from '../store.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {toolkit} from '../toolkit.svelte';
  import {standard,exchange,purseValue,type Purse} from './currency';
  import {isPartyMember} from '../noteFolders';
  import CurrencyEditor from './CurrencyEditor.svelte';
  import Icon from '../components/Icon.svelte';

  const purse=$derived((app.settings.purseV1 as Purse|undefined)??{amounts:{}});
  const all=$derived([standard,...purse.currencies??[]]);
  let source=$state(''),target=$state(''),manage=$state(false);
  const from=$derived(all.find(c=>c.id===(source||purse.defaultId))??standard);
  const to=$derived(all.find(c=>c.id===target)??from);
  const amounts=$derived(from.id===standard.id?purse.amounts:purse.balances?.[from.id]??{});
  const count=$derived(app.pages.filter(p=>isPartyMember(p.subtype)).length||1);
  const split=$derived(purse.size||count);
  const value=$derived(purseValue(from,amounts));
  const total=$derived(exchange(value,to,split,purse.electrum));
  const fmt=(v:number)=>v.toLocaleString(undefined,{maximumFractionDigits:4});

  function select(id:string){source=id;target=''}
  $effect(()=>{
    if(!toolkit.currencies)return;
    manage=true;
    toolkit.currencies=undefined;
  });
  $effect(()=>{
    if(!toolkit.currencyTarget)return;
    select(toolkit.currencyTarget);
    toolkit.currencyTarget=undefined;
  });

  async function update(patch:Partial<Purse>){
    const previous=app.settings.purseV1;
    const next=$state.snapshot({...purse,...patch});
    const saving=app.setSetting('purseV1',next);
    const written=app.settings.purseV1;
    try{await saving;return true}
    catch{
      if(app.settings.purseV1===written)app.settings.purseV1=previous;
      app.notify('Could not update the purse.','error');
      return false;
    }
  }
  function setAmounts(next:Record<string,number>){
    return update(from.id===standard.id?{amounts:next}:{balances:{...purse.balances,[from.id]:next}});
  }
  function clear(e:MouseEvent){
    if(!app.prefs.purseAsk)return void setAmounts({});
    showMenu(e,[{head:'Clear every coin?',icon:'coins'},{label:'Clear coins',icon:'rotate-ccw',danger:true,run:()=>{void setAmounts({})}}]);
  }
  function setCoin(input:HTMLInputElement,id:string){
    const next={...amounts};
    if(!input.value)delete next[id];
    else{
      const limit=Math.min(999999999,Math.floor(Number.MAX_SAFE_INTEGER/from.coins.reduce((n,c)=>n+c.rate,0)));
      next[id]=Math.max(0,Math.min(limit,Math.trunc(input.valueAsNumber)));
      input.value=String(next[id]);
    }
    void setAmounts(next);
  }
</script>

<div class="money">
  {#if manage}
    <CurrencyEditor {purse} {all} cancel={()=>manage=false} done={async(patch,id)=>{
      if(!await update(patch))return false;
      select(id);manage=false;return true;
    }}/>
  {:else}
    <header>
      {#if all.length>1}
        <select class="input" aria-label="Purse currency" value={from.id} onchange={e=>select(e.currentTarget.value)}>
          {#each all as c}<option value={c.id}>{c.name}</option>{/each}
        </select>
      {:else}<h3>{from.name}</h3>{/if}
      <button class="btn small ghost" onclick={()=>manage=true}><Icon name="settings" size={14}/>Currencies</button>
      <button class="btn icon ghost" title="Clear coins" disabled={!value} onclick={clear}><Icon name="rotate-ccw" size={15}/></button>
    </header>
    <div class="coins">
      {#each from.coins as c (c.id)}
        <label><b>{c.code}</b><span>{c.name}</span>
          <input class="input" type="number" min="0" max="999999999" step="1" placeholder="0" aria-label={c.name}
            value={amounts[c.id]??''} oninput={e=>setCoin(e.currentTarget,c.id)}/>
        </label>
      {/each}
    </div>
    {#if all.length>1}
      <label class="convert">Pay out in
        <select class="input" value={to.id} onchange={e=>target=e.currentTarget.value}>
          {#each all as c}<option value={c.id}>{c.name}</option>{/each}
        </select>
      </label>
    {/if}
    <section aria-live="polite">
      <div class="line"><span>Total</span><strong>{total.total}</strong></div>
      {#if app.prefs.purseSplit}
      <label class="line">Split between
        <input aria-label="Split between" class="input" type="number" min="1" max="999" value={purse.size??count}
          oninput={e=>update({size:e.currentTarget.value?Math.max(1,Math.min(999,Math.trunc(e.currentTarget.valueAsNumber))):undefined})}
          onblur={e=>e.currentTarget.value=String(split)}/>
      </label>
      <div class="line payout"><span>Each player</span><strong>{total.share}</strong></div>
      {#if total.remainder}<div class="line"><span>Left over</span><span>{total.left}</span></div>{/if}
      {/if}
    </section>
    <details>
      <summary>Coin values</summary>
      <table>
        <thead><tr><th>Coin</th><th>In CP</th><th>Total</th>{#if app.prefs.purseSplit}<th>Each</th>{/if}</tr></thead>
        <tbody>{#each to.coins as c}
          <tr><td>{c.code}</td><td>{fmt(c.rate)}</td><td>{fmt(value/c.rate)}</td>{#if app.prefs.purseSplit}<td>{fmt(total.each/c.rate)}</td>{/if}</tr>
        {/each}</tbody>
      </table>
      {#if to.id===standard.id}
        <label class="check"><input type="checkbox" checked={purse.electrum??false} onchange={e=>update({electrum:e.currentTarget.checked})}/> Include electrum in payouts</label>
      {/if}
    </details>
  {/if}
</div>

<style>
  .money{display:grid;gap:12px;grid-template-columns:minmax(0,1fr);font:13px/1.45 var(--font-ui);color:var(--ink);font-variant-numeric:tabular-nums}
  header,.line,.convert,.check{display:flex;align-items:center;gap:7px;justify-content:space-between}
  header{gap:3px}
  header h3{font:600 19px var(--font-display);margin:4px auto 0 0}
  .input{min-width:0;font-size:13px;padding:6px 8px}
  header select{flex:1}
  .coins{display:grid;gap:6px}
  .coins label{display:grid;align-items:center;grid-template-columns:48px minmax(0,1fr) 36%;gap:9px}
  b{font-size:11px;letter-spacing:.04em;text-align:center;color:var(--accent);background:var(--bg-embed);padding:4px 2px;border-radius:var(--radius-sm)}
  input[type=number],strong{text-align:right}
  section{background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);padding:13px;display:grid;gap:9px}
  .line input{width:65px}
  .line span:first-child,.convert{white-space:nowrap}
  .convert select{width:62%}
  .line span:last-child{text-align:right}
  strong,b,.coins span,td{overflow-wrap:anywhere}
  .payout{border-top:1px solid var(--line-strong);padding-top:12px}
  .payout strong{font:600 20px/1.2 var(--font-display);color:var(--h1)}
  summary{cursor:pointer;color:var(--accent);font-weight:550}
  table{margin-top:10px;width:100%;text-align:right;border-collapse:collapse;font-size:12px;table-layout:fixed}
  td,th{padding:4px 2px}
  th{border-bottom:1px solid var(--line);color:var(--ink-2);font-weight:500}
  th:first-child,td:first-child{text-align:left;width:16%;color:var(--accent)}
  th:nth-child(2){width:20%}
  .check{justify-content:flex-start;accent-color:var(--accent);margin-top:9px}
</style>
