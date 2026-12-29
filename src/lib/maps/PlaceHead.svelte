<script lang="ts">
  // Heading for the selected place.
  import Icon from '../components/Icon.svelte';
  import {inkOn} from './cartography';
  let {kind,title,icon,colour,picture=''}:
    {kind:string;title:string;icon:string;colour:string;picture?:string}=$props();
</script>

<div class="place-head" style:--pc={colour} data-ink={inkOn(colour)}>
  {#if picture}<div class="picture" style:background-image={`url("${picture}")`}></div>{/if}
  <div class="plate">
    <span class="crest"><Icon name={icon} size={21}/></span>
    <span class="who"><small>{kind}</small><strong>{title}</strong></span>
  </div>
</div>

<style>
  .place-head{display:block;color:var(--ink)}
  .picture{height:140px;background-size:cover;background-position:center}
  .plate{display:flex;align-items:center;gap:11px;padding:14px 16px 6px}
  .plate:first-child{padding-right:76px}
  .crest{flex:none;width:36px;height:36px;display:grid;place-items:center;border-radius:50%;background:var(--pc);color:var(--on-art);border:2px solid var(--on-art);box-shadow:0 1px 4px #0005}
  [data-ink=dark] .crest{color:var(--binding)}
  .who{flex:1;min-width:0;display:grid;gap:1px;overflow-wrap:anywhere}
  .who small{font:13px/1.3 var(--font-ui);color:var(--ink-2)}
  .who strong{font:600 21px/1.15 var(--font-display)}
</style>
