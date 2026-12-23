<script lang="ts">
  // Two sheets of weather sliding at different speeds, so it has some depth. Moved by the graphics card, so a TV keeps up.
  import {weatherTile,type Weather} from './light';
  let {kind,strength}:{kind:Exclude<Weather,'none'>;strength:number}=$props();
  const tile=$derived(weatherTile(kind));
</script>
<div class="weather {kind}" aria-hidden="true" style:opacity={strength/100} style:--side={tile.side+'px'}>
  {#each [1,1.6] as depth}
    <div class="sheet" style:--depth={depth} style:background-image={'url("'+tile.url+'")'} style:background-size={tile.side*depth+'px'}></div>
  {/each}
</div>
<style>
.weather{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.rain{rotate:9deg;inset:-20%}
.sheet{--step:calc(var(--side)*var(--depth));position:absolute;inset:calc(var(--step)*-1);will-change:transform;animation:fall calc(var(--time)/var(--depth)) linear infinite}
.rain{--time:.55s}
.snow{--time:11s}
.embers .sheet{--time:13s;animation-name:rise}
.mist .sheet{--time:70s;animation-name:drift}
@keyframes fall{to{transform:translateY(var(--step))}}
@keyframes rise{to{transform:translateY(calc(var(--step)*-1))}}
@keyframes drift{to{transform:translateX(var(--step))}}
@media (prefers-reduced-motion:reduce){.sheet{animation:none}}
</style>
