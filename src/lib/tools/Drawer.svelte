<script lang="ts">
  // Reference drawer: stat blocks and rules open here beside whatever you're doing.
  import Icon from '../components/Icon.svelte';
  import { render } from '../markdown';
  import { app } from '../store.svelte';
  import { drawer } from './reference.svelte';
  import { library } from './library.svelte';
  import Statblock from './Statblock.svelte';

  // Rule text links to other rules with [[Name]]; those open here too.
  const html = $derived(
    drawer.item?.kind === 'rule'
      ? render(drawer.item.text, { resolve: (t) => (library.rules.some((r) => r.name.toLowerCase() === t.toLowerCase()) ? { id: `rule:${t}`, type_id: 'rule' } : app.pageByTitle.get(t.toLowerCase())), showSecrets: true })
      : '',
  );

  function click(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest('a') as HTMLAnchorElement | null;
    if (!a) return;
    e.preventDefault();
    const title = a.dataset.title ?? a.textContent ?? '';
    const rule = library.rules.find((r) => r.name.toLowerCase() === title.toLowerCase());
    if (rule) drawer.showRule(rule.name, rule.category, rule.url);
    else app.openTitle(title);
  }
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && drawer.item && drawer.close()} />

{#if drawer.item}
  <aside class="drawer fade-in">
    <button class="close" title="Close (Esc)" onclick={() => drawer.close()}><Icon name="x" size={16} /></button>
    {#if drawer.item.kind === 'entry'}
      <Statblock entry={drawer.item.entry} />
    {:else}
      <p class="cat">{drawer.item.category}</p>
      <h3>{drawer.item.title}</h3>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="prose" onclick={click}>{@html html}</div>
    {/if}
  </aside>
{/if}

<style>
  .drawer {
    position: fixed;
    top: 12px;
    right: 12px;
    bottom: 12px;
    z-index: 60;
    width: min(420px, calc(100vw - 24px));
    overflow: auto;
    padding: 20px 22px;
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
  }
  .close {
    position: sticky;
    top: 0;
    float: right;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    margin: -6px -8px 0 8px;
    border-radius: var(--radius-sm);
    color: var(--ink-3);
  }
  .close:hover {
    color: var(--ink);
    background: var(--glass-soft);
  }
  .cat {
    margin: 0;
    font-size: 12px;
    color: var(--ink-3);
  }
  h3 {
    margin: 0 0 8px;
    font-family: var(--font-display);
    font-size: 24px;
    font-weight: 600;
  }
  .prose {
    font-size: 14px;
    line-height: 1.6;
    color: var(--ink-2);
  }
  .prose :global(h2),
  .prose :global(h3) {
    margin: 18px 0 6px;
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 500;
    color: var(--ink);
  }
  .prose :global(a) {
    color: var(--accent);
  }
</style>
