<script lang="ts">
  import {pinOutline,partySymbol} from './partyPin';
  let {size=46}:{size?:number}=$props();
</script>

<svg class="party-pin" width={size} height={size} viewBox="0 0 46 46" aria-hidden="true">
  <path d={pinOutline} fill="var(--accent)" stroke="var(--on-art)" stroke-width="2" stroke-linejoin="round"/>
  <path d={partySymbol} fill="var(--accent-ink)"/>
</svg>

<style>svg{display:block}</style>
