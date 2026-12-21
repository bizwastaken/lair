<script lang="ts">
  import {budget} from './tableMath';
  let {levels,xp}:{levels:number[];xp:number}=$props();
  const b=$derived(budget(levels,xp));
</script>
<div>
  <strong>{b.label}</strong><span>{xp.toLocaleString()} XP {b.high?'/ '+b.high.toLocaleString():''} · 2024</span>
  {#if b.high}
    <div class="meter" title={'Low '+b.low+' · Moderate '+b.moderate+' · High '+b.high}>
      <i style:width={Math.min(100,xp/b.high*100)+'%'}></i>
      {#each [b.low,b.moderate] as cost}<b style:left={cost/b.high*100+'%'}></b>{/each}
    </div>
  {/if}
</div>
<style>
  div{font-size:12px}
  strong{font:600 17px var(--font-display);color:var(--accent)}
  span{float:right;color:var(--ink-2)}
  .meter{margin-top:6px;position:relative;background:var(--line);height:6px}
  i,b{height:100%;position:absolute;background:var(--accent)}
  b{width:2px;background:var(--bg-raised)}
</style>
