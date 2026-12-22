<script lang="ts">
  // A map to look at while running a session: pan, zoom, click a place, move the party.
  // Pins, borders and routes are edited in Cartography. This never saves the map.
  import './mapMarks.css';
  import {untrack} from 'svelte';
  import {app} from '../store.svelte';
  import type {MapPin,WorldMap} from '../types';
  import Icon from '../components/Icon.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import PartyFlag from './PartyFlag.svelte';
  import {landmark} from './atlas';
  import {finishes,inkOn,labelLayout,mapLook} from './cartography';
  import type {Standing} from './whereabouts';

  let {map,standing,looking,nameOf,look:choose,move,enter,aspect=$bindable(1)}:{
    map:WorldMap;standing?:Standing;looking?:string;nameOf:(pin:MapPin)=>string;
    look:(pin?:MapPin)=>void;move:(at:MapPin|{x:number;y:number})=>void;enter:(pin:MapPin)=>void;aspect?:number;
  }=$props();
  let w=$state(0),h=$state(0),nat=$state({w:0,h:0}),view=$state({x:0,y:0,k:1});
  let el=$state<HTMLDivElement>();
  const look=$derived(mapLook(app.style.cartography,map.data.look));
  const finish=$derived(finishes[look.finish]);
  const hidden=$derived(new Set(map.data.hiddenLayers??[]));
  const pins=$derived(map.data.pins.filter(p=>!hidden.has(p.layer?.trim()??'')));
  const pageOf=(pin:MapPin)=>pin.pageId?app.pageById.get(pin.pageId):undefined;
  const mark=$derived(Math.round(look.markerSize*.8));
  const colour=(pin:MapPin)=>pin.color||landmark(pageOf(pin)?.subtype)?.color||'var(--accent)';
  const symbol=(pin:MapPin)=>pin.symbol||landmark(pageOf(pin)?.subtype)?.icon||(pin.map?'castle':'map-pin');
  const named=$derived(labelLayout(pins.map(p=>({id:p.id,x:p.x*nat.w*view.k,y:p.y*nat.h*view.k,size:mark,title:nameOf(p),
    priority:p.id===looking||p.id===standing?.pin?.id?4:p.major?2:p.map?1:0})),look.textSize,look.lettering==='smallcaps'));

  const least=$derived(nat.w&&w?Math.max(w/nat.w,h/nat.h):.01);
  function held(x:number,y:number,k:number){
    return {k,x:Math.min(0,Math.max(w-nat.w*k,x)),y:Math.min(0,Math.max(h-nat.h*k,y))};
  }
  function centre(at:{x:number;y:number},k=view.k){view=held(w/2-at.x*nat.w*k,h/2-at.y*nat.h*k,k)}
  // Start on the party, a little closer than the whole map, and keep them in sight when the pane changes size.
  let placed='';
  $effect(()=>{
    if(!nat.w||!w||!h)return;
    const key=map.id+w+'x'+h;
    untrack(()=>{
      if(placed===key)return;
      const first=!placed.startsWith(map.id);
      placed=key;
      if(first)centre(standing??{x:.5,y:.5},least*(standing?1.35:1));
      else centre(standing??{x:.5,y:.5},Math.max(least,view.k));
    });
  });
  export function find(){if(standing)centre(standing)}
  function zoom(by:number,px=w/2,py=h/2){
    const k=Math.min(6,Math.max(least,view.k*by));
    view=held(px-(px-view.x)/view.k*k,py-(py-view.y)/view.k*k,k);
  }
  function wheel(e:WheelEvent){
    e.preventDefault();
    const r=el!.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0022)),e.clientX-r.left,e.clientY-r.top);
  }
  let drag:{id:number;sx:number;sy:number;ox:number;oy:number;moved:boolean}|undefined;
  function down(e:PointerEvent){
    if(e.button!==0||(e.target as Element).closest('button'))return;
    el!.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,ox:view.x,oy:view.y,moved:false};
  }
  function shift(e:PointerEvent){
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
    if(!drag.moved&&Math.hypot(dx,dy)<4)return;
    drag.moved=true;
    view=held(drag.ox+dx,drag.oy+dy,view.k);
  }
  function up(e:PointerEvent){
    if(drag?.id!==e.pointerId)return;
    const {moved}=drag;drag=undefined;
    if(!moved&&e.type==='pointerup')choose();
  }
  // Drag the flag. Letting go on a pin puts the party at that place.
  let carry=$state<{id:number;x:number;y:number;sx:number;sy:number;moved:boolean;pin?:MapPin}>();
  const spotAt=(e:{clientX:number;clientY:number})=>{
    const r=el!.getBoundingClientRect(),c=(v:number)=>Math.max(0,Math.min(1,v));
    return {x:c((e.clientX-r.left-view.x)/view.k/nat.w),y:c((e.clientY-r.top-view.y)/view.k/nat.h)};
  };
  function lift(e:PointerEvent){
    if(e.button!==0||!standing)return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    carry={id:e.pointerId,x:standing.x,y:standing.y,sx:e.clientX,sy:e.clientY,moved:false};
  }
  function haul(e:PointerEvent){
    if(carry?.id!==e.pointerId||!carry.moved&&Math.hypot(e.clientX-carry.sx,e.clientY-carry.sy)<=4)return;
    const at=spotAt(e),px=nat.w*view.k,py=nat.h*view.k;
    carry={...carry,...at,moved:true,pin:pins.find(p=>nameOf(p)&&Math.abs(p.x-at.x)*px<mark*.9&&Math.abs((p.y-at.y)*py-mark*.4)<mark)};
  }
  function settle(e:PointerEvent){
    if(carry?.id!==e.pointerId)return;
    const {moved,x,y,pin}=carry;carry=undefined;
    if(e.type!=='pointerup')return;
    if(!moved)return choose();
    if(!pin||pin.id!==standing?.pin?.id)move(pin??{x,y});
  }
  function pinMenu(e:MouseEvent,pin:MapPin){
    const page=pageOf(pin);
    showMenu(e,[
      ...(nameOf(pin)?[{label:'Move the party here',icon:'flag',run:()=>move(pin)}]:[]),
      ...(page?[{label:'Open beside',icon:'columns-2',run:()=>app.openSplit(page.id)}]:[]),
      ...(pin.map?[{label:'Open its map',icon:'map',run:()=>enter(pin)}]:[])
    ]);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="stage chart-marks" bind:this={el} bind:clientWidth={w} bind:clientHeight={h} data-lettering={look.lettering}
  style:--chart-paper={finish.paper} style:--chart-ink={finish.ink} style:--chart-edge={finish.edge} style:--name-size={look.textSize+'px'} style:--size={mark+'px'}
  onwheel={wheel} onpointerdown={down} onpointermove={shift} onpointerup={up} onpointercancel={up}
  oncontextmenu={e=>{const at=spotAt(e);showMenu(e,[{label:'Move the party here',icon:'flag',run:()=>move(at)},{label:'Open in Cartography',icon:'map',run:()=>app.go({name:'map',id:map.id})}])}}>
  <img src={app.asset(map.image)} alt={map.name} draggable="false" onload={e=>{const i=e.currentTarget as HTMLImageElement;nat={w:i.naturalWidth,h:i.naturalHeight};aspect=nat.h/nat.w}}
    style:width={nat.w?nat.w*view.k+'px':undefined} style:transform={`translate(${view.x}px,${view.y}px)`}/>
  {#if nat.w}
    <div class="marks" style:transform={`translate(${view.x}px,${view.y}px)`}>
      {#each pins as pin (pin.id)}
        {@const title=nameOf(pin)}
        <button class="pin" class:sel={pin.id===looking} class:target={carry?.pin?.id===pin.id} data-shape={pin.shape||look.marker} data-ink={inkOn(colour(pin))} style:--pc={colour(pin)}
          style:left={pin.x*nat.w*view.k+'px'} style:top={pin.y*nat.h*view.k+'px'} aria-pressed={pin.id===looking} aria-label={title||'Pin'} title={title||'Pin'}
          onclick={()=>choose(pin)} ondblclick={()=>{if(pin.map)enter(pin)}} oncontextmenu={e=>pinMenu(e,pin)}>
          <span class="seal">{#if (pin.shape||look.marker)!=='dot'}<Icon name={symbol(pin)} size={Math.round(mark*.52)}/>{/if}</span>
          {#if title&&named.has(pin.id)}<span class="pl">{title}</span>{/if}
        </button>
      {/each}
      {#if standing}
        {@const at=carry?.moved?carry:standing}
        <button class="flag" class:lifted={carry?.moved} title={carry?undefined:'The party. Drag to move them.'} aria-label="The party"
          style:left={at.x*nat.w*view.k+(standing.pin&&!carry?.moved?mark*.5:0)+'px'} style:top={at.y*nat.h*view.k+'px'}
          onpointerdown={lift} onpointermove={haul} onpointerup={settle} onpointercancel={settle}><PartyFlag size={42}/></button>
      {/if}
    </div>
  {/if}
  <div class="zoom"><button aria-label="Zoom in" title="Zoom in" onclick={()=>zoom(1.4)}><Icon name="plus" size={15}/></button><button aria-label="Zoom out" title="Zoom out" onclick={()=>zoom(1/1.4)}><Icon name="minus" size={15}/></button></div>
</div>

<style>
  .stage{position:absolute;inset:0;overflow:hidden;cursor:grab;touch-action:none;background:var(--bg-embed);user-select:none}
  .stage:active{cursor:grabbing}
  img{position:absolute;left:0;top:0;max-width:none;transform-origin:0 0;pointer-events:none}
  .marks{position:absolute;left:0;top:0}
  .pin,.flag{position:absolute;width:0;height:0;overflow:visible}
  .pin:hover,.pin:focus-visible{z-index:2}
  .pin.sel,.pin.target{z-index:3}
  .pin.sel .seal,.pin.target .seal{outline:3px solid var(--accent);outline-offset:2px}
  .flag{z-index:4;cursor:grab;touch-action:none}
  .flag :global(svg){position:absolute;left:-5px;bottom:-2px;filter:drop-shadow(0 2px 2px #0006)}
  .flag.lifted{cursor:grabbing}
  .zoom{position:absolute;right:10px;bottom:10px;display:grid;border:1px solid var(--line-strong);background:var(--bg-note)}
  .zoom button{padding:7px;color:var(--ink)}
  .zoom button:hover{background:var(--bg-raised);color:var(--accent)}
</style>
