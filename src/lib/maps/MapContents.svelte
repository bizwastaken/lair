<script lang="ts">
  // Everything on a map in one list: places, routes, territories and what is laid over the picture.
  import type {MapPin,WorldMap} from '../types';
  import Icon from '../components/Icon.svelte';
  import {showMenu,type MenuItem} from '../contextmenu.svelte';
  import {describe,journey,type MapRoute} from './routes';
  import type {Territory} from './atlas';
  import {dangers} from './journey';
  import type {MapText} from './cartography';

  let {data=$bindable(),names=$bindable(),clearTrail,endJourney,aspect,selected,nameOf,kindOf,colourOf,ownerOf,locate,pinMenu,route,territory,word,travel,mist,paint,scale,touch,close}:{
    data:WorldMap['data'];names:boolean;clearTrail:()=>void;endJourney:()=>void;aspect:number;selected?:string|null;
    nameOf:(pin:MapPin)=>string;kindOf:(pin:MapPin)=>string;colourOf:(pin:MapPin)=>string;ownerOf:(t:Territory)=>string;
    locate:(pin:MapPin)=>void;pinMenu:(e:MouseEvent,pin:MapPin)=>void;
    word:(t:MapText)=>void;travel:(r:MapRoute)=>void;mist:(on:boolean)=>void;paint:()=>void;route:(r?:MapRoute)=>void;territory:(t?:Territory)=>void;scale:()=>void;touch:()=>void;close:()=>void;
  }=$props();

  let query=$state('');
  const wanted=(...text:(string|undefined)[])=>text.join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const off=$derived(new Set(data.hiddenLayers??[]));
  const groups=$derived.by(()=>{
    const found=new Map<string,MapPin[]>();
    for(const pin of data.pins){
      const layer=pin.layer?.trim()??'';
      if(wanted(nameOf(pin),kindOf(pin),layer))found.set(layer,[...found.get(layer)??[],pin]);
    }
    return [...found].sort(([a],[b])=>a.localeCompare(b))
      .map(([layer,pins])=>({layer,pins:pins.sort((a,b)=>(nameOf(a)||'~').localeCompare(nameOf(b)||'~'))}));
  });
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

<section class="contents" aria-label="Map contents">
  <header><h3 class="display">On this map</h3><button class="btn icon small ghost" title="Close" onclick={close}><Icon name="x" size={16}/></button></header>
  <input class="input" type="search" placeholder="Find a place, route or territory" aria-label="Find on this map" bind:value={query}/>

  {#each groups as {layer,pins} (layer)}
    <div class="head"><span class="label">{layer||'Places'} <b>{pins.length}</b></span>
      {#if layer}<button onclick={()=>toggleLayer(layer)}>{off.has(layer)?'Show':'Hide'}</button>{/if}
    </div>
    <ul class:off={off.has(layer)}>
      {#each pins as pin (pin.id)}
        <li><button class="row" class:on={pin.id===selected} onclick={()=>locate(pin)} oncontextmenu={e=>pinMenu(e,pin)}>
          <i style:background={colourOf(pin)}></i><span>{nameOf(pin)||'Unnamed place'}</span><small>{pin.secret?'DM only':pin.rumour?'Players see “?”':kindOf(pin)}</small>
        </button></li>
      {/each}
    </ul>
  {:else}
    <div class="head"><span class="label">Places</span></div>
    <p>{query?'No places match.':'Double-click the map to mark a place.'}</p>
  {/each}

  <div class="head"><span class="label">Routes {#if data.routes?.length}<b>{data.routes.length}</b>{/if}</span><button onclick={()=>route()}>New</button></div>
  <ul>
    {#each routes as r (r.id)}
      {@const menu=(e:MouseEvent)=>rowMenu(e,r,()=>route(r),()=>data.routes=data.routes?.filter(v=>v.id!==r.id),()=>travel(r))}
      <li class:off={r.hidden}><button class="row" title="Edit route" onclick={()=>route(r)} oncontextmenu={menu}><span>{r.name}</span>
        <small>{r.secret?'DM only':data.scale?journey(r.points,aspect,data.scale,r.pace).replace(/(day.*) \d+ min$/,'$1'):describe(r.points,aspect)}</small></button>
        <button class="more" title={'More for '+r.name} aria-label={'More for '+r.name} onclick={menu}>⋯</button></li>
    {/each}
  </ul>

  <div class="head"><span class="label">Territories {#if data.territories?.length}<b>{data.territories.length}</b>{/if}</span>
    {#if data.territories?.length}<button onclick={()=>{data.hideBorders=!data.hideBorders;touch()}}>{data.hideBorders?'Show':'Hide'}</button>{/if}
    <button onclick={()=>territory()}>New</button></div>
  <ul class:off={data.hideBorders}>
    {#each lands as t (t.id)}
      {@const menu=(e:MouseEvent)=>rowMenu(e,t,()=>territory(t),()=>data.territories=data.territories?.filter(v=>v.id!==t.id))}
      <li class:off={t.hidden}><button class="row" title="Edit territory" onclick={()=>territory(t)} oncontextmenu={menu}><i class="land" style:background={t.color}></i><span>{t.name}</span>
        <small>{t.secret?'DM only':ownerOf(t)||(t.danger?dangers[t.danger].name:'')}</small></button>
        <button class="more" title={'More for '+t.name} aria-label={'More for '+t.name} onclick={menu}>⋯</button></li>
    {/each}
  </ul>

  {#if words.length}
    <div class="head"><span class="label">Text <b>{data.words?.length}</b></span></div>
    <ul>
      {#each words as t (t.id)}
        {@const menu=(e:MouseEvent)=>rowMenu(e,t,()=>word(t),()=>data.words=data.words?.filter(v=>v.id!==t.id))}
        <li class:off={t.hidden}><button class="row" title="Edit text" onclick={()=>word(t)} oncontextmenu={menu}><span>{t.text||'Your text'}</span><small>{t.secret?'DM only':''}</small></button>
          <button class="more" title={'More for '+t.text} aria-label={'More for '+t.text} onclick={menu}>⋯</button></li>
      {/each}
    </ul>
  {/if}

  <div class="head"><span class="label">Over the map</span></div>
  <label class="tick"><input type="checkbox" bind:checked={names} onchange={touch}/>Names</label>
  <label class="tick" title={data.scale?undefined:'Set a scale first'}><input type="checkbox" disabled={!data.scale} checked={!!data.reach} onchange={e=>{data.reach=e.currentTarget.checked;touch()}}/>Rings for 1, 2 and 3 days' walk from the party</label>
  <label class="tick"><input type="checkbox" bind:checked={data.recordMoves} onchange={touch}/>Track manual party moves</label>
  {#if data.trail?.length}
    <div class="setting"><label class="tick"><input type="checkbox" checked={!data.hideTrail} onchange={e=>{data.hideTrail=!e.currentTarget.checked;touch()}}/>Show party trail</label>
      <button class="link" onclick={clearTrail}>Clear trail</button></div>
  {/if}
  {#if data.journey}
    <div class="setting"><span>{data.journey.name}</span><button class="link" onclick={endJourney}>Remove journey</button></div>
  {/if}
  <div class="setting"><label class="tick"><input type="checkbox" checked={!!data.mist?.on} onchange={e=>mist(e.currentTarget.checked)}/>Mist over unexplored land</label>
    {#if data.mist?.on}<button class="link" onclick={paint}>Paint</button>{/if}</div>
  <div class="setting"><span>Light</span>
    <select class="input" aria-label="Light" value={data.light??''} onchange={e=>{data.light=(e.currentTarget.value||undefined) as 'dusk';touch()}}><option value="">Day</option><option value="dusk">Dusk</option><option value="night">Night</option></select>
  </div>
  <div class="setting"><span>Grid</span>
    <select class="input" aria-label="Grid" value={data.grid?.kind??''} onchange={e=>grid(e.currentTarget.value)}><option value="">None</option><option value="hex">Hexes</option><option value="square">Squares</option></select>
  </div>
  {#if data.grid}
    <label class="setting"><span>Cell width, {unit??'% of the map'}</span><input class="input" type="number" min=".001" step="any" value={data.grid.size}
      onchange={e=>{const v=e.currentTarget.valueAsNumber;if(v>0&&Number.isFinite(v)){data.grid!.size=v;touch()}else e.currentTarget.value=String(data.grid!.size)}}/></label>
    <label class="setting"><span>Strength</span><input type="range" min="10" max="90" bind:value={data.grid.opacity} oninput={touch}/></label>
  {/if}
  <div class="setting"><span>Scale<small>{data.scale?'The map is '+Number(data.scale.perWidth.toPrecision(4))+' '+unit+' wide':'Needed for distances and travel time'}</small></span>
    <button class="btn small" onclick={scale}>{data.scale?'Change':'Set scale'}</button></div>
</section>

<style>
  .contents{font:14px/1.4 var(--font-ui);display:grid;grid-template-columns:minmax(0,1fr)}
  header,.head,.setting,.tick,li{display:flex;align-items:center;gap:8px}
  header{justify-content:space-between;margin-bottom:8px}
  h3{margin:0;font-size:22px}
  .head{margin-top:16px;padding-bottom:4px;border-bottom:1px solid var(--line)}
  .head .label{flex:1;margin:0}
  .head b{font-weight:500;color:var(--ink-2);margin-left:3px}
  .head button{color:var(--accent);font-size:13px;padding:2px 4px}
  .head button:hover{text-decoration:underline}
  ul{list-style:none;margin:2px 0 0;padding:0}
  .off:not(:hover){opacity:.5}
  .row{flex:1;min-width:0;width:100%;display:flex;align-items:center;gap:9px;padding:6px;text-align:left;color:var(--ink);border-radius:var(--radius-sm)}
  .row:hover,.row.on{background:color-mix(in srgb,var(--ink) 8%,transparent)}
  .row span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .row small{color:var(--ink-2);font-size:12.5px;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  i{flex:none;width:10px;height:10px;border-radius:50%}
  i.land{border-radius:2px}
  .more{padding:4px 7px;color:var(--ink-2)}
  li:not(:hover,:focus-within) .more{opacity:0}
  p{margin:6px;color:var(--ink-2)}
  .tick{padding:6px 0 2px;cursor:pointer}
  .setting{justify-content:space-between;margin-top:8px}
  .setting .tick{padding:0}
  .link{color:var(--accent);font-size:13px;padding:2px 4px}
  .link:hover{text-decoration:underline}
  .setting .input{width:112px;height:30px;padding:0 8px;font-size:13px}
  .setting input[type=range]{width:112px}
  .setting small{display:block;color:var(--ink-2);font-size:12.5px}
</style>
