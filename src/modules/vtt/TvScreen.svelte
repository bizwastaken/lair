<script lang="ts">
  // Everything here is seen by the players. Never add tokens, names, the DM's notes, the party marker or
  // wall lines over map art: they give away what the fog is hiding.
  import {tv} from './tv.svelte';
  import {tvBox,pixelsPerInch} from './tvView';
  import {pathCells} from './scene';
  import Mist from './Mist.svelte';
  import AreaMark from './AreaMark.svelte';
  import TvCard from './TvCard.svelte';

  const scene=$derived(tv.black||tv.card?undefined:tv.scene);
  const box=$derived(tvBox(tv.setup,tv.window,tv.screen,tv.scene?.grid??24,tv.height,tv.center[tv.key]));
  const size=$derived(1200/(tv.scene?.grid??24));
  const inch=$derived(pixelsPerInch(tv.screen,tv.setup));
</script>
<div class="tv">
  {#if scene}
    <svg viewBox={[box.center.x-box.width/2,box.center.y-box.height/2,box.width,box.height].join(' ')}>
      <defs>
        <pattern id="tv-squares" patternUnits="userSpaceOnUse" width={size} height={size} x={scene.dx*size/100} y={scene.dy*size/100}>
          <path d={'M0 '+size+' V0 H'+size} fill="none" stroke={tv.image?'#fff4da':'#33251a'} stroke-width={size*.046} opacity={scene.opacity/100}/>
        </pattern>
        <Mist id="tv-mist" {scene} height={tv.height} live={tv.live}/>
        <clipPath id="tv-edge"><rect width="1200" height={tv.height}/></clipPath>
      </defs>
      <g transform={`rotate(${tv.setup.rotation} ${box.center.x} ${box.center.y})`}>
        <g clip-path="url(#tv-edge)">
          <rect width="1200" height={tv.height} fill="#dcc79c"/>
          {#if tv.image}<image href={tv.image} width="1200" height={tv.height}/>{/if}
          {#if scene.show}<rect width="1200" height={tv.height} fill="url(#tv-squares)"/>{/if}
          {#if !tv.image}
            {#each scene.walls as wall}
              {#if !(wall.door&&wall.open)}<line x1={wall.a.x} y1={wall.a.y} x2={wall.b.x} y2={wall.b.y} stroke={wall.door?'#8a5a2b':'#33251a'} stroke-width={size*.16} stroke-linecap="square"/>{/if}
            {/each}
          {/if}
          {#each scene.areas as area (area.id)}<AreaMark {area} {scene} height={tv.height}/>{/each}
        </g>
        <!-- The fog is not clipped: it has to lie over the map's edge, or a thin line shows where the map ends. -->
        <rect x="-4" y="-4" width="1208" height={tv.height+8} mask="url(#tv-mist)" fill="#000"/>
        <g clip-path="url(#tv-edge)">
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
  {#if tv.ruler}
    <div class="ruler"><i style:width={6*inch+'px'}></i><span>This bar should measure 6 inches (152 mm)</span></div>
  {/if}
</div>
<style>
.tv{position:fixed;inset:0;background:#000;cursor:none;overflow:hidden;font:600 20px var(--font-ui,sans-serif)}
svg{display:block;width:100%;height:100%}
.dim{position:absolute;inset:0;background:#000}
.ruler{position:absolute;inset:auto 0 12%;display:grid;justify-items:center;gap:12px;color:#fff}
.ruler i{display:block;height:34px;background:#fff}
.ruler span{background:#000;padding:4px 10px}
</style>
