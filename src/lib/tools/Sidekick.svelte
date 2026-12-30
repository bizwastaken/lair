<script lang="ts">
  import { read } from './readTable';
  import { app } from '../store.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import Painting from '../components/Painting.svelte';
  import Frontispiece from '../components/Frontispiece.svelte';
  import Icon from '../components/Icon.svelte';
  import { showTool, toolkit } from '../toolkit.svelte';
  import { catalogFor,tableKey,type Edits } from './tableLibrary';
  import { roll } from './dice';
  import { quickRoll, choices, generate, type Source, type Table, type Draw } from './rollTables';

  const modes = [
    ['Tables', 'list-ordered'], ['NPC','user-round'], ['Encounter','swords'], ['Weather','wind']
  ] as const;
  let { compact = false, embedded = false, floating = false }: { compact?: boolean; embedded?: boolean; floating?: boolean } = $props();

  const tool = $derived(app.sidekick);
  let tables = $state.raw<Table[]>([]);
  let error = $state('');
  let busy = $state(false);
  let revision = $state(0);
  const catalog = $derived(catalogFor(app.pages,app.settings[tableKey] as Edits));
  let showingSaved = $state(false);
  const saved = $derived((app.settings.sidekickSaved as Draw[] | undefined) ?? []);
  const shown = $derived(showingSaved ? saved : tool.history.slice(0,compact ? 3 : 30));
  const same = (a:Draw,b:Draw) => a.text===b.text && a.source===b.source && a.name===b.name;
  function keep(hit:Draw) {
    const next = saved.some(r => same(r,hit)) ? saved.filter(r => !same(r,hit)) : [hit, ...saved];
    void app.setSetting('sidekickSaved',$state.snapshot(next));
  }
  const pins = $derived((app.settings.pinnedTables as string[] | undefined) ?? []);
  const pinned = $derived(catalog.filter(s => pins.includes(s.key)));
  function togglePin(s:Source) {
    app.setSetting('pinnedTables', pins.includes(s.key) ? pins.filter(key => key !== s.key) : [...pins,s.key]);
  }
  const filtered = $derived(catalog.filter((s) => (s.folder + ' ' + s.name).toLowerCase().includes(tool.query.trim().toLowerCase())));
  const selected = $derived(filtered.find((s) => s.key === app.sidekick.source) ?? filtered[0]);
  const label = (s: Source) => [s.pageId ? 'World' : 'Library', s.folder, s.name].filter(Boolean).join(' / ');

  $effect(() => {
    const src = selected;
    void revision;
    let current = true;
    tables = [];
    error = '';
    if (tool.mode === 'Tables' && src) read(src).then((items) => {
      if (!current) return;
      tables = items;
      if (!items.length) error = 'No Markdown table or list in this note.';
    }).catch((e) => { if (current) error = String(e); });
    return () => { current = false; };
  });

  function resetLocks() {
    tool.previous = undefined;
    tool.locked = {};
  }
  function toggleLock(label:string, value:string) {
    if (tool.locked[label]) delete tool.locked[label];
    else tool.locked[label] = value;
  }
  const fixed = $derived(Object.keys(tool.locked).length > 0);
  function shortcut(e: KeyboardEvent) {
    if (e.defaultPrevented || (!floating && document.querySelector('aside[aria-label="Sidekick panel"]')) || (compact && !floating) || document.querySelector('dialog[open]') || app.paletteOpen || app.playerView || app.gallery || e.repeat || !e.altKey || e.ctrlKey || e.metaKey || e.code !== 'KeyR') return;
    if ((e.target as Element)?.closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    if (tool.mode !== 'Tables' && options.length) run();
    else if (tables.length === 1 && !tables[0].error) run(tables[0]);
  }
  const options = $derived(tool.mode === 'Tables' ? [] : choices(tool.mode, catalog));

  async function run(t?: Table) {
    const src = selected;
    if (busy || (tool.mode === 'Tables' && (!src || !t))) return;
    showingSaved = false;
    const session = app.sidekick;
    if (src && t) session.source = src.key;
    busy = true;
    error = '';
    try {
      const hit = tool.mode === 'Tables'
        ? await generate(src!, t!, catalog, read, roll)
        : await quickRoll(tool.mode, fixed && tool.previous ? tool.previous.name : options.includes(tool.option) ? tool.option : '', catalog, read, roll, $state.snapshot(tool.locked));
      if (session === app.sidekick && hit.parts) tool.previous = { name:hit.name, parts:hit.parts };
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
    if (selected) toolkit.tableTarget = selected.key;
    showTool('Roll Tables');
  }
</script>

<svelte:window onkeydown={shortcut} />
<div class="sidekick" class:compact class:parchment={app.paintings && !compact}>
  {#if !compact}
    <header>
      {#if app.paintings}<Painting painting="return" />{:else}<Frontispiece />{/if}
      <div><span class="kicker">Field guide</span><h1 class="display" class:painted-title={app.paintings}>DM Sidekick</h1>
      <span class="muted">{catalog.length} tables · {pinned.length} pinned</span></div>
    </header>
  {/if}
  <nav class="modes" aria-label="Sidekick tool">
    {#each modes as [mode,icon]}
      <button disabled={busy} aria-pressed={tool.mode===mode}
        onclick={() => { if (tool.mode !== mode) { tool.mode=mode; tool.option=''; resetLocks(); } }}>
        <Icon name={icon} size={compact ? 16 : 19} /><span>{mode}</span>
      </button>
    {/each}
  </nav>
  <div class="columns">
    <div class="picker">
      {#if !compact}<div class="kicker">{tool.mode==='Tables' ? 'Roll Tables' : tool.mode==='NPC' ? 'Ancestry' : tool.mode==='Weather' ? 'Season' : 'Encounter type'}</div>{/if}
      {#if tool.mode !== 'Tables'}
        {#if options.length}
          <select class="input" aria-label={tool.mode === 'NPC' ? 'Ancestry' : tool.mode === 'Weather' ? 'Season' : 'Encounter type'} disabled={busy} bind:value={tool.option} onchange={resetLocks}>
            <option value="">Any {tool.mode === 'NPC' ? 'ancestry' : tool.mode === 'Weather' ? 'season' : 'encounter'}</option>
            {#each options as item}<option>{item}</option>{/each}
          </select>
          <button class="btn primary generate" disabled={busy} onclick={() => run()}><Icon name="dices" size={16} /> {tool.previous ? 'Reroll' : 'Generate'} {tool.mode}</button>
          {#if tool.previous && Object.keys(tool.previous.parts).length}
            <span class="keep">Keep on reroll · {tool.previous.name}</span>
            <div class="locks">
            {#each Object.entries(tool.previous.parts) as [label, value]}
              <button class="choice lock" title={value} disabled={busy} aria-pressed={!!tool.locked[label]} onclick={() => toggleLock(label, value)}>
                <b>{label}</b>{#if compact && tool.locked[label]}<span>{value}</span>{/if}<Icon name={tool.locked[label] ? 'check' : 'pin'} size={14}/>
              </button>
            {/each}
            </div>
            {#if fixed}<button class="btn small ghost" onclick={() => tool.locked = {}}>Unlock all</button>{/if}
          {/if}
        {:else}
          <p class="muted">Add {tool.mode === 'NPC' ? 'Names/Ancestry First Names' : 'Details/Encounter/Places Location'} tables under Roll Tables.</p>
        {/if}
      {:else}
      {#if pinned.length}
        <div class="favorites">
          {#each pinned as source}
            <button class="btn small" class:active={selected?.key === source.key} title={label(source)} onclick={() => { tool.query = ''; app.sidekick.source = source.key; }}>{source.name}</button>
          {/each}
        </div>
      {/if}
      <div class="search">
        <input class="input" type="search" aria-label="Find a roll table" placeholder="Find a table or folder" bind:value={tool.query} />
        {#if selected}
          <button class="btn icon" title={pins.includes(selected.key) ? 'Unpin table' : 'Pin table'} aria-pressed={pins.includes(selected.key)} onclick={() => togglePin(selected!)}><Icon name="pin" size={14} /></button>
        {/if}
        <button class="btn icon" title="Reload tables" onclick={() => { revision++; }}><Icon name="rotate-ccw" size={14} /></button>
        {#if compact && !embedded}<button title="Open DM Sidekick" class="btn icon" onclick={expand}><Icon name="maximize" size={14} /></button>{/if}
      </div>
      {#if selected}
        <select class="input" aria-label="Roll table source" value={selected.key} onchange={(e) => (app.sidekick.source = e.currentTarget.value)}>
          {#each filtered as s (s.key)}<option value={s.key}>{label(s)}</option>{/each}
        </select>
        {#if selected.pageId}
          <button class="source" onclick={() => app.openPage(selected!.pageId!)}><Icon name="file-text" size={13} /> Open source page</button>
        {/if}
        {#each tables as table}
          <button class="choice roll" disabled={!!table.error || busy} onclick={() => run(table)}
            oncontextmenu={(e) => showMenu(e, [{ label: 'Roll ' + table.name, icon: 'dices', run: () => run(table) }])}>
            <Icon name="dices" size={16} /> <span>{table.name}</span> <b>{table.die}</b>
          </button>
          {#if table.error}<p role="alert">{table.error}</p>{/if}
        {/each}
      {:else if catalog.length}
        <p class="muted">No matches. Try another folder or name.</p>
      {:else}
        <p>Add a Markdown list or table to a page titled <strong>Roll Table: Name</strong>, or create a table in the Library.</p>
      {/if}
      {/if}
      {#if error}<p role="alert">{error}</p>{/if}
    </div>
    <div class="results">
      {#if !compact || tool.history.length || saved.length}
      <div class="bar">
        <button class="kicker" aria-pressed={!showingSaved} onclick={() => showingSaved=false}>Roll history</button>
        <button class="kicker" aria-pressed={showingSaved} onclick={() => showingSaved=true}>Saved ({saved.length})</button>
        {#if tool.history.length && !showingSaved}<button class="clear" onclick={() => { tool.history = []; resetLocks(); }}>Clear</button>{/if}
      </div>
      {/if}
      <div aria-live="polite" aria-relevant="additions">
        {#each shown as hit, index (hit)}
          {@const kept = saved.some(r => same(r,hit))}
          <div class="hit">
            <div class="bar"><span>{hit.source}{hit.name === hit.source ? '' : ' · ' + hit.name}{#if hit.die} · {hit.die} → {hit.total}{/if}</span>
              <button class="btn small icon ghost bookmark" aria-pressed={kept} title={kept ? 'Remove saved roll' : 'Save roll to this world'} onclick={() => keep(hit)}><Icon name={kept ? 'check':'pin'} size={13}/></button>
              <button class="btn small icon ghost" title="Copy result" onclick={() => copy(hit.text)}><Icon name="copy" size={13} /></button>
            </div>
            {#if !index && hit.parts?.Name && !compact}
              <h2 class="display">{hit.parts.Name}</h2>
              <dl>
                {#each Object.entries(hit.parts).slice(1) as [label,value]}
                  <div><dt>{label}</dt><dd>{value}</dd></div>
                {/each}
              </dl>
            {:else}
              <div class="outcome">{hit.text.replace(/\*\*/g, '')}</div>
            {/if}
          </div>
        {:else}
          {#if showingSaved}
            <p>Pin a roll to keep it in this world.</p>
          {:else if !compact}
            <div class="empty">
              <svg width="110" height="86" viewBox="0 0 110 86" fill="none" stroke="currentColor" aria-hidden="true">
                <circle cx="55" cy="43" r="38" stroke-dasharray="1 4"/><path d="M55 12L83 28V59L55 75L27 59V28Z M55 12V26L27 59L55 54L83 59L55 26L83 28M55 26L27 28M55 54V75M39 45H71"/>
                <path d="M3 43H20M90 43H107M55 1V8M55 78V85"/>
              </svg>
              <h2 class="display">Ready to roll</h2>
              <p>Rolls stay here until you clear them or close this world.</p>
              <kbd>Alt + R</kbd>
            </div>
          {/if}
        {/each}
      </div>
    </div>
  </div>
</div>

<style>
  .sidekick { max-width: 1260px; margin: 0 auto; padding: 0 6% 50px; font-size: 14px; overflow-wrap: anywhere; container-type: inline-size; }
  .parchment { padding:0 0 48px; max-width:none; }
  .parchment header { padding:25px 34px; min-height:158px; border:0; isolation:isolate; }
  .parchment header .kicker { color:var(--brass); }
  .parchment header .muted { color:var(--on-art); }
  .parchment header h1 { margin:8px 0; }
  .parchment header, .parchment .modes, .parchment .columns { position:relative; width:90%; max-width:1240px; margin:0 auto 24px; }
  .parchment header { margin-top:24px; margin-bottom:18px; }
  .parchment .modes button { box-shadow:var(--paper-shadow); background:var(--bg-raised); font-weight:600; border:1px solid var(--line-strong); min-height:64px; }
  .parchment .modes button:hover { border-color:var(--accent); }
  .parchment .modes button[aria-pressed=true] { color:var(--accent-ink); background:var(--accent); }
  .parchment .columns { gap:22px; align-items:start; }
  .parchment .picker, .parchment .results { background:var(--bg-raised); padding:22px; border:1px solid var(--line-strong); box-shadow:var(--paper-shadow); }
  .parchment .hit:first-child { background:var(--bg-input)!important; }
  .parchment .hit h2 { font-size:29px; }
  .parchment .empty { background:var(--bg-input); }
  .compact { padding: 0; font-size: 13px; }
  header, .bar, .search, .source, .choice { display: flex; align-items: center; gap: 8px; }
  header, .bar { justify-content: space-between; }
  h1 { margin: 4px 0 0; font-size: 38px; }
  header { position:relative; padding:50px 0 23px; border-bottom:1px solid var(--line-strong); }
  header h1 { font:550 44px/1.15 var(--font-display); letter-spacing:-.03em; margin-top:8px; }
  header .muted { font-size:13px; color:var(--ink-2); }
  .kicker { font:600 10px/1.55 var(--font-ui); text-transform:uppercase; letter-spacing:.16em; color:var(--ink-2); }
  header .kicker { color:var(--accent); }
  .modes { display:grid; grid-template-columns:repeat(4,1fr); margin:22px 0 28px; gap:10px; }
  .modes button { border:1px solid var(--line); border-radius:var(--radius-sm); padding:14px 0; display:flex; justify-content:center; gap:9px; align-items:center; color:var(--ink-2); background:var(--bg-raised); font-weight:500; }
  .modes button:hover,.lock:hover { color:var(--accent-lite); }
  .modes button[aria-pressed=true] { border-color:color-mix(in srgb,var(--accent) 64%,transparent); color:var(--accent-lite); background:var(--accent-soft); }
  .compact .modes { margin:0 0 14px; gap:4px; }
  .compact .modes button { flex-direction:column; font-size:11px; padding:9px 0; gap:5px; }
  .compact .input { font-size:13px; }
  .compact .choice { padding:9px; }
  .sidekick .generate { height:39px; }
  .keep { color:var(--ink-2); margin:14px 0 3px; font-size:13px; }
  .locks { display:grid; gap:7px; grid-template-columns:repeat(auto-fit,minmax(98px,1fr)); }
  .compact .lock[aria-pressed=true] { grid-column:1/-1; }
  .compact .choice.lock { padding:6px 9px; }
  .compact .keep { margin:4px 0 0; }
  .sidekick .lock { justify-content:space-between; }
  .sidekick .lock[aria-pressed=true] { background:var(--accent-soft); }
  .lock b { min-width:52px; font-size:12px; font-weight:500; }
  .lock :global(svg) { color:var(--ink-3); }
  .lock[aria-pressed=true] :global(svg) { color:var(--accent); }
  .sidekick .roll { background:var(--accent); color:var(--accent-ink); font-weight:600; }
  .roll:hover { background:var(--accent-lite); }
  .sidekick .roll b { color:inherit; }
  .empty { display:grid; justify-items:center; text-align:center; padding:37px 16px; border:1px solid var(--line); background:var(--bg-raised); margin-top:12px; border-radius:var(--radius); }
  .empty svg { color:var(--accent); }
  h2 { margin:16px 0 6px; font-size:28px; font-weight:500; }
  .empty p { margin:0 0 16px; max-width:32ch; color:var(--ink-2); }
  .sidekick:not(.compact) .hit:first-child { border:1px solid color-mix(in srgb,var(--accent) 35%,var(--line)); padding:20px 24px; background:var(--bg-raised); margin:10px 0 12px; border-radius:var(--radius); }
  .hit h2 { font-size:34px; margin:10px 0 14px; }
  dl { margin:0; }
  dl div { display:flex; padding:10px 0; border-top:1px solid var(--line); align-items:baseline; }
  dt { color:var(--accent); font-size:12px; min-width:78px; }
  dd { margin:0; font-size:16px; }
  .hit { user-select:text; }
  .hit:first-child .bar { color:var(--accent-lite); }
  .compact .hit:first-child .outcome { font-size:18px; }
  @container (max-width:500px) { .modes button { flex-direction:column; font-size:12px; } }
  @container (max-width:298px) { .modes { grid-template-columns:1fr 1fr; } }

  .columns { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 36px; }
  .compact .columns { grid-template-columns: 100%; gap: 14px; }
  @container (max-width: 650px) { .columns { grid-template-columns: 100%; gap: 18px; } }
  .favorites { display:flex; gap:4px; flex-wrap:wrap; max-height:105px; overflow:auto; }
  .favorites .active, .search [aria-pressed=true] { color:var(--accent-lite); }
  .picker { display: grid; grid-template-columns: 100%; align-content: start; gap: 9px; }
  .search input { min-width: 0; flex: 1; }
  .source { color: var(--ink-2); font-size: 12px; justify-self: start; }
  .source:hover, .choice b { color: var(--accent-lite); }
  .choice { width: 100%; text-align: left; padding: 11px; border-radius: var(--radius-sm); background: var(--bg-raised); border: 1px solid var(--line); }
  .choice[aria-pressed=true] { border-color:var(--accent); }
  .choice:hover { border-color: var(--accent); }
  .choice span { flex: 1; }
  .choice b { font-variant-numeric: tabular-nums; }
  .hit { padding: 10px 0; border-bottom: 1px solid var(--line); }
  .hit:first-child { background: var(--bg-embed); border-left: 3px solid var(--accent); padding: 12px 16px; margin-top: 8px; }
  .results > .bar { justify-content:flex-start; gap:16px; }
  .clear, .bookmark { margin-left:auto; }
  .bar [aria-pressed=true], .clear:hover, .kicker:hover { color:var(--accent-lite); }
  .bar { color: var(--ink-2); font-size: 12px; }
  .outcome { white-space:pre-line; user-select: text; line-height: 1.45; }
  .hit:first-child .outcome { font: 600 23px/1.3 var(--font-display); margin-top: 5px; }
  p[role=alert] { color: var(--danger); }
</style>
