<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import type { Button, Layout } from '../tools/sidekickLayout';

  // Sidekick's buttons, as the panel and its Customise page both show them.
  let { buttons, layout, chosen, label, pick, menu, reorder }: {
    buttons:Button[]; layout:Pick<Layout,'columns'|'icons'>; chosen:string; label:string; pick:(b:Button)=>void;
    menu?:(e:MouseEvent,b:Button)=>void; reorder?:(id:string,onto:string)=>void;
  } = $props();
  let dragging = $state('');

  /** Arrow keys move around the grid. */
  function move(e:KeyboardEvent) {
    const by:Record<string,number>={ ArrowUp:-layout.columns,ArrowDown:layout.columns,ArrowLeft:-1,ArrowRight:1 };
    if (!by[e.key] || e.altKey || e.ctrlKey || e.metaKey) return;
    const all=[...(e.currentTarget as HTMLElement).parentElement!.children] as HTMLElement[];
    e.preventDefault();
    all[all.indexOf(e.currentTarget as HTMLElement)+by[e.key]]?.focus();
  }
</script>

<div class={['grid',layout.icons]} class:sorting={!!reorder} style:--columns={layout.columns} role="group" aria-label={label}>
  {#each buttons as b,i (b.id)}
    <button class:solo={i===buttons.length-1&&i%layout.columns===0} aria-pressed={b.id===chosen} class:lifted={dragging===b.id} class:over={dragging && dragging!==b.id} draggable={!!reorder}
      ondragstart={e=>{ dragging=b.id; e.dataTransfer?.setData('text/plain',b.label); }} ondragend={()=>dragging=''}
      ondragover={e=>{ if (dragging) e.preventDefault(); }} ondrop={e=>{ e.preventDefault(); if (dragging && dragging!==b.id) reorder?.(dragging,b.id); dragging=''; }}
      onkeydown={move} onclick={()=>pick(b)} oncontextmenu={menu && (e=>menu(e,b))}>
      {#if layout.icons!=='off'}<Icon name={b.icon} size={layout.icons==='above' ? 19 : 15}/>{/if}<span>{b.label}</span>
    </button>
  {/each}
</div>

<style>
  .grid { display:flex; flex-wrap:wrap; gap:6px; }
  button { flex:1 0 calc((100% + 6px) / var(--columns) - 6px); display:flex; align-items:center; justify-content:center; gap:6px; min-width:0; min-height:36px; padding:6px 4px; font-size:13px; line-height:1.2; color:var(--ink); background:var(--bg-input); border:1px solid var(--line); border-radius:var(--radius-sm); }
  .above button { flex-direction:column; gap:5px; min-height:58px; }
  .above button:only-child,.above button.solo{flex-direction:row;min-height:38px}
  .beside button { justify-content:flex-start; padding-inline:8px; text-align:left; }
  button :global(svg) { flex:none; color:var(--accent); }
  span { min-width:0; max-width:100%; overflow-wrap:anywhere; }
  button:hover,.over:hover { color:var(--accent); border-color:var(--accent); }
  [aria-pressed=true] { color:var(--accent); background:var(--accent-soft); border-color:var(--accent); font-weight:600; }
  .sorting button { cursor:grab; }
  .lifted { opacity:.45; }
</style>
