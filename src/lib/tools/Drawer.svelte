<script lang="ts">
  // Reference drawer: stat blocks and rules open here beside whatever you're doing.
  import Icon from '../components/Icon.svelte';
  import { render } from '../markdown';
  import { app } from '../store.svelte';
  import { drawer } from './reference.svelte';
  import { library } from './library.svelte';
  import ReferenceCard from './ReferenceCard.svelte';

  // Rule text links to other rules with [[Name]]; those open here too.
  let {offset=0,pane}:{offset?:number;pane?:string}=$props();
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

<svelte:window onkeydown={(e) => e.key === 'Escape' && !e.defaultPrevented && !pane && !drawer.owner && drawer.item && drawer.close()} />

{#if drawer.item && drawer.owner===pane && !app.playerView}
  {#if drawer.item.kind==='entry'}
      {#key drawer.item.entry.slug}
        <aside style:--offset={offset+"px"} class="drawer card"><ReferenceCard entry={drawer.item.entry} close={()=>drawer.close()}/></aside>
      {/key}
  {:else}
    <aside style:--offset={offset+"px"} class="drawer">
      <button class="close" title="Close (Esc)" onclick={()=>drawer.close()}><Icon name="x" size={16}/></button>
      <p class="cat">{drawer.item.category}</p>
      <h3>{drawer.item.title}</h3>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="prose" onclick={click}>{@html html}</div>
    </aside>
  {/if}
{/if}

<style>
  .drawer.card{bottom:auto;max-height:calc(100dvh - 84px);border:none;border-radius:0;background:none;padding:0}
  .drawer {
    position: fixed;
    top: 64px;
    right: calc(12px + var(--offset));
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
  @media(max-width:980px){.drawer{right:12px}}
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
