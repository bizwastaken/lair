<script lang="ts">
  import CoinIcon from './CoinIcon.svelte';
  import {COINS,type Coins} from './partyBags';
  let {coins,size=16}:{coins:Coins;size?:number}=$props();
  const held=$derived(COINS.filter(c=>coins[c]));
</script>
<span class="held">{#each held as c (c)}<span>{coins[c]!.toLocaleString()}<CoinIcon coin={c} {size}/></span>{:else}No coins{/each}</span>
<style>
  .held{display:inline-flex;flex-wrap:wrap;justify-content:flex-end;gap:2px 9px;font-variant-numeric:tabular-nums}
  .held>span{display:inline-flex;align-items:center;gap:4px}
</style>
