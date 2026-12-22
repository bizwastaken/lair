<script lang="ts">
  // The printed margin around a map: a graduated border with letters and numbers.
  import {mapGrid} from './cartography';
  let {w,h,margin=28}:{w:number;h:number;margin?:number}=$props();
  const grid=$derived(mapGrid(w,h));
  // Each square is split in two, alternately inked, as on an old survey sheet.
  const bars=(n:number,length:number)=>Array.from({length:n},(_,i)=>({at:(i*2)*length/(n*2),size:length/(n*2)}));
  const middles=(n:number,length:number)=>Array.from({length:n},(_,i)=>(i+.5)*length/n);
  const lettered=$derived(w/grid.cols>18);
</script>

<svg class="map-frame" width={w+margin*2} height={h+margin*2} viewBox="{-margin} {-margin} {w+margin*2} {h+margin*2}" aria-hidden="true">
  <rect class="paper" x={-margin} y={-margin} width={w+margin*2} height={h+margin*2}/>
  <rect class="line" x={-margin+4.5} y={-margin+4.5} width={w+margin*2-9} height={h+margin*2-9}/>
  <rect class="line" x="-6.5" y="-6.5" width={w+13} height={h+13}/>
  <rect class="line" x="-.5" y="-.5" width={w+1} height={h+1}/>
  {#each [-6,h+1] as y}{#each bars(grid.cols,w) as b}<rect class="ink" x={b.at} {y} width={b.size} height="5"/>{/each}{/each}
  {#each [-6,w+1] as x}{#each bars(grid.rows,h) as b}<rect class="ink" {x} y={b.at} width="5" height={b.size}/>{/each}{/each}
  {#if margin>=24&&lettered}
    {#each [-margin/2-1,h+margin/2+1] as y}{#each middles(grid.cols,w) as x,i}<text {x} {y}>{String.fromCharCode(65+i)}</text>{/each}{/each}
    {#each [-margin/2-1,w+margin/2+1] as x}{#each middles(grid.rows,h) as y,i}<text {x} {y}>{i+1}</text>{/each}{/each}
    {#each [-margin/2-1,w+margin/2+1] as x}{#each [-margin/2-1,h+margin/2+1] as y}
      <path class="ink" d="M{x} {y-5}L{x+5} {y} {x} {y+5} {x-5} {y}Z"/>
    {/each}{/each}
  {/if}
</svg>

<style>
  svg{position:absolute;box-shadow:0 3px 14px #0005;pointer-events:none}
  .paper{fill:var(--chart-paper)}
  .line{fill:none;stroke:var(--chart-edge)}
  .ink{fill:var(--chart-ink)}
  text{fill:var(--chart-ink);font:600 12px var(--font-display);text-anchor:middle;dominant-baseline:central}
</style>
