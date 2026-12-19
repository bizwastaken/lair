<script lang="ts">
  // Ctrl/Cmd+K: jump to any page, search all text, or create something new.
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { SearchHit } from '../types';
  import Icon from './Icon.svelte';

  let q = $state('');
  let index = $state(0);
  let hits = $state<SearchHit[]>([]);
  let input: HTMLInputElement | undefined = $state();

  $effect(() => {
    input?.focus();
  });

  $effect(() => {
    const query = q;
    if (!query.trim()) return void (hits = []);
    const t = setTimeout(async () => (hits = await api.search(query, 8)), 90);
    return () => clearTimeout(t);
  });

  type Item = { key: string; icon: string; color?: string; label: string; hint: string; html?: string; run: () => void };

  const items = $derived.by<Item[]>(() => {
    const s = q.trim().toLowerCase();
    const titled = (s ? app.pages.filter((p) => p.title.toLowerCase().includes(s)) : app.recent).slice(0, 7);
    const seen = new Set(titled.map((p) => p.id));
    const out: Item[] = titled.map((p) => {
      const t = app.typeById.get(p.type_id);
      return { key: p.id, icon: t?.icon ?? 'file-text', color: t?.color, label: p.title, hint: p.subtype || t?.name || '', run: () => app.go({ name: 'page', id: p.id }) };
    });
    for (const h of hits) {
      if (seen.has(h.id)) continue;
      const t = app.typeById.get(h.type_id);
      out.push({ key: 'fts' + h.id, icon: t?.icon ?? 'file-text', color: t?.color, label: h.title, hint: 'Text match', html: h.snippet, run: () => app.go({ name: 'page', id: h.id }) });
    }
    const title = q.trim();
    const exact = app.pageByTitle.has(s);
    // Typing a new name offers to create it; typing a type name offers that type.
    const creatable = app.types.filter((t) => !s || t.name.toLowerCase().includes(s) || t.plural.toLowerCase().includes(s));
    const createTypes = creatable.length ? creatable : exact ? [] : app.types.slice(0, 4);
    for (const t of createTypes) {
      {
        out.push({ key: 'new' + t.id, icon: 'plus', color: t.color, label: creatable.length || !title ? `New ${t.name}` : `New ${t.name}: “${title}”`, hint: 'Create', run: () => app.newPage(t.id, creatable.length ? '' : title) });
      }
    }
    const nav: [string, string, () => void][] = [
      ['Home', 'house', () => app.go({ name: 'home' })],
      ['Templates', 'layers', () => app.openGallery()],
      ['Timeline', 'chart-gantt', () => app.go({ name: 'timeline' })],
      ['Boards', 'shapes', () => app.go({ name: 'boards' })],
      ['Maps', 'map', () => app.go({ name: 'maps' })],
      ['Relationship graph', 'network', () => app.go({ name: 'graph' })],
      ['DM Sidekick · Roll tables', 'list-ordered', () => app.go({ name: 'sidekick' })],
      ['Table (VTT)', 'swords', () => app.go({ name: 'table' })],
      ['World settings', 'settings', () => app.go({ name: 'settings' })],
    ];
    for (const [label, icon, run] of nav) if (!s || label.toLowerCase().includes(s)) out.push({ key: 'nav' + label, icon, label, hint: 'Go to', run });
    return out.slice(0, 16);
  });

  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') (index = Math.min(index + 1, items.length - 1)), e.preventDefault();
    else if (e.key === 'ArrowUp') (index = Math.max(index - 1, 0)), e.preventDefault();
    else if (e.key === 'Enter') items[index]?.run();
    else if (e.key === 'Escape') app.paletteOpen = false;
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={() => (app.paletteOpen = false)}>
  <div class="palette glass" onclick={(e) => e.stopPropagation()}>
    <div class="search">
      <Icon name="search" size={17} />
      <input bind:this={input} bind:value={q} oninput={() => (index = 0)} onkeydown={key} placeholder="Search your world, or type a name to create it" />
      <kbd>Esc</kbd>
    </div>
    <div class="results">
      {#each items as it, i (it.key)}
        <button class="row" class:on={i === index} onmouseenter={() => (index = i)} onclick={it.run}>
          <span class="ic" style:color={it.color}><Icon name={it.icon} size={15} /></span>
          <span class="main">
            <span class="lbl">{it.label}</span>
            {#if it.html}<span class="snip">{@html it.html}</span>{/if}
          </span>
          <span class="hint">{it.hint}</span>
        </button>
      {/each}
    </div>
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 100;
    background: rgba(0, 0, 0, 0.35);
    display: flex;
    justify-content: center;
    padding-top: 14vh;
    animation: fade 0.15s ease;
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  .palette {
    width: min(640px, 92vw);
    max-height: 62vh;
    display: flex;
    flex-direction: column;
    background: color-mix(in srgb, var(--bg-app) 88%, transparent);
    box-shadow: 0 40px 100px -30px rgba(0, 0, 0, 0.9);
    overflow: hidden;
    animation: pop 0.18s ease;
  }
  @keyframes pop {
    from {
      transform: translateY(-6px) scale(0.985);
      opacity: 0;
    }
  }
  .search {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 16px;
    height: 54px;
    border-bottom: 1px solid var(--line);
    color: var(--ink-3);
  }
  .search input {
    flex: 1;
    background: none;
    border: 0;
    outline: none;
    font-size: 16px;
    color: var(--ink);
  }
  .results {
    overflow-y: auto;
    padding: 6px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    padding: 8px 10px;
    border-radius: 8px;
    text-align: left;
  }
  .row.on {
    background: color-mix(in srgb, var(--ink) 7%, transparent);
  }
  .ic {
    display: grid;
    color: var(--ink-3);
  }
  .main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .lbl {
    font-size: 14px;
  }
  .snip {
    font-size: 12px;
    color: var(--ink-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .snip :global(mark) {
    background: color-mix(in srgb, var(--accent) 30%, transparent);
    color: var(--ink);
    border-radius: 2px;
  }
  .hint {
    font-size: 11.5px;
    color: var(--ink-4);
  }
</style>
