<script lang="ts">
  // A square or hex grid over a map. `cell` is the width of one cell in screen pixels.
  import {gridTile,type MapGridStyle} from './cartography';
  let {w,h,cell,grid}:{w:number;h:number;cell:number;grid:MapGridStyle}=$props();
  const tile=$derived(gridTile(grid.kind,cell));
  const id=$props.id();
</script>

{#if cell>=7}
  <svg width={w} height={h} aria-hidden="true">
    <pattern {id} width={tile.w} height={tile.h} patternUnits="userSpaceOnUse"><path d={tile.d} fill="none" stroke="#000" stroke-width="1"/></pattern>
    <rect width={w} height={h} fill={'url(#'+id+')'} opacity={grid.opacity/100}/>
  </svg>
{/if}

<style>svg{position:absolute;left:0;top:0;pointer-events:none}</style>
