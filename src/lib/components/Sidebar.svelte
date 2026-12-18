<script lang="ts">
  import { app } from '../store.svelte';
  import Icon from './Icon.svelte';
  import type { PageSummary } from '../types';
  import { pageMenu, showMenu } from '../contextmenu.svelte';

  let filter = $state('');
  let collapsed = $state<Record<string, boolean>>({});

  const groups = $derived(
    app.types.map((t) => ({
      type: t,
      pages: app.pages.filter(
        (p) => p.type_id === t.id && (!filter || p.title.toLowerCase().includes(filter.toLowerCase())),
      ),
    })),
  );

  /** Children of a page within the same type (for example settlements under a region). */
  function kids(typeId: string, parentId: string | null) {
    return app.pages.filter((p) => {
      if (p.type_id !== typeId) return false;
      const parent = p.parent_id ? app.pageById.get(p.parent_id) : undefined;
      const effective = parent && parent.type_id === typeId ? p.parent_id : null;
      return effective === parentId;
    });
  }

  const activeId = $derived(app.view.name === 'page' ? app.view.id : null);
  const activeType = $derived(app.view.name === 'type' ? app.view.id : null);
</script>

{#snippet leaf(p: PageSummary, depth: number)}
  <button class="item leaf" class:active={activeId === p.id} style:padding-left={`${8 + depth * 14}px`} onclick={(e) => app.openPage(p.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(p.id))} title="Ctrl click to open beside, or drag onto a board" draggable="true" ondragstart={(e) => e.dataTransfer?.setData('text/lair-page', p.title)}>
    <span class="t">{p.title}</span>
    {#if p.subtype}<span class="sub">{p.subtype}</span>{/if}
  </button>
{/snippet}

{#snippet branch(p: PageSummary, depth: number)}
  {@render leaf(p, depth)}
  {#if depth < 6}
    {#each kids(p.type_id, p.id) as c (c.id)}{@render branch(c, depth + 1)}{/each}
  {/if}
{/snippet}

<aside class="sidebar">
  <button class="world" onclick={() => app.go({ name: 'home' })}>
    <span class="sigil display">{(app.settings.name ?? 'L').charAt(0)}</span>
    <span class="world-name display">{app.settings.name ?? 'Lair'}</span>
  </button>

  <div class="filter">
    <Icon name="search" size={14} />
    <input placeholder="Filter pages" bind:value={filter} />
    <button class="kbd-hint" onclick={() => (app.paletteOpen = true)} title="Search everything"><kbd>Ctrl K</kbd></button>
  </div>

  {#if app.pinned.length}
    <div class="section-label label">Pinned</div>
    {#each app.pinned as p (p.id)}
      <button class="item" class:active={activeId === p.id} onclick={(e) => app.openPage(p.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(p.id))} title="Ctrl click to open beside, or drag onto a board" draggable="true" ondragstart={(e) => e.dataTransfer?.setData('text/lair-page', p.title)}>
        <Icon name="pin" size={13} />
        <span class="t">{p.title}</span>
      </button>
    {/each}
  {/if}

  <div class="section-label label">World</div>
  <nav class="tree">
    {#each groups as g (g.type.id)}
      {@const open = filter ? true : !collapsed[g.type.id]}
      <div class="group">
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="group-head"
          class:active={activeType === g.type.id}
          oncontextmenu={(e) =>
            showMenu(e, [
              { label: `New ${g.type.name.toLowerCase()}`, icon: 'plus', run: () => void app.newPage(g.type.id) },
              { label: `Open all ${g.type.plural.toLowerCase()}`, icon: g.type.icon, run: () => app.go({ name: 'type', id: g.type.id }) },
              { label: open ? 'Collapse' : 'Expand', icon: open ? 'chevron-right' : 'chevron-down', run: () => void (collapsed[g.type.id] = !collapsed[g.type.id]) },
            ])}
        >
          <button class="caret" onclick={() => (collapsed[g.type.id] = !collapsed[g.type.id])} aria-label="Toggle">
            <Icon name={open ? 'chevron-down' : 'chevron-right'} size={13} />
          </button>
          <button class="group-title" onclick={() => app.go({ name: 'type', id: g.type.id })}>
            <span class="type-icon" style:color={g.type.color}><Icon name={g.type.icon} size={14} /></span>
            <span class="t">{g.type.plural}</span>
            <span class="count">{g.pages.length || ''}</span>
          </button>
          <button class="add" title={`New ${g.type.name}`} onclick={() => app.newPage(g.type.id)}>
            <Icon name="plus" size={13} />
          </button>
        </div>
        {#if open}
          <div class="children">
            {#if filter}
              {#each g.pages as p (p.id)}{@render leaf(p, 0)}{/each}
            {:else}
              {#each kids(g.type.id, null) as p (p.id)}{@render branch(p, 0)}{/each}
            {/if}
          </div>
        {/if}
      </div>
    {/each}
  </nav>
</aside>

<style>
  .sidebar {
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 14px 10px 10px;
    gap: 2px;
    overflow: hidden;
  }
  .world {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 6px 12px;
    text-align: left;
  }
  .sigil {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    /* a wax seal */
    border-radius: 50% 46% 52% 48%;
    font-size: 17px;
    font-weight: 700;
    background: radial-gradient(circle at 35% 30%, #c4703a, #8a3d1c 70%);
    box-shadow: inset 0 0 0 3px rgba(60, 20, 5, 0.35), inset 0 0 0 4px rgba(255, 190, 140, 0.18), 0 3px 8px -2px rgba(0, 0, 0, 0.6);
    color: #fbe6c8;
    flex: none;
  }
  .world-name {
    font-size: 21px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .filter {
    display: flex;
    align-items: center;
    gap: 7px;
    height: 32px;
    padding: 0 6px 0 10px;
    margin-bottom: 8px;
    border-radius: 9px;
    background: var(--bg-input);
    border: 1px solid var(--line);
    color: var(--ink-3);
  }
  .filter input {
    flex: 1;
    min-width: 0;
    background: none;
    border: 0;
    outline: none;
    font-size: 13px;
    color: var(--ink);
  }
  .section-label {
    padding: 10px 8px 4px;
    font-size: 10.5px;
  }
  .tree {
    flex: 1;
    overflow-y: auto;
    margin: 0 -4px;
    padding: 0 4px 20px;
  }
  .group-head {
    display: flex;
    align-items: center;
    border-radius: 8px;
    color: var(--ink-2);
  }
  .group-head:hover,
  .group-head.active {
    background: color-mix(in srgb, var(--ink) 4.5%, transparent);
    color: var(--ink);
  }
  .caret {
    display: grid;
    place-items: center;
    width: 20px;
    height: 30px;
    color: var(--ink-4);
  }
  .group-title {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 30px;
    min-width: 0;
    text-align: left;
    font-size: 13px;
    font-weight: 500;
  }
  .type-icon {
    display: grid;
    opacity: 0.9;
  }
  .count {
    margin-left: auto;
    font-size: 11px;
    color: var(--ink-4);
  }
  .add {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    margin-right: 3px;
    border-radius: 6px;
    color: var(--ink-4);
    opacity: 0;
    transition: opacity 0.15s;
  }
  .group-head:hover .add {
    opacity: 1;
  }
  .add:hover {
    color: var(--ink);
    background: color-mix(in srgb, var(--ink) 7%, transparent);
  }
  .children {
    margin: 1px 0 4px 19px;
    padding-left: 8px;
    border-left: 1px solid var(--line);
  }
  .item {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: 28px;
    padding: 0 8px;
    border-radius: 7px;
    color: var(--ink-2);
    font-size: 13px;
    text-align: left;
  }
  .item:hover {
    background: color-mix(in srgb, var(--ink) 4.5%, transparent);
    color: var(--ink);
  }
  .item.active {
    background: color-mix(in srgb, var(--accent) 10%, transparent);
    color: var(--ink);
    box-shadow: inset 2px 0 0 var(--lantern);
  }
  .t {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .sub {
    margin-left: auto;
    font-size: 11px;
    color: var(--ink-4);
    white-space: nowrap;
  }
</style>
