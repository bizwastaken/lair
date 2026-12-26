<script lang="ts">
  import {schoolIcon} from './spellIcons';
  let {school,size=28}:{school:unknown;size?:number}=$props();
</script>
<span class="sigil" aria-hidden="true" style:width={size+'px'} style:height={size+'px'}>{@html schoolIcon(school)}</span>
<style>
  .sigil{flex:none;display:block;max-width:none}
  .sigil :global(svg){display:block;width:100%;height:100%}
</style>
