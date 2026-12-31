<script lang="ts">
  // Heading for the selected place.
  import Icon from '../components/Icon.svelte';
  import {inkOn} from './cartography';
  let {kind,title,icon,colour,picture='',preview=false}:
    {kind:string;title:string;icon:string;colour:string;picture?:string;preview?:boolean}=$props();
</script>

<span class="place-head" class:preview style:--pc={colour} data-ink={inkOn(colour)}>
  {#if picture}<span class="picture" style:background-image={`url("${picture}")`}></span>{/if}
  <span class="plate">
    <span class="crest"><Icon name={icon} size={21}/></span>
    <span class="who"><small>{kind}</small><strong>{title}</strong></span>
  </span>
</span>

<style>
  .place-head{display:block;color:var(--ink)}
  .picture{display:block;height:140px;background-size:cover;background-position:center}
  .plate{display:flex;align-items:center;gap:11px;padding:14px 16px 6px}
  .place-head:not(.preview) .plate:first-child{padding-right:76px}
  .preview{white-space:normal;padding-bottom:6px}
  .preview .plate{padding:11px 14px 5px}
  .crest{flex:none;width:36px;height:36px;display:grid;place-items:center;border-radius:50%;background:var(--pc);color:var(--on-art);border:2px solid var(--on-art);box-shadow:0 1px 4px #0005}
  [data-ink=dark] .crest{color:var(--binding)}
  .who{flex:1;min-width:0;display:grid;gap:1px;overflow-wrap:anywhere}
  .who small{font:13px/1.3 var(--font-ui);color:var(--ink-2)}
  .who strong{font:600 21px/1.15 var(--font-display)}
</style>
