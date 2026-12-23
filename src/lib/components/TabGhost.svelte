<script lang="ts">
  // The tab in hand while it is dragged, and what letting go will do.
  import {tabDrag,outcome} from '../tabDrag.svelte';
  import {dockVisible} from '../toolkit.svelte';
  import Icon from './Icon.svelte';
</script>
{#if tabDrag.item}
  {#if !dockVisible()&&['bottom','top'].includes(tabDrag.target.to)}
    <i class:lower={tabDrag.target.to==='bottom'}></i>
  {/if}
  <div class:above={tabDrag.y>innerHeight-82} style:left={tabDrag.x+'px'} style:top={tabDrag.y+'px'} class:left={tabDrag.x>innerWidth-240} aria-hidden="true">
    <b><Icon name={tabDrag.item.icon} size={14}/>{tabDrag.item.title}</b><small>{outcome()}</small>
  </div>
{/if}
<style>
  div{position:fixed;z-index:960;margin:14px 0 0 10px;max-width:230px;padding:7px 11px;pointer-events:none;background:var(--bg-raised);border:1px solid var(--accent);border-radius:var(--radius-sm);box-shadow:var(--shadow);font:500 12.5px var(--font-ui);color:var(--ink)}
  i{position:fixed;inset:54px 6px 50% auto;width:min(36vw,390px);z-index:959;pointer-events:none;background:color-mix(in srgb,var(--accent) 12%,transparent);border:2px solid var(--accent);border-radius:var(--radius)}
  i.lower{inset:50% 6px 6px auto}
  .above{translate:0 calc(-100% - 26px)}
  .left{transform:translateX(calc(-100% - 20px))}
  b{display:flex;align-items:center;gap:7px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  b :global(svg){flex:none;color:var(--accent)}
  small{display:block;margin-top:2px;font-size:11.5px;color:var(--ink-2)}
</style>
