<script lang="ts">
  import {app} from '../store.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {compendium,type Entry} from './compendium.svelte';
  import {drawer} from './reference.svelte';
  import {marketPrice,asking,pricePercent,type ShopPricing} from './tableMath';
  import {cardTypeIds} from '../seed';
  import {toolkit,dismiss} from '../toolkit.svelte';
  import {catalogFor,tableKey,type Edits} from './tableLibrary';
  import {quickRoll} from './rollTables';
  import {read} from './readTable';
  import {roll} from './dice';
  import Icon from '../components/Icon.svelte';
  interface Shop extends ShopPricing{detail?:string;id:string;keeper?:string;page?:string;name:string;kind:string;till:number;stock:{slug:string;qty:number}[]}
  compendium.load();
  const kinds:Record<string,string[]>={'General goods':['item','armor','weapon'],Armoury:['weapon','armor'],Supplies:['item'],Herbalist:['item'],Outfitter:['item','weapon'],Curios:['item']};
  const saved=$derived((app.settings.shopsV1 as Shop[]|undefined)??[]);
  const blank=():Shop=>({id:'',name:'',kind:'General goods',percent:100,till:0,stock:[]});
  const initial=()=>{
    const found=saved.find(s=>s.id===toolkit.shop)??saved[0];
    toolkit.shop=undefined;
    return found?$state.snapshot(found):blank();
  };
  let shop=$state<Shop>(initial()),q=$state('');
  $effect(()=>{if(toolkit.shop){shop=initial();q=''}});
  const goods=$derived.by(()=>{
    const seen=new Set<string>();
    return compendium.entries.filter(e=>{
      if(!kinds[shop.kind].includes(e.kind)||!(Number(e.data.cost)>0)||seen.has(e.name))return false;
      const subject=e.name+' '+e.data.type;
      if(shop.kind==='Herbalist'&&!/herb|poison|antitoxin|potion|healer|vial|acid|alchemist|perfume|oil|flask|holy water/i.test(subject))return false;
      if(shop.kind==='Outfitter'&&!/rope|arrows|rations|torch|bedroll|tent|backpack|water|bow|bolt|cloak|climber|coat|lamp|lantern|tinder|blanket/i.test(subject))return false;
      if(shop.kind==='Curios'&&!/spell|book|scroll|arcane|focus|wand|crystal|ink|paper|quill|glass|orb|amulet|relic/i.test(subject))return false;
      if(['General goods','Supplies'].includes(shop.kind)&&['$G','$A','SHP','AIR','VEH'].includes(e.data.type))return false;
      seen.add(e.name);return true;
    });
  });
  const price=(e:Entry)=>asking(Number(e.data.cost),shop);
  function add(e:Entry,qty=1){
    const line=shop.stock.find(r=>r.slug===e.slug);
    if(line)line.qty+=qty;else shop.stock.push({slug:e.slug,qty});
    q='';persist();
  }
  async function merchant(){
    const current=shop;
    try{
      const npc=await quickRoll('NPC','',catalogFor(app.pages,app.settings[tableKey] as Edits),read,roll);
      if(current!==shop)return;
      shop.keeper=npc.parts?.Name||npc.text.split(' · ')[0];
      persist();
    }catch{app.notify('Check the NPC table in Library.','error')}
  }
  function restock(){
    const pool=goods.filter(e=>!shop.stock.some(r=>r.slug===e.slug&&r.qty>0));
    for(let n=0;n<8&&pool.length;n++){
      const [e]=pool.splice(Math.floor(Math.random()*pool.length),1);
      const row=shop.stock.find(r=>r.slug===e.slug);
      const qty=Math.floor(Math.random()*5)+1;
      if(row)row.qty=qty;else shop.stock.push({slug:e.slug,qty});
    }
    persist();
  }
  function persist(){
    if(!shop.name.trim())return;
    shop.id||=crypto.randomUUID();
    app.setSetting('shopsV1',[$state.snapshot(shop),...saved.filter(s=>s.id!==shop.id)]).catch(()=>app.notify('Could not update shop','error'));
  }
  async function note(){
    if(!shop.name.trim())return;
    const title=shop.name.trim();
    drawer.close();
    const existing=app.pages.find(p=>p.id===shop.page)??app.pageByTitle.get(title.toLowerCase());
    if(existing){if(!shop.page&&existing.subtype==='Shop'){shop.page=existing.id;persist()}app.openPage(existing.id);dismiss('Shops');return}
    const body='## Description\n\n## Rumours\n\n## Connections\n';
    const p=await app.newPage(cardTypeIds(app.types).get('location')??'location',title,{subtype:'Shop',body});
    shop.page=p.id;persist();dismiss('Shops');
  }

  let filter=$state('');
  const options=[
    {key:'attitude',label:'Merchant attitude',values:{Friendly:-10,Neutral:0,Wary:15,Hostile:35}},
    {key:'haggle',label:'Haggling outcome',values:{'No deal':0,Persuaded:-10,Favour:-15,Intimidated:-5,Offended:15}}
  ] as const;
  function choose(next?:Shop){
    shop=next?$state.snapshot(next):blank();
    q='';
  }
</script>
<div class="shop">
  <aside>
    <button class="btn small primary" onclick={()=>choose()}><Icon name="plus" size={14}/>New shop</button>
    <select class="input compact" aria-label="Saved shops" value={shop.id}
      onchange={e=>choose(saved.find(s=>s.id===e.currentTarget.value))}>
      <option value="">New shop</option>
      {#each saved as s (s.id)}
        <option value={s.id}>{s.name} · {s.kind} · {s.stock.length} lines</option>
      {/each}
    </select>
    <input class="input" placeholder="Find a shop" type="search" bind:value={filter}/>
    {#each saved.filter(s=>s.name.toLowerCase().includes(filter.trim().toLowerCase())) as s (s.id)}
      <button class="record" class:active={s.id===shop.id} onclick={()=>choose(s)}>
        {s.name}<small>{s.kind} · {s.stock.length} lines</small>
      </button>
    {/each}
  </aside>
  <article>
  <div class="line">
    <input class="title" aria-label="Shop name" placeholder="Name your shop" bind:value={shop.name} onchange={persist}/>
    <button class="btn small" disabled={!shop.name.trim()} onclick={note}>{app.pages.some(p=>p.id===shop.page)||app.pageByTitle.has(shop.name.trim().toLowerCase())?'Open note':'Create shop note'}</button>
    <button class="btn small" disabled={!shop.id} onclick={e=>showMenu(e,[{label:'Delete shop',danger:true,confirm:true,run:async()=>{await app.setSetting('shopsV1',saved.filter(s=>s.id!==shop.id));shop=blank()}}])}>Delete</button>
  </div>
  <div class="line">
    <select class="input" aria-label="Trade" bind:value={shop.kind} onchange={()=>queueMicrotask(persist)}>
      {#each Object.keys(kinds) as k}<option>{k}</option>{/each}
    </select>
    <input class="input" aria-label="Merchant" placeholder="Merchant" bind:value={shop.keeper} onchange={persist}/>
    <button class="btn small" onclick={merchant}>Roll merchant</button>
    <input class="input" aria-label="Detail" placeholder="Shop detail" bind:value={shop.detail} onchange={persist}/>
  </div>
  <div class="pricing">
    {#each options as group}
      <div class="choices">
        {group.label}
        <div>
          {#each Object.entries(group.values) as [label,value]}
            <button aria-pressed={(shop[group.key]??0)===value} onclick={()=>{shop[group.key]=value;persist()}}>
              {label}<small>{value>0?'+':''}{value}%</small>
            </button>
          {/each}
        </div>
      </div>
    {/each}
    <div class="line">
      <label>Base price % <input class="input" type="number" min="1" max="1000" value={shop.percent} onchange={e=>{shop.percent=Math.max(1,Math.min(1000,+e.currentTarget.value));e.currentTarget.value=String(shop.percent);persist()}}/></label>
      <strong>Asking {pricePercent(shop)}%</strong>
    </div>
  </div>
  <div class="line">
    <h3>Stock</h3>
    <span>{shop.stock.reduce((n,r)=>n+r.qty,0)} items</span>
    <strong>Sales · {marketPrice(shop.till)}</strong>
    <button class="btn small primary" disabled={!goods.length||!shop.name.trim()} onclick={restock}>Restock</button>
  </div>
  <input class="input" type="search" placeholder="Find goods to stock" disabled={!shop.name.trim()} bind:value={q}/>
  {#if compendium.status==='missing'}<p>Choose a shared folder with compendium.json.gz in Settings.</p>{/if}
  {#if q.trim()}
    <section>
      {#each goods.filter(e=>e.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0,30) as item}
        <button onclick={()=>add(item)}>{item.name}<span>{marketPrice(price(item))} ＋</span></button>
      {:else}No priced goods match this trade.{/each}
    </section>
  {/if}
  {#if shop.stock.length}<div class="row labels"><span>Item</span><span>Stock</span><span>Base</span><span>Asking</span><span class="range">Haggle range</span></div>{/if}
  {#each shop.stock as r,i (r.slug)}
    {@const item=compendium.bySlug(r.slug)}
    <div class="row">
      {#if item}
        <button class="name" onclick={()=>drawer.showEntry(item)}>{item.name}</button>
        <input class="input" type="number" aria-label={item.name+' in stock'} min="0" value={r.qty} onchange={e=>{r.qty=Math.max(0,Math.floor(+e.currentTarget.value));e.currentTarget.value=String(r.qty);persist()}}/>
        <span>{marketPrice(Math.round(item.data.cost*100))}</span>
        <b>{marketPrice(price(item))}</b>
        <span class="range">{marketPrice(asking(item.data.cost,shop,-15))} – {marketPrice(asking(item.data.cost,shop,15))}</span>
        <button class="btn small" disabled={!r.qty||!shop.name.trim()} onclick={()=>{r.qty--;shop.till+=price(item);persist()}}>Sell</button>
      {:else}Unavailable · {r.slug}{/if}
      <button class="btn icon ghost" aria-label="Remove from stock" onclick={()=>{shop.stock.splice(i,1);persist()}}><Icon name="x" size={14}/></button>
    </div>
  {/each}
  </article>
</div>
<style>
  .shop{display:grid;grid-template-columns:200px minmax(0,1fr);gap:22px;font-size:13px}
  aside,article{display:grid;align-content:start;min-width:0;gap:10px}
  aside{padding-right:16px;border-right:1px solid var(--line)}
  .record{text-align:left;padding:10px;color:var(--ink);font-weight:600;border-left:2px solid transparent;overflow-wrap:anywhere}
  .record.active,.choices button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  .record:hover,.choices button:hover{box-shadow:inset 0 0 0 1px var(--accent)}
  small{display:block;font-size:11px;margin-top:4px;font-weight:400}
  .line,label{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
  .title,h3{font:600 23px var(--font-display);color:var(--h1);margin:0}
  .title{font-size:29px;border:0;background:none;min-width:170px;flex:1;padding:5px 0}
  .line>select{width:auto}
  .line>input.input{flex:1;min-width:130px}
  .input{min-width:0}
  .pricing{display:grid;grid-template-columns:4fr 5fr;gap:14px;background:var(--bg-raised);border:1px solid var(--line);padding:14px;margin:5px 0 11px;font-size:12px}
  .pricing .line{grid-column:1/-1}
  .choices>div{display:flex;flex-wrap:wrap;margin-top:6px}
  .choices button{flex:1;padding:7px 5px;color:var(--ink);border:1px solid var(--line);margin-left:-1px}
  .name{text-align:left;color:var(--accent);font-weight:600;overflow-wrap:anywhere}
  strong{margin-left:auto;font-size:12px}
  label input{width:70px}
  .row{display:grid;grid-template-columns:minmax(90px,1.45fr) 58px 1fr 1fr 1.85fr 53px 29px;align-items:center;gap:10px;border-bottom:1px solid var(--line);padding:0 4px 8px;font-variant-numeric:tabular-nums}
  .labels{font-size:10px;text-transform:uppercase;letter-spacing:.07em;font-weight:600;color:var(--ink-2);padding-top:8px}
  b{color:var(--accent)}
  @container(max-width:1020px){.pricing{grid-template-columns:1fr}.range{display:none}.row{grid-template-columns:minmax(90px,1.45fr) 58px 1fr 1fr 53px 29px}}
  .compact{display:none}
  @container(max-width:820px){
    .shop{grid-template-columns:1fr;gap:12px}
    aside{display:flex;padding:0;border:0;align-items:center}
    aside button{flex:none}
    .compact{display:block;flex:1}
    aside input,.record{display:none}
  }
  @container(max-width:520px){.row{grid-template-columns:1fr 54px 1fr auto 26px;gap:4px}.row>:nth-child(3){display:none}}
  section{max-height:184px;overflow:auto}
  section button{display:flex;justify-content:space-between;width:100%;color:var(--ink);padding:7px}
  section button:hover{background:var(--accent-soft)}
</style>
