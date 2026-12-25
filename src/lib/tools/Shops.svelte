<script lang="ts">
  import {untrack} from 'svelte';
  import {app} from '../store.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import StarterNote from './StarterNote.svelte';
  import {compendium,type Entry} from './compendium.svelte';
  import {drawer} from './reference.svelte';
  import {sellOne,reverseSale,pricePercent,shopCatalogue,copper,priceText,stockPrice,basePrice,type Shop,type StockLine} from './tableMath';
  import {localPrice} from './currency';
  import {shopCurrency} from './shopCurrency.svelte';
  import {cardTypeIds} from '../seed';
  import {toolkit,dismiss,showTool} from '../toolkit.svelte';
  import {catalogFor,tableKey,type Edits} from './tableLibrary';
  import {quickRoll,generate} from './rollTables';
  import {read} from './readTable';
  import {roll} from './dice';
  import Icon from '../components/Icon.svelte';
  let customPrice=$state(''),rolling=$state(false);
  let latest=$state('');
  compendium.load();
  const kinds=['General goods','Armoury','Herbalist','Supplies','Outfitter','Curios'];
  const saved=$derived((app.settings.shopsV1 as Shop[]|undefined)??[]);
  const blank=():Shop=>({id:'',name:'',kind:app.prefs.shopTrade,percent:app.prefs.shopPercent,till:0,stock:[]});
  const initial=()=>{
    const found=saved.find(s=>s.id===toolkit.shop)??saved[0];
    toolkit.shop=undefined;
    return found?$state.snapshot(found):blank();
  };
  const initialShop=initial();
  let shop=$state<Shop>(initialShop),q=$state('');
  const money=shopCurrency(()=>shop);
  const price=(cp:number)=>localPrice(cp,money.current);
  $effect(()=>{if(toolkit.shop)choose(initial())});
  const catalog=$derived(catalogFor(app.pages,app.settings[tableKey] as Edits));
  let trade=$state(untrack(()=>app.prefs.shopTrade)),count=$state(untrack(()=>app.prefs.shopLines));
  let generator=$state(!initialShop.id);
  const stockFor=(key:string)=>catalog.find(s=>s.folder==='Shops'&&s.name===key);
  function stockOptions(key:string){
    const source=stockFor(key);
    return shopCatalogue(source?.body??'');
  }
  const goods=$derived.by(()=>{
    const seen=new Set<string>();
    return compendium.entries.filter(e=>{
      if(!['item','weapon','armor'].includes(e.kind)||!copper(e.data.cost)||seen.has(e.name))return false;
      seen.add(e.name);return true;
    });
  });
  const inventory=$derived(shop.stock.map(line=>{
    const item=compendium.bySlug(line.slug);
    const cost=item?.data.cost;
    return {line,item,cost,name:line.name??item?.name,base:basePrice(line,cost),price:stockPrice(line,cost,shop)};
  }));
  const value=$derived(inventory.reduce((sum,row)=>sum+row.price*row.line.qty,0));
  const variation=()=>Math.floor(Math.random()*(app.prefs.shopVariation*2+1))-app.prefs.shopVariation;
  function editPrice(line:StockLine,input:HTMLInputElement,base:number){
    const next=copper(input.value);
    if(next){line.baseCp=next;persist()}
    else app.notify('Enter a positive price such as 2 gp 5 sp.','error');
    input.value=priceText(next??base);
  }
  function custom(){
    const cp=copper(customPrice);
    if(!cp||!q.trim())return;
    shop.stock.push({slug:'custom-'+crypto.randomUUID(),name:q.trim(),baseCp:cp,qty:1});
    q='';customPrice='';persist();
  }
  function sell(line:StockLine,cp:number,name:string){
    if(!cp||!line.qty)return;
    latest=crypto.randomUUID();
    sellOne(shop,line,cp,name,latest,Date.now());
    persist();
  }
  const sale=$derived(shop.sales?.find(s=>s.id===latest));
  const soldAt=(at:number)=>new Date(at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  function undoSale(id:string){reverseSale(shop,id);persist()}
  const shopNames:Record<string,string>={'General goods':'General Store',Armoury:'Blacksmith',Supplies:'General Store',Herbalist:'Alchemist',Outfitter:'Tailor',Curios:'Magic Shop'};
  async function rollShop(){
    const current=shop;
    if(rolling||!stockOptions(trade).length)return;
    rolling=true;
    try{
      const kind=trade;
      async function draw(path:string){
        const src=catalog.find(s=>s.folder+'/'+s.name===path);
        if(!src)throw Error(path);
        return (await generate(src,(await read(src))[0],catalog,read,roll)).text;
      }
      const [title,npc,detail]=await Promise.all([draw('Names/Shops/'+shopNames[kind]+' Names'),
        quickRoll('NPC','',catalog,read,roll),draw('Details/NPC/Secrets')]);
      if(current!==shop)return;
      const keeper=npc.parts?.Name||npc.text.split(' · ')[0];
      let name=title,index=2;
      while(saved.some(s=>s.name===name)||app.pageByTitle.has(name.toLowerCase()))name=title+' '+index++;
      choose({...blank(),kind,name,keeper,detail:'The merchant '+detail});
      restock(count);
      generator=false;
    }catch{app.notify('Check shop names and NPC details in Roll Tables.','error')}
    finally{rolling=false}
  }
  async function copyStock(){
    const lines=inventory.filter(r=>r.name&&r.price&&r.line.qty>0).map(r=>r.name+' × '+r.line.qty+' · '+price(r.price)+' each');
    try{await navigator.clipboard.writeText([shop.name,...lines].join('\n'));app.notify('Stock list copied.')}
    catch{app.notify('Could not copy the stock list.','error')}
  }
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
  const norm=(name:string)=>name.replaceAll('’',"'").toLowerCase();
  function restock(limit=8){
    const pool=stockOptions(shop.kind).filter(e=>!inventory.some(r=>r.line.qty>0&&r.name&&norm(r.name)===norm(e.name)));
    if(!pool.length){app.notify('No new lines available in this trade.');return}
    for(let n=0;n<limit&&pool.length;n++){
      const [entry]=pool.splice(Math.floor(Math.random()*pool.length),1);
      const item=goods.find(e=>norm(e.name)===norm(entry.name));
      const row=inventory.find(r=>r.name&&norm(r.name)===norm(entry.name));
      const qty=Math.floor(Math.random()*entry.max)+1;
      if(row)row.line.qty=qty;
      else shop.stock.push({slug:item?.slug??'stock-'+crypto.randomUUID(),name:entry.name,baseCp:entry.baseCp,qty,variation:variation()});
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
    if(!p)return;
    shop.page=p.id;persist();dismiss('Shops');
  }

  let filter=$state('');
  const options=[
    {key:'attitude',label:'Merchant attitude',values:{Friendly:-10,Neutral:0,Wary:15,Hostile:35}},
    {key:'haggle',label:'Haggling outcome',values:{'No deal':0,Persuaded:-10,Favour:-15,Intimidated:-5,Offended:15}}
  ] as const;
  function choose(next?:Shop){
    shop=next?$state.snapshot(next):blank();
    generator=!next?.id; latest='';customPrice='';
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
  <details class="generate" bind:open={generator}>
    <summary><Icon name="dices" size={15}/> Roll a new shop <small>{trade} · Up to {count} lines</small></summary>
    <div class="line">
    <select class="input" aria-label="New shop trade" bind:value={trade}>
      {#each kinds as k}<option>{k}</option>{/each}
    </select>
    <label>Stock lines<input type="number" class="input" min="1" max="99" value={count}
      onchange={e=>{count=Math.max(1,Math.min(99,Math.trunc(+e.currentTarget.value)));e.currentTarget.value=String(count)}}/></label>
    <button class="btn small primary" disabled={!stockOptions(trade).length||rolling} onclick={rollShop}><Icon name="dices" size={15}/>Roll new shop</button>
    <button class="btn small ghost" onclick={()=>{toolkit.tableTarget=stockFor(trade)?.key;showTool('Roll Tables')}}>Stock table</button>
    </div>
  </details>
  <div class="line">
    <input class="title" aria-label="Shop name" placeholder="Name your shop" bind:value={shop.name} onchange={persist}/>
    <button class="btn small" disabled={!shop.name.trim()} onclick={note}>{app.pages.some(p=>p.id===shop.page)||app.pageByTitle.has(shop.name.trim().toLowerCase())?'Open note':'Create shop note'}</button>
    <button class="btn small" disabled={!shop.id} onclick={e=>showMenu(e,[{label:'Delete shop',danger:true,confirm:true,run:async()=>{await app.setSetting('shopsV1',saved.filter(s=>s.id!==shop.id));shop=blank()}}])}>Delete</button>
  </div>
  <div class="line">
    <select class="input" aria-label="Shop trade" bind:value={shop.kind} onchange={()=>queueMicrotask(persist)}>
      {#each kinds as k}<option>{k}</option>{/each}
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
      <input aria-label="Adjust base price" type="range" min="50" max="150" step="5" value={shop.percent}
        oninput={e=>shop.percent=+e.currentTarget.value} onchange={persist}/>
      <button class="btn small ghost" disabled={shop.percent===100} onclick={()=>{shop.percent=100;persist()}}>Reset</button>
      <strong>Asking {pricePercent(shop)}%</strong>
    </div>
  </div>
  <div class="line">
    <h3>Stock</h3>
    {#if money.all.length>1}
      <select class="input" aria-label="Shop currency" title="Currency for asking prices. Base prices stay in standard coins." value={money.all.some(c=>c.id===shop.currency)?shop.currency:''}
        onchange={e=>{shop.currency=e.currentTarget.value||undefined;persist()}}>
        <option value="">Local · {money.automatic.name}</option>
        {#each money.all as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
      </select>
    {/if}
    <span>{shop.stock.reduce((n,r)=>n+r.qty,0)} items · {price(value)} in stock</span>
    <strong>Sales · {price(shop.till)}</strong>
    <button class="btn small ghost" disabled={!value} onclick={copyStock}><Icon name="copy" size={14}/>Copy player list</button>
    <button class="btn small primary" disabled={!shop.name.trim()||!stockOptions(shop.kind).length} onclick={()=>restock()}>Restock</button>
  </div>
  {#if sale}
    <div class="line receipt">Sold {sale.name} · {price(sale.price)}
      <button class="btn small ghost" onclick={()=>undoSale(sale.id)}><Icon name="rotate-ccw" size={13}/>Undo sale</button>
    </div>
  {/if}
  <input class="input" type="search" placeholder="Find goods or type a custom item"  disabled={!shop.name.trim()} bind:value={q}/>
  {#if compendium.status==='missing'}<StarterNote/>{/if}
  {#if q.trim()}
    <div class="line">
      <input class="input" aria-label="Custom item price" placeholder="Base price, e.g. 2 gp 5 sp" bind:value={customPrice}/>
      <button class="btn small" disabled={!copper(customPrice)} onclick={custom}>Add “{q.trim()}”</button>
    </div>
    <section>
      {#each goods.filter(e=>e.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0,30) as item}
        <button onclick={()=>add(item)}>{item.name}<span>{price(copper(item.data.cost)!)} ＋</span></button>
      {:else}No priced matches. Enter a price to add this item.{/each}
    </section>
  {/if}
  {#if shop.stock.length}<div class="row labels"><span>Item</span><span>Stock</span><span>Base</span><span>Asking</span><span class="range">Haggle range</span></div>{/if}
  {#each inventory as row,i (row.line.slug)}
    {@const r=row.line}
    <div class="row">
      {#if row.name&&row.base}
        {#if row.item}<button class="name" onclick={()=>drawer.showEntry(row.item!)}>{row.name}</button>
        {:else}<span class="name">{row.name}</span>{/if}
        <input class="input" type="number" aria-label={row.name+' in stock'} min="0" value={r.qty} onchange={e=>{r.qty=Math.max(0,Math.floor(+e.currentTarget.value));e.currentTarget.value=String(r.qty);persist()}}/>
        <input class="input cost" aria-label={row.name+' base price'} value={priceText(row.base)} onchange={e=>editPrice(r,e.currentTarget,row.base!)}/>
        <b title={'Market variation '+(r.variation??0)+'%'}>{price(row.price)}</b>
        <span class="range">{price(stockPrice(r,row.cost,shop,-15))} – {price(stockPrice(r,row.cost,shop,15))}</span>
        <button class="btn small" disabled={!r.qty||!shop.name.trim()} onclick={()=>sell(r,row.price,row.name!)}>Sell</button>
      {:else}<span class="missing">Unavailable · {r.slug}</span>{/if}
      <button class="btn icon ghost" aria-label="Remove from stock" onclick={()=>{shop.stock.splice(i,1);persist()}}><Icon name="x" size={14}/></button>
    </div>
  {/each}
  {#if shop.sales?.length}
    <details class="sales">
      <summary>Sales history <small>{shop.sales.length} {shop.sales.length===1?'sale':'sales'}</small></summary>
      <div>
        {#each shop.sales as s (s.id)}
          <p><b>{s.name}</b><span>{soldAt(s.at)}</span><span class="paid">{price(s.price)}</span>
            <button class="btn small ghost" aria-label={'Undo sale of '+s.name} onclick={()=>undoSale(s.id)}><Icon name="rotate-ccw" size={13}/>Undo</button></p>
        {/each}
      </div>
    </details>
  {/if}
  </article>
</div>
<style>
  .generate{border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-raised)}
  .generate summary{cursor:pointer;padding:9px 12px;font-weight:600;color:var(--accent)}
  .generate small{display:inline;color:var(--ink-2);margin-left:8px}
  .generate .line{padding:3px 12px 12px}
  .sales summary{cursor:pointer;color:var(--accent);font-weight:600;padding:6px 0}
  .sales summary small{display:inline;margin-left:8px;color:var(--ink-2)}
  .sales div{max-height:230px;overflow:auto}
  .sales p{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin:0;padding:5px 4px;border-top:1px solid var(--line)}
  .sales p b{flex:1;min-width:110px;overflow-wrap:anywhere}
  .sales p button{margin-left:auto}
  .sales span{color:var(--ink-2);font-size:12px}
  .sales .paid{color:var(--ink);font-variant-numeric:tabular-nums}
  .receipt{border-bottom:1px solid var(--line);padding-bottom:10px}
  .receipt button{margin-left:auto}
  .missing{grid-column:1/-2}
  .cost{padding:5px;font-size:12px;width:100%}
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
  .pricing input[type=range]{accent-color:var(--accent);flex:1;min-width:90px}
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
  @container(max-width:520px){
    .row{grid-template-columns:minmax(0,1fr) 52px 72px 28px;gap:6px}
    .row .name,.labels span:first-child{grid-column:1/3}
    .row input[type=number],.labels span:nth-child(2){grid-row:1;grid-column:3}
    .row .cost{grid-row:2;grid-column:1}
    .row b{grid-row:2;grid-column:2;text-align:right}
    .row .btn.icon{grid-row:1;grid-column:4}
    .row .btn:not(.icon){grid-column:3/5;grid-row:2}
    .labels span:nth-child(n+3){display:none}
    .generate small{display:block}
  }
  section{max-height:184px;overflow:auto}
  section button{display:flex;justify-content:space-between;width:100%;color:var(--ink);padding:7px}
  section button:hover{background:var(--accent-soft)}
</style>
