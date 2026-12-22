<script lang="ts">
  // The painted heading shared by both pin pop-ups, with the place's picture above it.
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
  .place-head{--on:var(--on-art);display:block;color:var(--on)}
  .place-head[data-ink=dark]{--on:var(--binding)}
  .picture{height:148px;background-size:cover;background-position:center;border-bottom:3px solid var(--pc);position:relative}
  .picture::after{content:"";position:absolute;inset:7px;border:1px solid var(--on-art);opacity:.75}
  .small .picture{height:92px}
  .plate{position:relative;display:flex;align-items:center;gap:12px;background:var(--pc);padding:15px 17px 15px 15px;min-height:74px}
  .plate::after{content:"";position:absolute;inset:4px;border:1px solid var(--on);opacity:.45;pointer-events:none}
  .small .plate{padding:10px 13px 11px 11px;min-height:0;gap:9px}
  .crest{flex:none;width:40px;height:40px;display:grid;place-items:center;border-radius:50%;background:var(--on);color:var(--pc);box-shadow:0 0 0 2px var(--pc),0 0 0 3px var(--on)}
  .small .crest{width:31px;height:31px}
  .picture+.plate .crest{margin-top:-36px;align-self:flex-start}
  .small .picture+.plate .crest{margin-top:-25px}
  .who{flex:1;min-width:0;display:grid;gap:3px;overflow-wrap:anywhere}
  .who small{font:600 10.5px/1.2 var(--font-ui);letter-spacing:.11em;text-transform:uppercase}
  .who strong{font:600 23px/1.08 var(--font-display)}
  .small .who strong{font-size:19px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden}
  .ref{flex:none;align-self:center;font:600 14px var(--font-display);border:1px solid var(--on);padding:2px 6px;z-index:1}
</style>
