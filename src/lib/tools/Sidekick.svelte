<script lang="ts">
  import { api } from '../api';
  import { app } from '../store.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import Icon from '../components/Icon.svelte';
  import { library } from './library.svelte';
  import { roll } from './dice';
  import { generate, parseTables, sources, type Source, type Table } from './rollTables';

  let { compact = false }: { compact?: boolean } = $props();
  library.load();
  let query = $state('');
  let tables = $state.raw<Table[]>([]);
  let error = $state('');
  let busy = $state(false);
  let revision = $state(0);
  const catalog = $derived(sources(app.pages, library.files));
  const filtered = $derived(catalog.filter((s) => (s.folder + ' ' + s.name).toLowerCase().includes(query.trim().toLowerCase())));
  const selected = $derived(filtered.find((s) => s.key === app.sidekick.source) ?? filtered[0]);
  const label = (s: Source) => [s.pageId ? 'World' : 'Library', s.folder, s.name].filter(Boolean).join(' / ');

  async function read(s: Source) {
    if (s.pageId) {
      const page = await api.getPage(s.pageId);
      if (!page) throw new Error('Cannot find ' + s.name + ' in this world.');
      return parseTables(page.body);
    }
    const response = await fetch(s.url!);
    if (!response.ok) throw new Error('Cannot read ' + s.name + ' in the shared library.');
    return parseTables(await response.text());
  }

  $effect(() => {
    const src = selected;
    void revision;
    let current = true;
    tables = [];
    error = '';
    if (src) read(src).then((items) => {
      if (!current) return;
      tables = items;
      if (!items.length) error = 'No Markdown table or list in this note.';
    }).catch((e) => { if (current) error = String(e); });
    return () => { current = false; };
  });

  async function run(t: Table) {
    const src = selected;
    if (!src || busy) return;
    const session = app.sidekick;
    session.source = src.key;
    busy = true;
    error = '';
    try {
      const hit = await generate(src, t, catalog, read, roll);
      if (session === app.sidekick) session.history = [hit, ...session.history].slice(0, 30);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    } finally { busy = false; }
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); app.notify('Copied roll.'); }
    catch { app.notify('Select the result to copy it manually.', 'error'); }
  }
  function expand() {
    if (selected) app.sidekick.source = selected.key;
    app.go({ name: 'sidekick' });
  }
</script>

<div class="sidekick" class:compact>
  {#if !compact}
    <header><div><span class="label">Roll tables</span><h1 class="display">DM Sidekick</h1></div>
      <button class="btn" onclick={() => app.go({ name: 'home' })}><Icon name="house" size={14} /> Home</button>
    </header>
  {/if}
  <div class="columns">
    <div class="picker">
      <div class="search">
        <input class="input" type="search" aria-label="Find a roll table" placeholder="Find a table or folder" bind:value={query} />
        <button class="btn icon" title="Reload tables" onclick={() => { revision++; library.load(true); }}><Icon name="rotate-ccw" size={14} /></button>
        {#if compact}<button title="Open DM Sidekick" class="btn icon" onclick={expand}><Icon name="maximize" size={14} /></button>{/if}
      </div>
      {#if selected}
        <select class="input" aria-label="Roll table source" value={selected.key} onchange={(e) => (app.sidekick.source = e.currentTarget.value)}>
          {#each filtered as s (s.key)}<option value={s.key}>{label(s)}</option>{/each}
        </select>
        {#if selected.pageId}
          <button class="source" onclick={() => app.openPage(selected!.pageId!)}><Icon name="file-text" size={13} /> Open source page</button>
        {/if}
        {#each tables as table}
          <button class="choice" disabled={!!table.error || busy} onclick={() => run(table)}
            oncontextmenu={(e) => showMenu(e, [{ label: 'Roll ' + table.name, icon: 'dices', run: () => run(table) }])}>
            <Icon name="dices" size={16} /> <span>{table.name}</span> <b>{table.die}</b>
          </button>
          {#if table.error}<p role="alert">{table.error}</p>{/if}
        {/each}
      {:else if catalog.length}
        <p class="muted">No matches. Try another folder or name.</p>
      {:else if library.status === 'ready'}
        <p>Add a Markdown list or table to a page titled <strong>Roll Table: Name</strong>, or use a Roll Tables folder in your imported notes or shared library.</p>
      {/if}
      {#if error}<p role="alert">{error}</p>{/if}
    </div>
    <div class="results">
      <div class="bar"><span class="label">Recent rolls</span>
        {#if app.sidekick.history.length}<button class="btn small ghost" onclick={() => (app.sidekick.history = [])}>Clear</button>{/if}
      </div>
      <div aria-live="polite" aria-relevant="additions">
        {#each app.sidekick.history as hit (hit)}
          <div class="hit">
            <div class="bar"><span>{hit.source}{hit.name === hit.source ? '' : ' · ' + hit.name} · {hit.die} → {hit.total}</span>
              <button class="btn small icon ghost" title="Copy result" onclick={() => copy(hit.text)}><Icon name="copy" size={13} /></button>
            </div>
            <div class="outcome">{hit.text.replace(/\*\*/g, '')}</div>
          </div>
        {:else}
          <p class="muted">Choose a die to roll. Results stay here until you close this world or clear them.</p>
        {/each}
      </div>
    </div>
  </div>
</div>

<style>
  .sidekick { max-width: 1080px; margin: 0 auto; padding: 54px 6%; font-size: 14px; overflow-wrap: anywhere; container-type: inline-size; }
  .compact { padding: 0; font-size: 13px; }
  header, .bar, .search, .source, .choice { display: flex; align-items: center; gap: 8px; }
  header, .bar { justify-content: space-between; }
  h1 { margin: 4px 0 0; font-size: 38px; }
  header { border-bottom: 1px solid var(--line); margin-bottom: 24px; padding-bottom: 14px; }
  .columns { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 36px; }
  .compact .columns { grid-template-columns: 100%; gap: 14px; }
  @container (max-width: 650px) { .columns { grid-template-columns: 100%; gap: 18px; } }
  .picker { display: grid; grid-template-columns: 100%; align-content: start; gap: 9px; }
  .search input { min-width: 0; flex: 1; }
  .source { color: var(--ink-2); font-size: 12px; justify-self: start; }
  .source:hover, .choice b { color: var(--accent-lite); }
  .choice { width: 100%; text-align: left; padding: 11px; border-radius: var(--radius-sm); background: var(--bg-raised); border: 1px solid var(--line); }
  .choice:hover { border-color: var(--accent); }
  .choice span { flex: 1; }
  .choice b { font-variant-numeric: tabular-nums; }
  .hit { padding: 10px 0; border-bottom: 1px solid var(--line); }
  .hit:first-child { background: var(--bg-embed); border-left: 3px solid var(--accent); padding: 12px 16px; margin-top: 8px; }
  .bar { color: var(--ink-3); font-size: 12px; }
  .outcome { user-select: text; line-height: 1.45; }
  .hit:first-child .outcome { font: 600 23px/1.3 var(--font-display); margin-top: 5px; }
  p[role=alert] { color: var(--danger); }
</style>
