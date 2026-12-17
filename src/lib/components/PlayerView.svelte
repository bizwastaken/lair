<script lang="ts">
  // What the players see: a clean, full-screen page with every DM-only part removed
  // (secret callouts, %% notes, properties, relationships). Links open other pages here.
  import { untrack } from 'svelte';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { Page } from '../types';
  import { embedTitles, render } from '../markdown';
  import Icon from './Icon.svelte';

  let { id }: { id: string } = $props();
  let current = $state(untrack(() => id));
  let trail = $state<string[]>([]);
  let page = $state<Page | null>(null);
  let embeds = $state<Record<string, string>>({});

  $effect(() => {
    const pid = current;
    untrack(async () => {
      page = await api.getPage(pid);
      embeds = {};
      for (const t of embedTitles(page?.body ?? '')) {
        const hit = app.pageByTitle.get(t.toLowerCase());
        if (hit) api.getPage(hit.id).then((p) => (embeds = { ...embeds, [t.toLowerCase()]: p?.body ?? '' }));
      }
    });
  });

  const html = $derived(
    page
      ? render(page.body, {
          resolve: (t) => app.pageByTitle.get(t.toLowerCase()),
          showSecrets: false,
          asset: (s) => app.asset(s),
          embed: (t) => embeds[t.toLowerCase()],
          depth: 1,
        })
      : '',
  );
  const type = $derived(page ? app.typeById.get(page.type_id) : undefined);

  function click(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest('a.wikilink') as HTMLAnchorElement | null;
    if (!a) return;
    e.preventDefault();
    const hit = app.pageByTitle.get((a.dataset.title ?? '').toLowerCase());
    if (hit) {
      trail = [...trail, current];
      current = hit.id;
    }
  }
  function back() {
    current = trail.at(-1)!;
    trail = trail.slice(0, -1);
  }
  const close = () => (app.playerView = null);
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && close()} />

<div class="pv" role="dialog" aria-label="Player view">
  <div class="tools">
    {#if trail.length}<button class="btn small ghost" onclick={back}><Icon name="arrow-left" size={14} /> Back</button>{/if}
    <span class="tag">Player view · secrets hidden</span>
    <button class="btn small" onclick={close} title="Esc"><Icon name="x" size={14} /> Close</button>
  </div>
  {#if page}
    <article class="sheet folio">
      {#if page.banner}<div class="banner" style:background-image={`url("${app.asset(page.banner)}")`}></div>{/if}
      {#if type}<div class="kind">{page.subtype || type.name}</div>{/if}
      <h1>{page.title}</h1>
      {#if page.summary}<p class="lede">{page.summary}</p>{/if}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="prose" onclick={click}>{@html html}</div>
    </article>
  {/if}
</div>

<style>
  .pv {
    position: fixed;
    inset: 0;
    z-index: 100;
    overflow: auto;
    background: radial-gradient(ellipse at 50% 0%, #1d2533, #07090d 75%);
    padding: 70px 20px 80px;
  }
  .tools {
    position: fixed;
    top: 14px;
    right: 18px;
    left: 18px;
    display: flex;
    align-items: center;
    gap: 8px;
    justify-content: flex-end;
    z-index: 2;
    opacity: 0.35;
    transition: opacity 0.2s;
  }
  .tools:hover {
    opacity: 1;
  }
  .tag {
    font-family: var(--font-display);
    font-style: italic;
    color: var(--ink-3);
    font-size: 13px;
    margin-right: auto;
  }
  .sheet {
    max-width: 820px;
    margin: 0 auto;
    padding: 48px 64px 56px;
    border-radius: 6px;
    box-shadow: 0 30px 120px rgba(0, 0, 0, 0.7);
  }
  .banner {
    margin: -48px -64px 28px;
    height: 300px;
    background-size: cover;
    background-position: center 30%;
    border-radius: 6px 6px 0 0;
  }
  .kind {
    font-family: var(--font-display);
    font-style: italic;
    color: var(--ink-3);
    font-size: 17px;
  }
  h1 {
    font-family: var(--font-display);
    font-variation-settings: 'SOFT' 100, 'WONK' 1, 'opsz' 144;
    font-size: 64px;
    line-height: 1;
    margin: 4px 0 14px;
    color: var(--ink);
  }
  .lede {
    font-family: var(--font-display);
    font-style: italic;
    font-size: 21px;
    color: var(--ink-2);
    margin: 0 0 20px;
  }
  .prose {
    font-size: 19px;
  }
</style>
