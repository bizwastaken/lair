<script lang="ts">
  // Everything here is seen by the players. Never add tokens, names, the DM's notes, the party marker or
  // wall lines over map art: they give away what the fog is hiding.
  import {tv} from './tv.svelte';
  import {tvBox,pixelsPerInch} from './tvView';
  import {pathCells} from './scene';
  import Mist from './Mist.svelte';
  import AreaMark from './AreaMark.svelte';
  import Weather from './Weather.svelte';
  import {wallPath} from './walls';
  import {lights} from './light';
  import TvCard from './TvCard.svelte';
  import MovingMap from '../../lib/components/MovingMap.svelte';

  let {peek=false}:{/** The DM's small picture of it: shows the map while the TV is black, and holds still. */ peek?:boolean}=$props();
  const scene=$derived(tv.black&&!peek||tv.card?undefined:tv.scene);
  const box=$derived(tvBox(tv.setup,tv.window,tv.screen,tv.scene?.grid??24,tv.height,tv.center[tv.key]));
  const size=$derived(1200/(tv.scene?.grid??24));
  // A moving map is not part of the drawing, so it is laid under it: this many pixels to one map unit.
  const unit=$derived(Math.min(tv.window.width/box.width,tv.window.height/box.height));
  const inch=$derived(pixelsPerInch(tv.screen,tv.setup));
</script>
<div class="tv">
  {#if scene}
    {@const view=[box.center.x-box.width/2,box.center.y-box.height/2,box.width,box.height].join(' ')}
    {@const turn=`rotate(${tv.setup.rotation} ${box.center.x} ${box.center.y})`}
    {@const weather=!peek&&scene.weather!=='none'?scene.weather:undefined}
    {#if tv.moving}
      {@const x=box.center.x*unit}{@const y=box.center.y*unit}
      <div class="film" style:left={tv.window.width/2-x+'px'} style:top={tv.window.height/2-y+'px'} style:width={1200*unit+'px'} style:height={tv.height*unit+'px'} style:transform={`rotate(${tv.setup.rotation}deg)`} style:transform-origin={`${x}px ${y}px`}>
        <MovingMap image={tv.moving} playing={!peek} tint={scene.light!=='day'?lights[scene.light][1]:''} strength={scene.lightStrength}/>
      </div>
    {/if}
    <svg viewBox={view}>
      <defs>
        <pattern id="tv-squares" patternUnits="userSpaceOnUse" width={size} height={size} x={scene.dx*size/100} y={scene.dy*size/100}>
          <path d={'M0 '+size+' V0 H'+size} fill="none" stroke={scene.gridInk||(tv.image?'#fff4da':'#33251a')} stroke-width={size*.046*scene.gridWidth/100} opacity={scene.opacity/100}/>
        </pattern>
        <clipPath id="tv-edge"><rect width="1200" height={tv.height}/></clipPath>
      </defs>
      <g transform={turn}>
        <g clip-path="url(#tv-edge)">
          {#if !tv.moving}<rect width="1200" height={tv.height} fill="#dcc79c"/>{/if}
          {#if tv.image&&!tv.moving}<image href={tv.image} width="1200" height={tv.height}/>{/if}
          {#if scene.light!=='day'&&!tv.moving}<rect class="tint" width="1200" height={tv.height} fill={lights[scene.light][1]} fill-opacity={scene.lightStrength/100}/>{/if}
          {#if scene.show&&tv.setup.grid}<rect width="1200" height={tv.height} fill="url(#tv-squares)"/>{/if}
          {#if !tv.image}
            {#each scene.walls as wall}
              <!-- A secret door is drawn as wall until it opens. -->
              {@const hidden=wall.secret&&!wall.open}
              {#if !(wall.door&&wall.open)}<path d={wallPath(wall)} fill="none" stroke={wall.door&&!hidden?'#8a5a2b':wall.window?(wall.view==='shut'?'#8a5a2b':'#6f9db3'):wall.style==='cover'?'#5c6b3a':wall.style==='curtain'?'#7d3b3b':'#33251a'} stroke-width={size*(wall.style==='low'?.07:.16)} stroke-dasharray={wall.bars&&wall.door&&!hidden?size*.08+' '+size*.08:undefined} stroke-linecap={wall.bend||wall.bars&&!hidden?'butt':'square'}/>{/if}
            {/each}
          {/if}
          {#each scene.areas as area (area.id)}<AreaMark {area} {scene} height={tv.height}/>{/each}
        </g>
      </g>
    </svg>
    <!-- Weather lies between the map and the fog, so it never moves over what is hidden. -->
    {#if weather}<Weather kind={weather} strength={scene.weatherStrength} wind={scene.wind??20}/>{/if}
    <svg viewBox={view}>
      <defs>
        <Mist id="tv-mist" {scene} height={tv.height} live={tv.live}/>
        <clipPath id="tv-top"><rect width="1200" height={tv.height}/></clipPath>
      </defs>
      <g transform={turn}>
        {#if weather}<path d={'M-9999-9999H11199V'+(tv.height+9999)+'H-9999ZM0 0V'+tv.height+'H1200V0Z'} fill="#000" fill-rule="evenodd"/>{/if}
        <!-- The fog is not clipped: it has to lie over the map's edge, or a thin line shows where the map ends. -->
        <rect x="-4" y="-4" width="1208" height={tv.height+8} mask="url(#tv-mist)" fill="#000"/>
        <g clip-path="url(#tv-top)">
          {#if tv.shape}
            {@const {a,b,area,label}=tv.shape}
            {#if area}<AreaMark {area} {scene} height={tv.height}/>
            {:else}
              <g fill="#e9b44c" fill-opacity=".38" stroke="#e9b44c" stroke-width={size*.06}>
                {#each pathCells(a,b,scene) as p}<rect x={p.x-size/2} y={p.y-size/2} width={size} height={size}/>{/each}
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>
              </g>
            {/if}
            <text x={b.x} y={b.y-size*.7} transform={`rotate(${-tv.setup.rotation} ${b.x} ${b.y})`} text-anchor="middle" font-size={size*.5} font-weight="600" fill="#fff4da" stroke="#000" stroke-width={size*.12} paint-order="stroke">{label}</text>
          {/if}
        </g>
      </g>
    </svg>
  {/if}
  {#if tv.card}{#key tv.card}<TvCard card={tv.card}/>{/key}{/if}
  {#if tv.setup.dim&&(scene||tv.card)}<div class="dim" style:opacity={tv.setup.dim}></div>{/if}
  {#if tv.ruler&&!peek}
    <div class="ruler"><i style:width={6*inch+'px'}></i><span>This bar should measure 6 inches (152 mm)</span></div>
  {/if}
</div>
<style>
.tv{position:fixed;inset:0;background:#000;cursor:none;overflow:hidden;font:600 20px var(--font-ui,sans-serif)}
svg,.film{position:absolute;inset:0;display:block;width:100%;height:100%}
svg{pointer-events:none}
.film{inset:auto}
.tint{mix-blend-mode:multiply}
.dim{position:absolute;inset:0;background:#000}
.ruler{position:absolute;inset:auto 0 12%;display:grid;justify-items:center;gap:12px;color:#fff}
.ruler i{display:block;height:34px;background:#fff}
.ruler span{background:#000;padding:4px 10px}
</style>
