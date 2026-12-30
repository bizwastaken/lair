<script lang="ts">
  import type {Snippet} from 'svelte';
  let {label,hint='',children}:{label:string;hint?:string;children:Snippet}=$props();
</script>
<div class="row">
  <div class="name">{label}{#if hint}<small>{hint}</small>{/if}</div>
  <div class="control">{@render children()}</div>
</div>
<style>
  .row{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 24px;padding:13px 0;border-top:1px solid var(--line);font-size:14px}
  .name{flex:1 1 230px;min-width:0;overflow-wrap:anywhere;font-weight:550;color:var(--ink)}
  small{display:block;max-width:56ch;margin-top:3px;font:400 12.5px/1.5 var(--font-ui);color:var(--ink-2)}
  .control{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;max-width:100%}
  .control :global(.input){max-width:100%}
  @container(max-width:520px){.row{gap:9px 12px}.name{flex-basis:160px}}
</style>
