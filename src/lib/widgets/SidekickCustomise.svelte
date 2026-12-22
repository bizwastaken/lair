<script lang="ts">
  import { app } from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import groups from '../tools/dmScreen.json';
  import type { Source } from '../tools/rollTables';
  import { asTable, tiles } from '../tools/widgetRolls';
  import { nameProblem, saveTable } from '../tools/saveTable';
  import { builtInId, button, buttons, defaultLayout, layoutKey, moveTile, tableIcons, tableId, type Layout, type Placed } from '../tools/sidekickLayout';

  let { layout, catalog }: { layout: Layout; catalog: Source[] } = $props();
  let picked = $state(''), dragging = $state(''), query = $state('');
  let name = $state(''), body = $state(''), error = $state(''), busy = $state(false), reset = $state(false);
  const placed = $derived(buttons(layout, catalog));
  const current = $derived(placed.find(b => b.id === picked));
  const has = (id: string) => layout.tiles.some(t => t.id === id);
  // Bundled word lists are only parts of other tables, so they show up when searched for, not before.
  const offers = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const built = tiles.map(t => ({ id: builtInId(t.name), name: t.label ?? t.name, from: 'Sidekick', mine: false }));
    const tables = catalog.filter(s => s.folder !== 'Generators').map(s => ({ id: tableId(s), name: s.name, from: s.pageId || s.folder === 'Custom' ? 'Your tables' : s.folder.replaceAll('/', ' › '), mine: !!s.pageId || s.folder === 'Custom' }));
    return [...tables.filter(t => t.mine), ...built, ...tables.filter(t => !t.mine)]
      .filter(t => !has(t.id) && (q ? (t.name + ' ' + t.from).toLowerCase().includes(q) : t.mine || t.from === 'Sidekick')).slice(0, 40);
  });
  const set = (change: Partial<Layout>) => app.setSetting(layoutKey, $state.snapshot({ ...layout, ...change }));
  const add = (id: string) => set({ tiles: [...layout.tiles, { id }] });
  function change(id: string, next: Partial<Placed>) {
    void set({ tiles: layout.tiles.map(t => t.id === id ? { ...t, ...next } : t) });
  }
  function remove(id: string) { picked = ''; void set({ tiles: layout.tiles.filter(t => t.id !== id) }); }
  function step(id: string, by: number) {
    const to = placed[placed.findIndex(b => b.id === id) + by];
    if (to) void set({ tiles: moveTile(layout.tiles, id, to.id) });
  }
  function drop(onto: string) {
    if (dragging && dragging !== onto) void set({ tiles: moveTile(layout.tiles, dragging, onto) });
    dragging = '';
  }
  async function create(e: SubmitEvent) {
    e.preventDefault();
    if (busy) return;
    const title = name.trim(), rows = asTable(body);
    error = nameProblem(title, catalog) || (rows ? '' : 'Write at least one result.');
    if (error) return;
    busy = true;
    const saved = await saveTable('Custom/' + title, rows);
    if ('error' in saved) error = saved.error;
    else { await add(tableId(saved.source)); picked = tableId(saved.source); name = ''; body = ''; }
    busy = false;
  }
</script>

<h4>Your buttons</h4>
<p class="hint">Drag to reorder. Click one to rename it, change its icon or take it off.</p>
<div class="grid" style:--columns={layout.columns}>
  {#each placed as b (b.id)}
    <button draggable="true" aria-pressed={b.id === picked} class:over={dragging && dragging !== b.id} class:lifted={dragging === b.id}
      ondragstart={e => { dragging = b.id; e.dataTransfer?.setData('text/plain', b.label); }} ondragend={() => dragging = ''}
      ondragover={e => e.preventDefault()} ondrop={e => { e.preventDefault(); drop(b.id); }}
      onclick={() => picked = picked === b.id ? '' : b.id}><Icon name={b.icon} size={18}/><span>{b.label}</span></button>
  {/each}
</div>
{#if current}
  <div class="edit">
    <div class="row">
      <input class="input" aria-label="Button name" maxlength="40" value={current.label} onchange={e => change(current!.id, { label: e.currentTarget.value.trim() || undefined })}/>
      <button class="btn icon" title="Move earlier" disabled={placed[0] === current} onclick={() => step(current!.id, -1)}><Icon name="arrow-left" size={15}/></button>
      <button class="btn icon" title="Move later" disabled={placed.at(-1) === current} onclick={() => step(current!.id, 1)}><Icon name="chevron-right" size={15}/></button>
      <button class="btn" onclick={() => remove(current!.id)}>Take off</button>
    </div>
    <div class="icons" role="group" aria-label="Icon">
      {#each new Set([button({ id: current.id }, catalog)!.icon, ...tableIcons]) as icon}
        <button title={icon.replaceAll('-', ' ')} aria-pressed={icon === current.icon} onclick={() => change(current!.id, { icon })}><Icon name={icon} size={17}/></button>
      {/each}
    </div>
  </div>
{/if}

<h4>Make a roll table</h4>
<form onsubmit={create}>
  <input class="input" aria-label="Name of the new table" placeholder="Name, such as Harbour gossip" bind:value={name}/>
  <textarea class="input" aria-label="Results" rows="4" placeholder="One result on each line" bind:value={body}></textarea>
  {#if error}<p role="alert">{error}</p>{/if}
  <button class="btn primary" disabled={busy}>Add to Sidekick</button>
</form>

<h4>Add another button</h4>
<input class="input" type="search" aria-label="Find a roll table to add" placeholder="Search every roll table" bind:value={query}/>
<div class="offers">
  {#each offers as o (o.id)}<button onclick={() => add(o.id)}><Icon name="plus" size={14}/><b>{o.name}</b><small>{o.from}</small></button>
  {:else}<p class="hint">{query.trim() ? 'No table by that name.' : 'Everything is on. Search to add any other table.'}</p>{/each}
</div>

<h4>Panel</h4>
<label>Buttons in a row
  <select class="input" value={layout.columns} onchange={e => set({ columns: Number(e.currentTarget.value) as Layout['columns'] })}><option value={3}>3</option><option value={4}>4</option><option value={5}>5</option></select></label>
<label>Opens on
  <select class="input" value={layout.open} onchange={e => set({ open: e.currentTarget.value as Layout['open'] })}><option value="last">Where I left it</option><option value="roll">Roll</option><option value="screen">DM Screen</option></select></label>
<label>Width
  <select class="input" value={layout.wide ? 'wide' : 'normal'} onchange={e => set({ wide: e.currentTarget.value === 'wide' })}><option value="normal">Normal</option><option value="wide">Wide</option></select></label>
<details>
  <summary>Choose what is on the DM Screen</summary>
  {#each groups as g}
    <small>{g.name}</small>
    <div class="checks">{#each g.items as it}
      <label><input type="checkbox" checked={!layout.screenOff.includes(it.title)}
        onchange={e => set({ screenOff: e.currentTarget.checked ? layout.screenOff.filter(t => t !== it.title) : [...layout.screenOff, it.title] })}/>{it.short}</label>
    {/each}</div>
  {/each}
</details>
{#if reset}
  <div class="row"><span>Put every button back? Your tables are kept.</span><button class="btn" onclick={() => reset = false}>Cancel</button>
    <button class="btn primary" onclick={() => { reset = false; picked = ''; void set(defaultLayout()); }}>Reset</button></div>
{:else}<button class="link" onclick={() => reset = true}>Reset Sidekick to its defaults</button>{/if}

<style>
  h4 { margin:18px 0 6px; font:600 14px/1.4 var(--font-ui); color:var(--h1); }
  h4:first-child { margin-top:0; }
  .hint { margin:0 0 8px; font-size:13px; color:var(--ink-2); }
  .grid { display:grid; grid-template-columns:repeat(var(--columns),minmax(0,1fr)); gap:6px; }
  .grid button { display:grid; justify-items:center; align-content:center; gap:5px; min-height:58px; padding:8px 3px; font-size:12px; line-height:1.2; cursor:grab; color:var(--ink); background:var(--bg-input); border:1px dashed var(--line-strong); border-radius:var(--radius-sm); }
  .grid button :global(svg) { color:var(--accent); pointer-events:none; }
  .grid span { max-width:100%; overflow-wrap:anywhere; text-align:center; pointer-events:none; }
  .grid button:hover,.grid [aria-pressed=true],.over:hover { border-color:var(--accent); }
  .grid [aria-pressed=true] { background:var(--accent-soft); border-style:solid; }
  .lifted { opacity:.45; }
  .edit { display:grid; grid-template-columns:minmax(0,1fr); gap:8px; margin-top:8px; padding:10px; border:1px solid var(--line-strong); border-radius:var(--radius-sm); }
  .row { display:flex; align-items:center; gap:6px; }
  .row > :first-child { flex:1; min-width:0; }
  .icons { display:flex; flex-wrap:wrap; gap:3px; }
  .icons button { display:grid; place-items:center; width:32px; height:32px; color:var(--ink-2); border:1px solid transparent; border-radius:var(--radius-sm); }
  .icons button:hover,.icons [aria-pressed=true] { color:var(--accent); border-color:var(--accent); }
  form { display:grid; gap:7px; }
  .input { width:100%; }
  .row .input { width:0; }
  .row .btn { flex:none; }
  textarea { padding:8px 10px; line-height:1.5; resize:vertical; }
  form .btn { justify-self:start; }
  .offers { max-height:210px; overflow:auto; margin-top:6px; }
  .offers button { display:flex; align-items:center; gap:8px; width:100%; min-height:34px; text-align:left; color:var(--ink); border-bottom:1px solid var(--line); }
  .offers button:hover { color:var(--accent); }
  .offers b { flex:1; font-weight:500; }
  small { font-size:12px; color:var(--ink-2); }
  label { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:40px; }
  label .input { width:170px; }
  summary { cursor:pointer; padding:10px 0; }
  .checks { display:grid; grid-template-columns:1fr 1fr 1fr; margin-bottom:8px; }
  .checks label { justify-content:flex-start; gap:6px; min-height:28px; font-size:13px; }
  .link { min-height:36px; font-size:13px; color:var(--accent); }
  .link:hover { text-decoration:underline; }
  p[role=alert] { margin:0; color:var(--danger); }
</style>
