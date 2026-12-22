<script lang="ts">
  let {size=64}:{size?:number}=$props();
</script>

<svg class="rose" width={size} height={size} viewBox="-54 -54 108 108" fill="none" stroke="currentColor" aria-hidden="true">
  <circle r="40" stroke-width=".8"/>
  <circle r="36" stroke-width="2.5" stroke-dasharray=".9 3.812"/>
  <circle r="31" stroke-width=".65"/>
  {#each [0,45,90,135,180,225,270,315] as angle}
    <g transform={'rotate('+angle+') scale('+(angle%90?'.68':'1')+')'} stroke-width="1.15">
      <path d="M0 -51 8 -8 0 0 -8 -8Z" fill="var(--rose-ground,var(--bg-note))"/>
      <path d="M0 -51 8 -8 0 0Z" fill="currentColor"/>
    </g>
  {/each}
  <circle r="6" fill="var(--rose-ground,var(--bg-note))"/>
  <circle r="2.6" fill="currentColor"/>
</svg>
