<script lang="ts">
  import './mapMarks.css';
  import {finishes,type MapLook} from './cartography';
  import MapFrame from './MapFrame.svelte';
  import {inkOn} from './cartography';
  import Rose from './Rose.svelte';
  import Icon from '../components/Icon.svelte';
  let {look}:{look:MapLook}=$props();
  let width=$state(0);
  const finish=$derived(finishes[look.finish]);
  // Clear names sit on any artwork, so the sample keeps a paper map under them.
  const art=$derived(look.finish==='clear'?finishes.vellum:finish);
  const coast='M-8 172L23 164 30 145 68 149 84 139 75 125 103 116 135 126 139 143 157 156 182 149 193 124 212 112 202 94 226 82 217 57 264 48';
  const towns=[{name:'Highwatch',x:29,y:33,icon:'castle'},{name:'Seagate',x:67,y:65,icon:'ship'}];
</script>

<div class="mat chart-marks" class:frame={look.frame} aria-label="Cartography preview" bind:clientWidth={width}
  data-lettering={look.lettering} data-wash={look.wash} style:--chart-paper={finish.paper} style:--chart-edge={finish.edge} style:--art-paper={art.paper} style:--art-ink={art.ink}
  style:--chart-ink={finish.ink} style:--name-size={look.textSize+'px'} style:--size={look.markerSize+'px'}>
  {#if look.frame&&width}<div class="border"><MapFrame w={width-40} h={180} margin={20}/></div>{/if}
  <div class="sample">
  <svg class="land" viewBox="0 0 250 220" preserveAspectRatio="none" fill="none" stroke="currentColor" aria-hidden="true">
    <path d={coast+' V-5 H-8Z'} fill="var(--land)" stroke-width="1.5"/>
    {#each [4,8,13] as n}<path d={coast} transform={'translate('+n+' '+n+')'} opacity={1.3/n}/>{/each}
    <path d="M-2 4H144L124 41 87 65 73 100 39 97 15 137 -4 140Z" stroke="var(--ridge)" fill="var(--ridge)" fill-opacity={look.tint/100}/>
    {#each [[125,22],[151,29],[171,47],[140,48],[108,36],[125,68],[35,110],[60,120]] as [x,y]}
      <g transform={'translate('+x+' '+y+')'} stroke-width=".8"><path d="M-12 8 -6 0 -4 1 0 -8 5 1 7 0 14 9M-7 6 -1 0 1 3 4 1M0 -6 -2 0 -5 4M-3 6 0 3"/></g>
    {/each}
    <path d="M72 72L92 83 92 102 133 104 156 128 168 143" stroke="var(--land)" stroke-width="5"/>
    <path d="M72 72L92 83 92 102 133 104 156 128 168 143" stroke={look.routeInk||finish.route} stroke-width="3" stroke-linecap="round"
      stroke-dasharray={look.line==='dashed'?'9 6':look.line==='dotted'?'0.3 7':undefined}/>
  </svg>
  {#if look.compass}<span class="rose"><Rose size={46}/></span>{/if}
  {#each towns as town}
    <span class="pin" data-shape={look.marker} style:left={town.x+'%'} style:top={town.y+'%'}>
      <span class="seal">{#if look.marker!=='dot'}<Icon name={town.icon} size={Math.round(look.markerSize*.52)}/>{/if}</span>
      <span class="pl" class:hidden-name={look.names==='hover'}>{town.name}</span>
    </span>
  {/each}
  </div>
</div>

<style>
  .sample{
    --pc:var(--accent);--rose-ground:var(--chart-paper);
    --land:color-mix(in srgb,var(--art-paper) 92%,var(--chart-edge));
    --ridge:var(--accent);
    position:relative;overflow:hidden;height:100%;color:color-mix(in srgb,var(--art-ink) 73%,var(--chart-edge));
    background:color-mix(in srgb,var(--art-paper) 48%,#699397)
  }
  .land{width:100%;height:100%}
  .mat{position:relative;height:220px}
  .mat.frame{padding:20px}
  .border{position:absolute;inset:0}
  [data-wash=aged] .land{filter:sepia(.5) saturate(.85)}
  [data-wash=ink] .land{filter:grayscale(1) sepia(.42)}
  .rose{position:absolute;bottom:14px;left:16px;color:var(--chart-ink)}
  .pin{position:absolute;display:block}
  .pin:not(:hover) .hidden-name{visibility:hidden}
</style>
