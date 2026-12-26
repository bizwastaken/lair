<script lang="ts">
  import {itemIcon} from './itemIcons';
  import type {Entry} from './compendium.svelte';
  let {entry,size=28}:{entry:Entry;size?:number}=$props();
</script>
<span class="sigil" aria-hidden="true" style:width={size+'px'} style:height={size+'px'}>{@html itemIcon(entry)}</span>
<style>
  .sigil{flex:none;display:block;max-width:none}
  .sigil :global(svg){display:block;width:100%;height:100%}
</style>
