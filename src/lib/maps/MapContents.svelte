<script lang="ts">
  // Everything on a map in one list: places, routes, territories and what is laid over the picture.
  import type {MapPin,WorldMap} from '../types';
  import Switch from '../settings/Switch.svelte';
  import Icon from '../components/Icon.svelte';
  import {showMenu,type MenuItem} from '../contextmenu.svelte';
  import {describe,journey,type MapRoute} from './routes';
  import type {Territory} from './atlas';
  import {dangers} from './journey';
  import type {MapText} from './cartography';

  let {data=$bindable(),names=$bindable(),clearTrail,endJourney,aspect,selected,nameOf,kindOf,colourOf,ownerOf,locate,pinMenu,place,route,territory,word,travel,mist,paint,scale,touch,close}:{
    data:WorldMap['data'];names:boolean;clearTrail:()=>void;endJourney:()=>void;aspect:number;selected?:string|null;
    nameOf:(pin:MapPin)=>string;kindOf:(pin:MapPin)=>string;colourOf:(pin:MapPin)=>string;ownerOf:(t:Territory)=>string;
    place:()=>void;locate:(pin:MapPin)=>void;pinMenu:(e:MouseEvent,pin:MapPin)=>void;
    word:(t:MapText)=>void;travel:(r:MapRoute)=>void;mist:(on:boolean)=>void;paint:()=>void;route:(r?:MapRoute)=>void;territory:(t?:Territory)=>void;scale:()=>void;touch:()=>void;close:()=>void;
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
  const routes=$derived((data.routes??[]).filter(r=>wanted(r.name)));
  const lands=$derived((data.territories??[]).filter(t=>wanted(t.name,ownerOf(t))));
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
      {label:item.hidden?'Show on the map':'Hide from the map',icon:item.hidden?'eye':'eye-off',run:()=>{item.hidden=!item.hidden;touch()}},
      {label:item.secret?'Let players see it':'Keep from players',icon:item.secret?'lock-open':'lock',run:()=>{item.secret=!item.secret||undefined;touch()}},
      {sep:true},
      {label:'Delete',icon:'trash-2',danger:true,confirm:true,run:()=>{remove();touch()}}
    ];
    showMenu(e,items);
  }
  const unit=$derived(data.scale?.unit);
  function grid(kind:string){
    data.grid=kind?{size:data.scale?Number((data.scale.perWidth/24).toPrecision(1)):4,opacity:35,...data.grid,kind:kind as 'square'|'hex'}:undefined;
    touch();
  }
</script>

{#snippet category(title:string,icon:string,count:number,add?:()=>void,action?:string)}
  <div class="category">
    <button class="heading" aria-expanded={count?!collapsed[title]:undefined}
      title={count?undefined:action} onclick={()=>count?toggle(title):add?.()}>
      <Icon name={icon} size={16}/>{title}
      {#if count}<span>{count}</span>
        <Icon name={collapsed[title]?'chevron-right':'chevron-down'} size={13}/>
      {/if}
    </button>
    {#if title==='Territories'&&count}
      {@render visibility('territories',!!data.hideBorders,()=>{data.hideBorders=!data.hideBorders;touch()})}
    {/if}
    {#if add}<button class="action add" title={action} aria-label={action} onclick={add}><Icon name="plus" size={16}/></button>{/if}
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
  <header><h3 class="display">On this map</h3><button class="action" aria-label="Close map contents" title="Close" onclick={close}><Icon name="x" size={16}/></button></header>
  {#if data.pins.length||data.routes?.length||data.territories?.length||data.words?.length||searching}
    <label class="find"><Icon name="search" size={15}/><input class="input" type="search" placeholder="Search this map" aria-label="Find on this map" bind:value={query} oninput={()=>collapsed={}}/></label>
  {/if}

  <div class="directory">
    {#if places||!searching}
      {@render category('Places','map-pin',places,place,'Add place')}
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

    {#if routes.length||!searching}
      {@render category('Routes','route',routes.length,()=>route(),'New route')}
      {#if routes.length&&(!collapsed.Routes)}
        <ul>
          {#each routes as r (r.id)}
            {@const menu=(e:MouseEvent)=>rowMenu(e,r,()=>route(r),()=>data.routes=data.routes?.filter(v=>v.id!==r.id),()=>travel(r))}
            <li class:off={r.hidden}><button class="row" title="Edit route" onclick={()=>route(r)} oncontextmenu={menu}><span>{r.name}</span>
              <small>{r.secret?'DM only':data.scale?journey(r.points,aspect,data.scale,r.pace).replace(/(day.*) \d+ min$/,'$1'):describe(r.points,aspect)}</small></button>
              {@render more(r.name,menu)}</li>
          {/each}
        </ul>
      {/if}
    {/if}

    {#if lands.length||!searching}
      {@render category('Territories','layers',lands.length,()=>territory(),'New territory')}
      {#if lands.length&&(!collapsed.Territories)}
        <ul class:off={data.hideBorders}>
          {#each lands as t (t.id)}
            {@const menu=(e:MouseEvent)=>rowMenu(e,t,()=>territory(t),()=>data.territories=data.territories?.filter(v=>v.id!==t.id))}
            <li class:off={t.hidden}><button class="row" title="Edit territory" onclick={()=>territory(t)} oncontextmenu={menu}><i class="land" style:background={t.color}></i><span>{t.name}</span>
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
    {#if searching&&!places&&!routes.length&&!lands.length&&!words.length}
      <p>No matches on this map.</p>
    {/if}
  </div>

  <h4>Display</h4>
  <label class="setting">Place names<Switch label="Place names" on={names} change={on=>{names=on;touch()}}/></label>
  <div class="setting">
    <label><span>Fog of war</span><Switch label="Fog of war" on={!!data.mist?.on} change={mist}/></label>
    {#if data.mist?.on}<button class="link" onclick={paint}>Paint</button>{/if}
  </div>
  <div class="pair">
    <label>Light
      <select class="input" aria-label="Light" value={data.light??''} onchange={e=>{data.light=e.currentTarget.value==='dusk'?'dusk':e.currentTarget.value==='night'?'night':undefined;touch()}}><option value="">Day</option><option value="dusk">Dusk</option><option value="night">Night</option></select>
    </label>
    <label>Grid
      <select class="input" aria-label="Grid" value={data.grid?.kind??''} onchange={e=>grid(e.currentTarget.value)}><option value="">None</option><option value="hex">Hexes</option><option value="square">Squares</option></select>
    </label>
  </div>
  {#if data.grid}
    <div class="pair">
      <label>Cell width ({unit??'%'})<input class="input" type="number" min=".001" step="any" value={data.grid.size}
        onchange={e=>{const v=e.currentTarget.valueAsNumber;if(v>0&&Number.isFinite(v)){data.grid!.size=v;touch()}else e.currentTarget.value=String(data.grid!.size)}}/></label>
      <label>Grid opacity<input type="range" min="10" max="90" bind:value={data.grid.opacity} oninput={touch}/></label>
    </div>
  {/if}
  <div class="setting scale">
    <span>Map scale</span>
    <button class="link" title="Set map scale" onclick={scale}>{data.scale?Number(data.scale.perWidth.toPrecision(4))+' '+unit+' wide':'Set scale'} <Icon name="pencil" size={13}/></button>
  </div>

  <h4>Party</h4>
  <label class="setting" title={data.scale?'Show how far the party can walk in one, two and three days.':'Set the map scale to show travel rings.'}>
    Travel rings
    <small>{data.scale?'1, 2 and 3 days':'Requires scale'}</small>
    <Switch label="Travel rings" disabled={!data.scale} on={!!data.reach} change={on=>{data.reach=on;touch()}}/>
  </label>
  <label class="setting" title="Record a trail when you move the party pin.">Track party movement<Switch label="Track party movement" on={!!data.recordMoves} change={on=>{data.recordMoves=on;touch()}}/></label>
  {#if data.trail?.length}
    <div class="setting"><label><span>Show trail</span><Switch label="Show trail" on={!data.hideTrail} change={on=>{data.hideTrail=!on;touch()}}/></label>
      <button class="link" onclick={clearTrail}>Clear trail</button></div>
  {/if}
  {#if data.journey}
    <div class="setting"><span>{data.journey.name}</span><button class="link" onclick={endJourney}>Remove journey</button></div>
  {/if}
</section>

<style>
  .contents{font:13px/1.4 var(--font-ui);display:grid;grid-template-columns:minmax(0,1fr);color:var(--ink)}
  header,.category,.heading,.layer,.action,.row,.setting,.link,li{display:flex;align-items:center}
  header{justify-content:space-between;margin-bottom:9px}
  h3{margin:0;font-size:22px}
  .action{flex:none;justify-content:center;width:28px;height:28px;border-radius:var(--radius-sm);color:var(--ink-2)}
  .action:hover,.heading:hover,.row:hover,.row.on{background:color-mix(in srgb,var(--ink) 8%,transparent);color:var(--ink)}
  .find{display:flex;align-items:center;position:relative;color:var(--ink-2);margin-bottom:8px}
  .find :global(svg){position:absolute;left:10px;pointer-events:none}
  .find input{width:100%;padding-left:32px;font-size:13px}
  .directory{max-height:clamp(130px,34vh,360px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
  .category{gap:4px;min-height:35px}
  .category:not(:first-child){border-top:1px solid var(--line)}
  .heading{flex:1;min-width:0;gap:9px;font-weight:600;font-size:14px;text-align:left;padding:6px 4px;border-radius:var(--radius-sm)}
  .heading :global(svg:first-child),.add{color:var(--accent)}
  .heading span{color:var(--ink-2);font-size:12px;font-weight:500;font-variant-numeric:tabular-nums}
  .heading :global(svg:last-child:not(:first-child)){color:var(--ink-2);margin-left:auto}
  .layer{justify-content:space-between;gap:6px;margin-left:6px;color:var(--ink-2);font-weight:600}
  ul{list-style:none;margin:0 0 5px;padding:0}
  .off:not(:hover,:focus-within){opacity:.55}
  .row{flex:1;min-width:0;gap:8px;padding:6px 4px 6px 8px;text-align:left;border-radius:var(--radius-sm)}
  .row span,.layer span,.setting span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .row span{flex:1;min-width:0}
  small{font-size:12px;color:var(--ink-2)}
  .row small{max-width:44%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  i{flex:none;width:9px;height:9px;border-radius:50%}
  i.land{border-radius:2px}
  .more:not(:hover,:focus-visible){color:var(--ink-3)}
  p{margin:4px;color:var(--ink-2)}
  h4{font:650 11px/1.4 var(--font-ui);color:var(--ink-2);letter-spacing:.09em;text-transform:uppercase;border-top:1px solid var(--line-strong);margin:12px 0 4px;padding-top:12px}
  .setting{justify-content:space-between;gap:8px;min-height:34px}
  label.setting{cursor:pointer}
  .setting label{display:contents;cursor:pointer}
  .setting label :global(button){order:1}
  .setting label span{margin-right:auto}
  .setting small{margin-left:auto}
  .setting:has(:disabled){cursor:default;color:var(--ink-2)}
  .link{flex:none;gap:7px;color:var(--accent);padding:4px 0;font-weight:550}
  .link:hover{text-decoration:underline}
  .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:6px 0}
  .pair label{display:grid;gap:5px;align-content:end;min-width:0}
  .pair input,.pair select{width:100%;min-width:0;height:31px;padding:0 8px;font-size:13px;margin:0}
  .pair input[type=range]{padding:0}
</style>
