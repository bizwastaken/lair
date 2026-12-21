<script lang="ts">
  import { menu, closeMenu, type MenuItem } from '../contextmenu.svelte';
  import Icon from './Icon.svelte';

  let {pane}:{pane?:string}=$props();
  let el = $state<HTMLDivElement>();
  let asking = $state<MenuItem | null>(null);
  let pos = $state({ x: 0, y: 0 });

  // Keep the menu on screen.
  $effect(() => {
    const m = menu.open;
    asking = null;
    if (!m||m.pane!==pane) return;
    pos = { x: m.x, y: m.y };
    queueMicrotask(() => {
      if (!el) return;
      const {innerWidth,innerHeight}=el.ownerDocument.defaultView!;
      const r = el.getBoundingClientRect();
      pos = { x: Math.min(m.x, innerWidth - r.width - 8), y: Math.min(m.y, innerHeight - r.height - 8) };
    });
  });

  async function pick(it: MenuItem) {
    if (it.disabled) return;
    if (it.confirm && asking !== it) return void (asking = it);
    closeMenu();
    await it.run?.();
  }
</script>

<svelte:window
  onkeydown={(e) => e.key === 'Escape' && closeMenu()}
  onblur={closeMenu}
  onresize={closeMenu}
/>

{#if menu.open && menu.open.pane===pane}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="scrim" onpointerdown={closeMenu} oncontextmenu={(e) => (e.preventDefault(), closeMenu())}></div>
  <div class="ctx" role="menu" bind:this={el} style:left={`${pos.x}px`} style:top={`${pos.y}px`}>
    {#each menu.open.items as it}
      {#if it.sep}
        <div class="sep"></div>
      {:else}
        <button role="menuitem" class:danger={it.danger} disabled={it.disabled} onclick={() => pick(it)}>
          <span class="ic">{#if it.icon}<Icon name={it.icon} size={14} />{/if}</span>
          <span class="lb">{asking === it ? `${it.label}? Click again` : it.label}</span>
          {#if it.hint}<span class="hint">{it.hint}</span>{/if}
        </button>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 900;
  }
  .ctx {
    position: fixed;
    z-index: 901;
    min-width: 200px;
    max-width: min(320px,calc(100vw - 16px));
    max-height: calc(100vh - 16px);
    overflow-y:auto;
    overflow-wrap:anywhere;
    padding: 4px;
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    font-size: 13px;
  }
  button {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    padding: 6px 8px;
    border-radius: var(--radius-sm);
    text-align: left;
    color: var(--ink-2);
  }
  button:hover:not(:disabled) {
    background: var(--glass-soft);
    color: var(--ink);
  }
  button:disabled {
    opacity: 0.45;
  }
  .ic {
    width: 16px;
    display: grid;
    place-items: center;
    color: var(--ink-3);
  }
  .lb {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .hint {
    color: var(--ink-4);
    font-size: 12px;
    white-space: nowrap;
    max-width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .danger,
  .danger .ic {
    color: var(--danger);
  }
  .sep {
    height: 1px;
    margin: 4px 6px;
    background: var(--line);
  }
</style>
