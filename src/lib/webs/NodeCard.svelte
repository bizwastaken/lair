<script lang="ts">
  // A page as a small card on a web.
  import { app } from '../store.svelte';
  import type { PageSummary } from '../types';
  import Icon from '../components/Icon.svelte';
  import { pageMenu, showMenu } from '../contextmenu.svelte';

  let { page, x, y, w = 190, h = 56, focus = false, sub = '', centre }: { /** Draw the web around this page instead. */ centre?: () => void; page: PageSummary; x: number; y: number; w?: number; h?: number; focus?: boolean; sub?: string } = $props();
  const t = $derived(app.typeById.get(page.type_id));
</script>

<button
  class="nc"
  class:focus
  style:left={`${x}px`}
  style:top={`${y}px`}
  style:width={`${w}px`}
  style:height={`${h}px`}
  style:--c={t?.color}
  onclick={(e) => app.openPage(page.id, e)}
  oncontextmenu={(e) => {
    const [head, ...rest] = pageMenu(page.id);
    showMenu(e, [head, ...(centre && !focus ? [{ label: 'Centre the web here', icon: 'crosshair', run: centre }, { sep: true }] : []), ...rest]);
  }}
  title="Open (Ctrl click to open beside)"
>
  {#if page.banner}
    <span class="av" style:background-image={`url("${app.asset(page.banner)}")`}></span>
  {:else}
    <span class="av ic"><Icon name={t?.icon ?? 'file-text'} size={15} /></span>
  {/if}
  <span class="txt">
    <span class="ttl">{page.title}</span>
    <span class="sub">{sub || page.subtype || t?.name}</span>
  </span>
</button>

<style>
  .nc {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 0 10px 0 8px;
    border-radius: 6px;
    background: var(--bg-raised);
    border: 1.5px solid color-mix(in srgb, var(--c, var(--ink)) 40%, transparent);
    box-shadow: 0 10px 26px -14px rgba(0, 0, 0, 0.9);
    text-align: left;
    color: var(--ink);
  }
  .nc:hover {
    border-color: var(--c, var(--ink));
  }
  .nc.focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent), 0 10px 26px -14px rgba(0, 0, 0, 0.9);
  }
  .av {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    flex: none;
    background-size: cover;
    background-position: center;
    border: 1.5px solid color-mix(in srgb, var(--c, var(--ink)) 55%, transparent);
  }
  .av.ic {
    display: grid;
    place-items: center;
    color: var(--c);
    background: color-mix(in srgb, var(--c, var(--ink)) 12%, transparent);
  }
  .txt {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .ttl {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 560;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.15;
  }
  .sub {
    font-size: 12px;
    font-style: italic;
    color: var(--ink-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
