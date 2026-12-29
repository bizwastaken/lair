<svelte:options namespace="svg"/>
<script lang="ts">
  import type {Scene} from './scene';
  import {gridTile} from '../../lib/maps/cartography';
  let {id,scene,ink}:{id:string;scene:Scene;ink:string}=$props();
  const size=$derived(1200/scene.grid);
  const tile=$derived(gridTile(scene.gridKind??'square',size));
</script>
<pattern {id} patternUnits="userSpaceOnUse" width={tile.w} height={tile.h} x={scene.dx*size/100} y={scene.dy*size/100}>
  <path d={tile.d} fill="none" stroke={scene.gridInk||ink} stroke-width={size*.046*scene.gridWidth/100} opacity={scene.opacity/100}/>
</pattern>
