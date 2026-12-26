<script lang="ts">
  // The engraved coin Wayfarer's sheets use, one metal per coin.
  import {COIN_NAMES,type Coin} from './partyBags';
  let {coin,size=16}:{coin:Coin;size?:number}=$props();
</script>
<svg class={coin} viewBox="0 0 28 28" width={size} height={size} role="img" aria-label={COIN_NAMES[coin]}>
  <title>{COIN_NAMES[coin]}</title>
  <circle cx="14" cy="14" r="12"/><circle class="ring" cx="14" cy="14" r="8.2"/><path d="m14 8 4 6-4 6-4-6z"/>
</svg>
<style>
  svg{flex:none;display:block;color:color-mix(in srgb,var(--metal) 82%,var(--ink));fill:none;stroke:currentColor;stroke-width:1.5}
  circle:first-of-type{fill:color-mix(in srgb,var(--metal) 45%,transparent)}
  .ring{stroke-width:1;stroke-dasharray:1 2}
  path{fill:currentColor}
  .pp{--metal:#5f9cc9}.gp{--metal:#d79a12}.ep{--metal:#86a03a}.sp{--metal:#8d979d}.cp{--metal:#b8622c}
</style>
