<script lang="ts">
  // One spell area, drawn the same way for the DM and on the player screen.
  import {hexCorners} from './hex';
  import {shapePath} from './fog';
  import {areaCells,areaCorners,type Area,type Scene} from './scene';
  let {area,scene,height}:{area:Area;scene:Scene;height:number}=$props();
  const size=$derived(1200/scene.grid);
  const cells=$derived(areaCells(area,scene,height));
</script>
<g fill={area.ink} stroke={area.ink}>
  {#each cells as p}
    {#if scene.gridKind==='hex'}<path d={shapePath(hexCorners(p,size*.92))} fill-opacity=".34" stroke="none"/>
    {:else}<rect x={p.x-size*.46} y={p.y-size*.46} width={size*.92} height={size*.92} fill-opacity=".34" stroke="none"/>{/if}
  {/each}
  {#if area.kind==='circle'}
    <circle cx={area.a.x} cy={area.a.y} r={Math.hypot(area.b.x-area.a.x,area.b.y-area.a.y)} fill-opacity=".16" stroke-width={size*.08}/>
  {:else}
    <polygon points={areaCorners(area,scene).map(p=>p.x+','+p.y).join(' ')} fill-opacity=".16" stroke-width={size*.08} stroke-linejoin="round"/>
  {/if}
</g>
