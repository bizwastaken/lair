<script lang="ts">
  import { app } from '../store.svelte';
  import { cues } from '../callouts';
  import { extractLinks } from '../links';
  import { pageMenu, showMenu } from '../contextmenu.svelte';
  import type { Page, PageSummary, Relation } from '../types';
  import Sidekick from '../tools/Sidekick.svelte';
  import Icon from './Icon.svelte';

  let { page, backlinks, relations, renderBlock }: {
    page: Page;
    backlinks: PageSummary[];
    relations: Relation[];
    renderBlock: (md: string) => string;
  } = $props();

  const blocks = $derived(cues(page.body));
  let query = $state('');
  let showRolls = $state(false);
  const groups = $derived.by(() => {
    const refs = new Map<string, PageSummary>();
    const add = (p?: PageSummary) => { if (p && p.id !== page.id) refs.set(p.id, p); };
    for (const title of extractLinks(page.body, page.props)) add(app.pageByTitle.get(title));
    for (const p of backlinks) add(app.pageById.get(p.id));
    for (const r of relations) add(app.pageById.get(r.a === page.id ? r.b : r.a));
    for (const p of app.pages) if (p.parent_id === page.id || page.parent_id === p.id) add(p);
    const grouped = new Map<string, PageSummary[]>();
    for (const p of [...refs.values()].sort((a, b) => a.title.localeCompare(b.title))) {
      const label = p.subtype || app.typeById.get(p.type_id)?.plural || 'Pages';
      if (!(label + ' ' + p.title + ' ' + p.summary).toLowerCase().includes(query.trim().toLowerCase())) continue;
      const items = grouped.get(label) ?? [];
      items.push(p);
      grouped.set(label, items);
    }
    return [...grouped].sort(([a], [b]) => a.localeCompare(b));
  });

  function follow(e: MouseEvent) {
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.wikilink');
    if (!link) return;
    e.preventDefault();
    const hit = app.pageByTitle.get((link.dataset.title ?? '').toLowerCase());
    if (hit) app.openPage(hit.id, e);
    else app.notify('This page has not been created yet.');
  }
</script>

<section class="reference">
  <div class="bar">
    <span class="label">GM reference</span>
    <button class="btn small" aria-expanded={showRolls} onclick={() => (showRolls = !showRolls)}>
      <Icon name="dices" size={14} /> DM Sidekick
    </button>
  </div>
  {#if showRolls}<div class="rolls"><Sidekick compact /></div>{/if}
  {#if blocks.length}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="prose" onclick={follow}>{@html renderBlock(blocks.join('\n\n'))}</div>
  {:else}
    <p class="muted">Use / on a new line in Page to collect read-aloud text, clues, checks and secrets here.</p>
  {/if}
  <div class="bar">
    <h2>Connected pages</h2>
    <input class="input" type="search" aria-label="Filter connected pages" placeholder="Filter by name or kind" bind:value={query} />
  </div>
  {#each groups as [label, items] (label)}
    <section>
      <h3>{label} <small>{items.length}</small></h3>
      {#each items as p (p.id)}
        {@const type = app.typeById.get(p.type_id)}
        <div class="row">
          <button class="entry" onclick={(e) => app.openPage(p.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(p.id))}>
            <span style:color={type?.color}><Icon name={p.subtype === 'Flora' ? 'leaf' : type?.icon ?? 'file-text'} size={15} /></span>
            <span><strong>{p.title}</strong>{#if p.summary}<span class="summary">{p.summary}</span>{/if}</span>
          </button>
          <button class="btn small icon ghost" title="Open beside this page" onclick={() => app.openSplit(p.id)}><Icon name="columns-2" size={14} /></button>
        </div>
      {/each}
    </section>
  {:else}
    <p class="muted">{query ? 'No matching pages.' : 'Link a page in the text or properties. Pages that link back here appear automatically.'}</p>
  {/each}
</section>

<style>
  .reference { padding: 12px 0 36px; font-size: 14px; }
  .bar, .row, .entry { display: flex; gap: 10px; align-items: center; }
  .bar { justify-content: space-between; flex-wrap: wrap; margin: 10px 0; }
  .rolls { margin: 16px 0; padding: 14px; background: var(--bg-embed); border-radius: var(--radius); }
  h2, h3 { font-family: var(--font-display); margin: 0; }
  h2 { font-size: 24px; }
  h3 { font-size: 19px; color: var(--gold); margin: 16px 0 4px; }
  small { font: 12px var(--font-ui); color: var(--ink-3); }
  .input { width: min(200px, 100%); font-size: 13px; }
  .row { border-top: 1px solid var(--line); }
  .entry { flex: 1; text-align: left; padding: 9px 0; overflow-wrap: anywhere; }
  .entry:hover { color: var(--link); }
  .summary { display: block; color: var(--ink-2); margin-top: 3px; font-size: 13px; }
</style>
