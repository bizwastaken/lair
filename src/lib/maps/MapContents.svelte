<script lang="ts">
  // Everything on a map in one list: places, routes, territories and text.
  import type {MapPin,WorldMap} from '../types';
  import Icon from '../components/Icon.svelte';
  import {showMenu,type MenuItem} from '../contextmenu.svelte';
  import {describe,journey,type MapRoute} from './routes';
  import type {Territory} from './atlas';
  import {territoryOverlays} from './overlays';
  import {dangers} from './journey';
  import type {MapText} from './cartography';

  let {data=$bindable(),aspect,selected,nameOf,kindOf,colourOf,ownerOf,locate,pinMenu,place,route,territory,word,travel,addText,touch,close}:{
    data:WorldMap['data'];aspect:number;selected?:string|null;
    nameOf:(pin:MapPin)=>string;kindOf:(pin:MapPin)=>string;colourOf:(pin:MapPin)=>string;ownerOf:(t:Territory)=>string;
    place:()=>void;locate:(pin:MapPin)=>void;pinMenu:(e:MouseEvent,pin:MapPin)=>void;
    word:(t:MapText)=>void;travel:(r:MapRoute)=>void;addText:()=>void;route:(r?:MapRoute)=>void;territory:(t?:Territory)=>void;touch:()=>void;close:()=>void;
  }=$props();

  let query=$state('');
  const wanted=(...text:(string|undefined)[])=>text.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const off=$derived(new Set(data.hiddenLayers??[]));
  const groups=$derived.by(()=>{
    const found=new Map<string,MapPin[]>();
    for(const pin of data.pins){
      const layer=pin.layer?.trim()??'';
      if(!wanted(nameOf(pin),kindOf(pin),layer))continue;
      const pins=found.get(layer);
      if(pins)pins.push(pin);else found.set(layer,[pin]);
    }
    return [...found].sort(([a],[b])=>a.localeCompare(b))
      .map(([layer,pins])=>({layer,pins:pins.sort((a,b)=>(nameOf(a)||'~').localeCompare(nameOf(b)||'~'))}));
  });
  const places=$derived(groups.reduce((n,g)=>n+g.pins.length,0));
  const searching=$derived(!!query.trim());
  let collapsed=$state<Record<string,boolean>>({});
  function toggle(title:string){collapsed[title]=!collapsed[title]}
  const overlayName=(t:Territory)=>territoryOverlays.find(o=>o.id===t.overlay)?.name;
  const routes=$derived((data.routes??[]).filter(r=>wanted(r.name,r.trade?'Trade route':'')));
  const lands=$derived((data.territories??[]).filter(t=>wanted(t.name,ownerOf(t),overlayName(t))));
  const words=$derived((data.words??[]).filter(t=>wanted(t.text)));
  function toggleLayer(layer:string){
    const next=new Set(off);
    if(!next.delete(layer))next.add(layer);
    data.hiddenLayers=[...next];
    touch();
  }
  /** Routes and territories are looked after the same way. */
  function rowMenu(e:MouseEvent,item:MapRoute|Territory|MapText,edit:()=>void,remove:()=>void,go?:()=>void){
    const items:MenuItem[]=[
      ...(go?[{label:'Travel this route',icon:'footprints',run:go}]:[]),
      {label:'Edit',icon:'pencil',run:edit},
      ...('points' in item?('color' in item?[{label:'Overlay',icon:'layers',sub:[
        {label:'Automatic',on:!item.overlay,run:()=>{delete item.overlay;touch()}},
        ...territoryOverlays.map(o=>({label:o.name,icon:o.icon,on:item.overlay===o.id,run:()=>{item.overlay=o.id;touch()}}))
      ]}]:[{label:'Trade route',icon:'route',on:!!item.trade,run:()=>{item.trade=!item.trade||undefined;touch()}}]):[]),
      {label:item.hidden?'Show on the map':'Hide from the map',icon:item.hidden?'eye':'eye-off',run:()=>{item.hidden=!item.hidden;touch()}},
      {label:item.secret?'Let players see it':'Keep from players',icon:item.secret?'lock-open':'lock',run:()=>{item.secret=!item.secret||undefined;touch()}},
      {sep:true},
      {label:'Delete',icon:'trash-2',danger:true,confirm:true,run:()=>{remove();touch()}}
    ];
    showMenu(e,items);
  }
  function add(e:MouseEvent){
    showMenu(e,[
      {label:'Place',icon:'map-pin',run:place},
      {label:'Route',icon:'route',run:()=>route()},
      {label:'Territory',icon:'layers',run:()=>territory()},
      {label:'Text',icon:'pencil',run:addText}
    ]);
  }
</script>

{#snippet category(title:string,icon:string,count:number)}
  <div class="category">
    <button class="heading" aria-expanded={!collapsed[title]} onclick={()=>toggle(title)}>
      <Icon name={icon} size={16}/>{title}
      {#if count}<span>{count}</span>
        <Icon name={collapsed[title]?'chevron-right':'chevron-down'} size={13}/>
      {/if}
    </button>
    {#if title==='Territories'&&count}
      {@render visibility('territories',!!data.hideBorders,()=>{data.hideBorders=!data.hideBorders;touch()})}
    {/if}
  </div>
{/snippet}

{#snippet visibility(name:string,hidden:boolean,toggle:()=>void)}
  {@const label=(hidden?'Show ':'Hide ')+name}
  <button class="action" title={label} aria-label={label} onclick={toggle}><Icon name={hidden?'eye-off':'eye'} size={15}/></button>
{/snippet}

{#snippet more(name:string,open:(e:MouseEvent)=>void)}
  <button class="action more" title={'More for '+name} aria-label={'More for '+name} onclick={open}><Icon name="ellipsis" size={16}/></button>
{/snippet}

<section class="contents" aria-label="Map contents">
  <header><h3 class="display">On this map</h3><button class="btn small ghost" aria-haspopup="menu" onclick={add}><Icon name="plus" size={14}/>Add</button><button class="action" aria-label="Close map contents" title="Close" onclick={close}><Icon name="x" size={16}/></button></header>
  {#if data.pins.length+(data.routes?.length??0)+(data.territories?.length??0)+(data.words?.length??0)>5||query}
    <label class="find"><Icon name="search" size={15}/><input class="input" type="search" placeholder="Search this map" aria-label="Find on this map" bind:value={query} oninput={()=>collapsed={}}/></label>
  {/if}

  <div class="directory">
    {#if places}
      {@render category('Places','map-pin',places)}
      {#if !collapsed.Places}
        {#each groups as {layer,pins} (layer)}
          {#if layer}
            <div class="layer"><span>{layer}</span>{@render visibility(layer,off.has(layer),()=>toggleLayer(layer))}</div>
          {/if}
          <ul class:off={off.has(layer)}>
            {#each pins as pin (pin.id)}
              {@const name=nameOf(pin)||'Unnamed place'}
              <li><button class="row" class:on={pin.id===selected} onclick={()=>locate(pin)} oncontextmenu={e=>pinMenu(e,pin)}>
                <i style:background={colourOf(pin)}></i><span>{name}</span><small>{pin.secret?'DM only':pin.rumour?'Players see “?”':kindOf(pin)}</small>
              </button>{@render more(name,e=>pinMenu(e,pin))}</li>
            {/each}
          </ul>
        {/each}
      {/if}
    {/if}

    {#if routes.length}
      {@render category('Routes','route',routes.length)}
      {#if routes.length&&(!collapsed.Routes)}
        <ul>
          {#each routes as r (r.id)}
            {@const menu=(e:MouseEvent)=>rowMenu(e,r,()=>route(r),()=>data.routes=data.routes?.filter(v=>v.id!==r.id),()=>travel(r))}
            <li class:off={r.hidden}><button class="row" title="Edit route" onclick={()=>route(r)} oncontextmenu={menu}><span>{r.name}{r.trade?' · Trade':''}</span>
              <small>{r.secret?'DM only':data.scale?journey(r.points,aspect,data.scale,r.pace).replace(/(day.*) \d+ min$/,'$1'):describe(r.points,aspect)}</small></button>
              {@render more(r.name,menu)}</li>
          {/each}
        </ul>
      {/if}
    {/if}

    {#if lands.length}
      {@render category('Territories','layers',lands.length)}
      {#if lands.length&&(!collapsed.Territories)}
        <ul class:off={data.hideBorders}>
          {#each lands as t (t.id)}
            {@const menu=(e:MouseEvent)=>rowMenu(e,t,()=>territory(t),()=>data.territories=data.territories?.filter(v=>v.id!==t.id))}
            <li class:off={t.hidden}><button class="row" title="Edit territory" onclick={()=>territory(t)} oncontextmenu={menu}><i class="land" style:background={t.color}></i><span>{t.name}{t.overlay?' · '+overlayName(t):''}</span>
              <small>{t.secret?'DM only':ownerOf(t)||(t.danger?dangers[t.danger].name:'')}</small></button>
              {@render more(t.name,menu)}</li>
          {/each}
        </ul>
      {/if}
    {/if}

    {#if words.length}
      {@render category('Text','pencil',words.length)}
      {#if !collapsed.Text}
        <ul>
          {#each words as t (t.id)}
            {@const menu=(e:MouseEvent)=>rowMenu(e,t,()=>word(t),()=>data.words=data.words?.filter(v=>v.id!==t.id))}
            <li class:off={t.hidden}><button class="row" title="Edit text" onclick={()=>word(t)} oncontextmenu={menu}><span>{t.text||'Your text'}</span><small>{t.secret?'DM only':''}</small></button>
              {@render more(t.text,menu)}</li>
          {/each}
        </ul>
      {/if}
    {/if}
    {#if !places&&!routes.length&&!lands.length&&!words.length}
      <p>{searching?'No matches on this map.':'Use Add to mark a place or draw a route.'}</p>
    {/if}
  </div>
</section>

<style>
  .contents{font:13px/1.4 var(--font-ui);display:grid;grid-template-columns:minmax(0,1fr);color:var(--ink)}
  header,.category,.heading,.layer,.action,.row,li{display:flex;align-items:center}
  header{justify-content:space-between;margin-bottom:9px}
  h3{margin:0 auto 0 0;font-size:22px}
  .action{flex:none;justify-content:center;width:28px;height:28px;border-radius:var(--radius-sm);color:var(--ink-2)}
  .action:hover,.heading:hover,.row:hover,.row.on{background:color-mix(in srgb,var(--ink) 8%,transparent);color:var(--ink)}
  .find{display:flex;align-items:center;position:relative;color:var(--ink-2);margin-bottom:8px}
  .find :global(svg){position:absolute;left:10px;pointer-events:none}
  .find input{width:100%;padding-left:32px;font-size:13px}
  .directory{max-height:clamp(130px,58vh,620px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
  .category{gap:4px;min-height:35px}
  .category:not(:first-child){border-top:1px solid var(--line)}
  .heading{flex:1;min-width:0;gap:9px;font-weight:600;font-size:14px;text-align:left;padding:6px 4px;border-radius:var(--radius-sm)}
  .heading :global(svg:first-child){color:var(--accent)}
  .heading span{color:var(--ink-2);font-size:12px;font-weight:500;font-variant-numeric:tabular-nums}
  .heading :global(svg:last-child:not(:first-child)){color:var(--ink-2);margin-left:auto}
  .layer{justify-content:space-between;gap:6px;margin-left:6px;color:var(--ink-2);font-weight:600}
  ul{list-style:none;margin:0 0 5px;padding:0}
  .off:not(:hover,:focus-within){opacity:.55}
  .row{flex:1;min-width:0;gap:8px;padding:6px 4px 6px 8px;text-align:left;border-radius:var(--radius-sm)}
  .row span,.layer span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .row span{flex:1;min-width:0}
  small{font-size:12px;color:var(--ink-2)}
  .row small{max-width:44%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  i{flex:none;width:9px;height:9px;border-radius:50%}
  i.land{border-radius:2px}
  .more:not(:hover,:focus-visible){color:var(--ink-3)}
  p{margin:4px;color:var(--ink-2)}
</style>
