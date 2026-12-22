<script lang="ts">
  // The heading shared by both pin pop-ups, with the place's picture above it.
  import Icon from '../components/Icon.svelte';
  import {inkOn} from './cartography';
  let {kind,title,icon,colour,at='',picture='',small=false}:
    {kind:string;title:string;icon:string;colour:string;at?:string;picture?:string;small?:boolean}=$props();
</script>

<div class="place-head" class:small style:--pc={colour} data-ink={inkOn(colour)}>
  {#if picture}<div class="picture" style:background-image={`url("${picture}")`}></div>{/if}
  <div class="plate">
    <span class="crest"><Icon name={icon} size={small?17:21}/></span>
    <span class="who"><small>{kind}</small><strong>{title}</strong></span>
    {#if at}<span class="ref" title="Map square">{at}</span>{/if}
  </div>
</div>

<style>
  .place-head{display:block;color:var(--ink)}
  .picture{height:140px;background-size:cover;background-position:center}
  .small .picture{height:96px}
  .plate{display:flex;align-items:center;gap:11px;padding:14px 16px 6px}
  .small .plate{padding:11px 14px 9px;gap:9px}
  .plate:first-child{padding-right:76px}
  .small .plate:first-child{padding-right:14px}
  .crest{flex:none;width:36px;height:36px;display:grid;place-items:center;border-radius:50%;background:var(--pc);color:var(--on-art);border:2px solid var(--on-art);box-shadow:0 1px 4px #0005}
  [data-ink=dark] .crest{color:var(--binding)}
  .small .crest{width:29px;height:29px}
  .who{flex:1;min-width:0;display:grid;gap:1px;overflow-wrap:anywhere}
  .who small{font:13px/1.3 var(--font-ui);color:var(--ink-2)}
  .who strong{font:600 21px/1.15 var(--font-display)}
  .small .who strong{font-size:18px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden}
  .ref{flex:none;font:600 13px var(--font-ui);color:var(--ink-2)}
</style>
