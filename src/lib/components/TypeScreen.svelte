<script lang="ts">
  // All pages of one type, as a card gallery or a sortable table (like Obsidian Bases).
  import { app } from '../store.svelte';
  import { api } from '../api';
  import { linkTitle } from '../links';
  import type { Page } from '../types';
  import Icon from './Icon.svelte';

  let { id }: { id: string } = $props();

  const type = $derived(app.typeById.get(id));
  let mode = $state<'cards' | 'table'>('cards');
  let sub = $state('');
  let full = $state<Page[]>([]);
  let sortKey = $state('title');
  let sortDir = $state(1);

  const kinds = $derived([...new Set([...(type?.subtypes ?? []), ...app.pages.filter((p) => p.type_id === id && p.subtype).map((p) => p.subtype)])]);
  const preset = $derived(sub ? app.templatesFor(id).find((t) => t.subtype === sub && t.fields?.length && !t.custom) : undefined);
  const pages = $derived(app.pages.filter((p) => p.type_id === id && (!sub || p.subtype === sub)));

  $effect(() => {
    if (mode !== 'table') return;
    const ids = pages.map((p) => p.id);
    Promise.all(ids.map((i) => api.getPage(i))).then((r) => (full = r.filter((x): x is Page => !!x)));
  });

  const cell = (p: Page, key: string): string => {
    if (key === 'title') return p.title;
    if (key === 'subtype') return p.subtype;
    const v = p.props[key];
    return Array.isArray(v) ? v.map((x) => linkTitle(String(x))).join(', ') : v == null ? '' : linkTitle(String(v));
  };

  const rows = $derived([...full].sort((a, b) => cell(a, sortKey).localeCompare(cell(b, sortKey), undefined, { numeric: true }) * sortDir));

  function sortBy(k: string) {
    if (sortKey === k) sortDir = -sortDir;
    else (sortKey = k), (sortDir = 1);
  }
</script>

{#if type}
  <div class="type-screen fade-in">
    <header>
      <span class="ticon" style:color={type.color}><Icon name={type.icon} size={22} stroke={1.5} /></span>
      <h1>{type.plural}</h1>
      <span class="count">{pages.length}</span>
      <div class="tools">
        <div class="seg">
          <button class:on={mode === 'cards'} onclick={() => (mode = 'cards')}>Cards</button>
          <button class:on={mode === 'table'} onclick={() => (mode = 'table')}>Table</button>
        </div>
        <button class="btn" onclick={() => app.openGallery(type.id)}><Icon name="layers" size={14} /> Templates</button>
        <button class="btn primary" onclick={() => preset ? app.createFrom(preset) : app.newPage(type.id, '', { subtype: sub })}>
          <Icon name="plus" size={14} /> New {sub || type.name}
        </button>
      </div>
    </header>

    {#if kinds.length}
      <div class="subs">
        <button class="chip" class:on={!sub} onclick={() => (sub = '')}>All</button>
        {#each kinds as s}
          <button class="chip" class:on={sub === s} onclick={() => (sub = s)}>{s}</button>
        {/each}
      </div>
    {/if}

    {#if !pages.length}
      <div class="empty glass">
        <p>No {sub || type.plural.toLowerCase()} yet.</p>
      </div>
    {:else if mode === 'cards'}
      <div class="cards">
        {#each pages as p (p.id)}
          <button class="card" onclick={() => app.go({ name: 'page', id: p.id })}>
            <div class="art" style:background-image={p.banner ? `url("${app.asset(p.banner)}")` : undefined} style:--c={type.color}>
              {#if !p.banner}<Icon name={type.icon} size={28} stroke={1.2} />{/if}
            </div>
            <div class="body">
              <div class="title">{p.title}</div>
              {#if p.subtype}<div class="sub">{p.subtype}</div>{/if}
              {#if p.summary}<div class="summary">{p.summary}</div>{/if}
            </div>
          </button>
        {/each}
      </div>
    {:else}
      <div class="table-wrap glass">
        <table>
          <thead>
            <tr>
              <th onclick={() => sortBy('title')}>Name</th>
              {#if kinds.length}<th onclick={() => sortBy('subtype')}>Subtype</th>{/if}
              {#each type.fields as f}<th onclick={() => sortBy(f.key)}>{f.label}</th>{/each}
            </tr>
          </thead>
          <tbody>
            {#each rows as p (p.id)}
              <tr onclick={() => app.go({ name: 'page', id: p.id })}>
                <td class="name">{p.title}</td>
                {#if kinds.length}<td>{p.subtype}</td>{/if}
                {#each type.fields as f}<td>{cell(p, f.key)}</td>{/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
{/if}

<style>
  .type-screen {
    max-width: 1180px;
    margin: 0 auto;
    padding: 56px 40px 60px;
  }
  header {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  h1 {
    margin: 0;
    font-size: 44px;
    font-weight: 500;
  }
  .count {
    font-size: 14px;
    color: var(--ink-3);
    margin-top: 10px;
  }
  .tools {
    margin-left: auto;
    display: flex;
    gap: 10px;
    align-items: center;
  }
  .seg {
    display: flex;
    padding: 3px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid var(--line);
  }
  .seg button {
    padding: 4px 12px;
    border-radius: 7px;
    font-size: 12.5px;
    color: var(--ink-3);
  }
  .seg button.on {
    background: color-mix(in srgb, var(--ink) 8%, transparent);
    color: var(--ink);
  }
  .subs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 18px 0 4px;
  }
  .empty {
    margin-top: 24px;
    padding: 30px;
    text-align: center;
    color: var(--ink-3);
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 14px;
    margin-top: 22px;
  }
  .card {
    text-align: left;
    border-radius: var(--radius);
    overflow: hidden;
    border: 1px solid var(--line);
    background: color-mix(in srgb, var(--bg-app) 55%, transparent);
    backdrop-filter: var(--blur);
    transition: all 0.2s ease;
  }
  .card:hover {
    transform: translateY(-3px);
    border-color: var(--line-strong);
    box-shadow: var(--shadow);
  }
  .art {
    height: 120px;
    display: grid;
    place-items: center;
    background-size: cover;
    background-position: center;
    background-color: color-mix(in srgb, var(--c) 14%, transparent);
    color: color-mix(in srgb, var(--c) 75%, white);
  }
  .body {
    padding: 11px 13px 13px;
  }
  .title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 600;
  }
  .sub {
    font-size: 13px;
    color: var(--ink-3);
    font-style: italic;
  }
  .summary {
    margin-top: 6px;
    font-size: 12.5px;
    color: var(--ink-2);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .table-wrap {
    margin-top: 22px;
    overflow: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }
  th {
    text-align: left;
    font-weight: 500;
    color: var(--ink-3);
    padding: 10px 12px;
    border-bottom: 1px solid var(--line-strong);
    cursor: pointer;
    white-space: nowrap;
  }
  td {
    padding: 9px 12px;
    border-bottom: 1px solid var(--line);
    color: var(--ink-2);
  }
  tr:hover td {
    background: color-mix(in srgb, var(--ink) 3%, transparent);
    cursor: pointer;
  }
  td.name {
    color: var(--ink);
    font-weight: 500;
  }
</style>
