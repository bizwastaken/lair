<script lang="ts">
  // Home: a canvas-style dashboard. Widgets snap to a 12-column grid and can
  // be dragged, resized, added and removed in Arrange mode. Saved per world.
  import { app } from '../store.svelte';
  import { pickImage } from '../image';
  import { CATALOG, COLS, GAP, LAYOUT_KEY, ROW, compact, defaultLayout, wid, type Widget, type WidgetKind } from '../dashboard';
  import Icon from './Icon.svelte';
  import PartyWidget from '../widgets/PartyWidget.svelte';
  import TimerWidget from '../widgets/TimerWidget.svelte';
  import TravelWidget from '../widgets/TravelWidget.svelte';
  import RollWidget from '../widgets/RollWidget.svelte';
  import CalendarWidget from '../widgets/CalendarWidget.svelte';

  let layout = $state<Widget[]>(compact((app.settings[LAYOUT_KEY] as Widget[] | undefined) ?? defaultLayout()));
  let arranging = $state(false);
  let adding = $state(false);
  let width = $state(1000);
  let drag = $state<null | { id: string; mode: 'move' | 'resize'; sx: number; sy: number; orig: Widget }>(null);

  const colW = $derived((width - GAP * (COLS - 1)) / COLS);
  const px = (w: Widget) => ({
    left: w.x * (colW + GAP),
    top: w.y * (ROW + GAP),
    width: w.w * colW + (w.w - 1) * GAP,
    height: w.h * ROW + (w.h - 1) * GAP,
  });
  const height = $derived(Math.max(...layout.map((w) => w.y + w.h), 1) * (ROW + GAP) + (arranging ? ROW * 3 : 0));

  function save() {
    app.setSetting(LAYOUT_KEY, $state.snapshot(layout));
  }

  function down(e: PointerEvent, w: Widget, mode: 'move' | 'resize') {
    if (!arranging) return;
    e.preventDefault();
    e.stopPropagation();
    drag = { id: w.id, mode, sx: e.clientX, sy: e.clientY, orig: { ...w } };
  }

  function move(e: PointerEvent) {
    if (!drag) return;
    const d = drag;
    const dx = Math.round((e.clientX - d.sx) / (colW + GAP));
    const dy = Math.round((e.clientY - d.sy) / (ROW + GAP));
    const spec = CATALOG[d.orig.kind];
    const next = layout.map((w) => {
      if (w.id !== d.id) return w;
      if (d.mode === 'move') return { ...w, x: Math.max(0, Math.min(COLS - w.w, d.orig.x + dx)), y: Math.max(0, d.orig.y + dy) };
      return { ...w, w: Math.max(spec.minW, Math.min(COLS - w.x, d.orig.w + dx)), h: Math.max(spec.minH, d.orig.h + dy) };
    });
    layout = compact(next, d.id);
  }

  function up() {
    if (!drag) return;
    drag = null;
    layout = compact(layout);
    save();
  }

  function remove(id: string) {
    layout = compact(layout.filter((w) => w.id !== id));
    save();
  }

  function add(kind: WidgetKind) {
    const spec = CATALOG[kind];
    const bottom = Math.max(0, ...layout.map((w) => w.y + w.h));
    layout = compact([...layout, { id: wid(kind), kind, x: 0, y: bottom, w: spec.w, h: spec.h }]);
    adding = false;
    save();
  }

  function reset() {
    layout = compact(defaultLayout());
    save();
  }

  async function setBanner() {
    const url = await pickImage(2400);
    if (url) app.setSetting('banner', url);
  }

  const path = $derived([
    { label: 'Create your first 3 places or factions', done: app.pages.filter((p) => p.type_id === 'location' || p.type_id === 'faction').length >= 3, icon: 'map-pin', act: () => app.newPage('location') },
    { label: 'Add your party', done: app.pages.some((p) => p.subtype === 'Party member'), icon: 'user-round', act: () => app.newPage('character', '', { subtype: 'Party member' }) },
    { label: 'Give a page a banner image', done: app.pages.some((p) => !!p.banner), icon: 'image', act: () => app.recent[0] && app.go({ name: 'page', id: app.recent[0].id, edit: true }) },
    { label: 'Set a dashboard banner', done: !!app.settings.banner, icon: 'sparkles', act: setBanner },
  ]);
  const pathDone = $derived(path.filter((s) => s.done).length);

  function ago(ms: number) {
    const s = (Date.now() - ms) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return `${Math.floor(s / 86400)} d ago`;
  }
</script>

<svelte:window onpointermove={move} onpointerup={up} />

<div class="home fade-in">
  <div class="toolbar">
    {#if arranging}
      <div class="add-wrap">
        <button class="btn" onclick={() => (adding = !adding)}><Icon name="plus" size={14} /> Add widget</button>
        {#if adding}
          <div class="add-menu glass">
            {#each Object.entries(CATALOG) as [k, c]}
              <button onclick={() => add(k as WidgetKind)}><Icon name={c.icon} size={14} /> {c.name}</button>
            {/each}
          </div>
        {/if}
      </div>
      <button class="btn" onclick={reset}>Reset layout</button>
    {/if}
    <button class="btn" class:primary={arranging} onclick={() => ((arranging = !arranging), (adding = false))}>
      <Icon name={arranging ? 'check' : 'layout-dashboard'} size={14} /> {arranging ? 'Done' : 'Arrange'}
    </button>
  </div>

  <div class="grid" class:arranging bind:clientWidth={width} style:height={`${height}px`}>
    {#if arranging}<div class="cols" style:--colw={`${colW}px`} style:--gap={`${GAP}px`}></div>{/if}
    {#each layout as w (w.id)}
      {@const b = px(w)}
      {@const spec = CATALOG[w.kind]}
      <section
        class="widget w-{w.kind}"
        class:dragging={drag?.id === w.id}
        style:left={`${b.left}px`}
        style:top={`${b.top}px`}
        style:width={`${b.width}px`}
        style:height={`${b.height}px`}
      >
        {#if w.kind === 'banner'}
          <div class="banner" style:background-image={app.settings.banner ? `url("${app.settings.banner}")` : undefined}>
            <div class="banner-fade"></div>
            {#if !app.settings.banner}<button class="banner-empty" onclick={setBanner}><Icon name="image" size={15} /> Add a banner image</button>{/if}
            <div class="banner-content">
              <h1>{app.settings.name}</h1>
              <div class="banner-actions">
                <button onclick={() => app.openGallery()}><Icon name="plus" size={14} /> Create</button>
                <button onclick={() => app.go({ name: 'table' })}><Icon name="swords" size={14} /> Table</button>
                <button onclick={() => app.go({ name: 'graph', tab: 'family' })}><Icon name="users" size={14} /> Webs</button>
                <button onclick={() => app.go({ name: 'maps' })}><Icon name="map" size={14} /> Maps</button>
                {#if app.settings.banner}<button title="Change banner" onclick={setBanner}><Icon name="image" size={14} /></button>{/if}
              </div>
            </div>
          </div>
        {:else}
          <div class="panel" class:bare={w.kind === 'party' || w.kind === 'calendar'}>
            <header class="head">
              {#if w.kind !== 'party' && w.kind !== 'calendar'}<Icon name={spec.icon} size={13} />{/if}
              <span>{w.kind === 'calendar' ? app.calendar.name && app.calendar.name !== 'Standard' ? app.calendar.name : 'Calendar' : spec.name}</span>
              {#if w.kind === 'path'}<span class="muted small">{pathDone} of {path.length}</span>{/if}
            </header>
            <div class="content">
              {#if w.kind === 'party'}
                <PartyWidget />
              {:else if w.kind === 'calendar'}
                <CalendarWidget />
              {:else if w.kind === 'timer'}
                <TimerWidget />
              {:else if w.kind === 'travel'}
                <TravelWidget />
              {:else if w.kind === 'rest' || w.kind === 'weather'}
                <RollWidget kind={w.kind} />
              {:else if w.kind === 'path'}
                <div class="bar"><span style:width={`${(pathDone / path.length) * 100}%`}></span></div>
                {#each path as s}
                  <button class="path-step" class:done={s.done} onclick={s.act} disabled={s.done}>
                    <span class="step-icon"><Icon name={s.done ? 'check' : s.icon} size={14} /></span>{s.label}
                  </button>
                {/each}
              {:else if w.kind === 'pinned'}
                {#each app.pinned as p (p.id)}
                  <button class="link-row" onclick={() => app.go({ name: 'page', id: p.id })}><Icon name="pin" size={13} /> {p.title}</button>
                {:else}
                  <p class="muted">Pin pages from their page header.</p>
                {/each}
              {:else if w.kind === 'recent'}
                {#if app.recent.length}
                  <div class="recent-grid">
                    {#each app.recent as p (p.id)}
                      {@const t = app.typeById.get(p.type_id)}
                      <button class="tile" onclick={() => app.go({ name: 'page', id: p.id })}>
                        <div class="tile-art" style:background-image={p.banner ? `url("${app.asset(p.banner)}")` : undefined} style:--c={t?.color}>
                          {#if !p.banner}<Icon name={t?.icon ?? 'file-text'} size={20} stroke={1.4} />{/if}
                        </div>
                        <div class="tile-body">
                          <div class="tile-title">{p.title}</div>
                          <div class="tile-meta">{p.subtype || t?.name} · {ago(p.updated)}</div>
                        </div>
                      </button>
                    {/each}
                  </div>
                {:else}
                  <p class="muted">Nothing here yet. Press Ctrl K to create your first page.</p>
                {/if}
              {/if}
            </div>
          </div>
        {/if}

        {#if arranging}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="mover" onpointerdown={(e) => down(e, w, 'move')}>
            <span class="mover-label"><Icon name={spec.icon} size={13} /> {spec.name}</span>
            <button class="remove" title="Remove widget" onpointerdown={(e) => e.stopPropagation()} onclick={() => remove(w.id)}><Icon name="x" size={13} /></button>
          </div>
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="resizer" onpointerdown={(e) => down(e, w, 'resize')}></div>
        {/if}
      </section>
    {/each}
  </div>
</div>

<style>
  .home {
    max-width: 1320px;
    margin: 0 auto;
    padding: 18px 32px 60px;
  }
  .toolbar {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-bottom: 12px;
    position: relative;
    z-index: 10;
  }
  .toolbar .btn {
    background: color-mix(in srgb, var(--bg-app) 45%, transparent);
  }
  .add-wrap {
    position: relative;
  }
  .add-menu {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    width: 220px;
    padding: 4px;
    background: var(--glass-strong);
    box-shadow: var(--shadow);
  }
  .add-menu button {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    padding: 8px 10px;
    border-radius: 7px;
    text-align: left;
    font-size: 13px;
  }
  .add-menu button:hover {
    background: color-mix(in srgb, var(--ink) 7%, transparent);
  }
  .grid {
    position: relative;
    transition: height 0.2s ease;
  }
  .cols {
    position: absolute;
    inset: 0;
    background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--accent) 5%, transparent) 0 var(--colw), transparent var(--colw) calc(var(--colw) + var(--gap)));
    border-radius: 6px;
    pointer-events: none;
  }
  .widget {
    position: absolute;
    transition: left 0.18s ease, top 0.18s ease, width 0.18s ease, height 0.18s ease;
  }
  .widget.dragging {
    transition: none;
    z-index: 5;
    opacity: 0.92;
  }
  .arranging .widget > :first-child {
    pointer-events: none;
  }
  .panel {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--bg-raised);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .head {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 38px;
    padding: 0 12px;
    border-bottom: 1px solid var(--line);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-2);
    flex: none;
  }
  .head :global(svg) {
    color: var(--accent);
  }
  .content {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 12px;
  }
  /* Party and calendar sit straight on the page under a serif title, like the vault dashboard. */
  .panel.bare {
    background: none;
    border: 0;
    border-radius: 0;
  }
  .bare .head {
    height: auto;
    padding: 0 0 6px;
    margin: 0 auto 12px 0;
    border-bottom: 2px solid var(--accent);
    font-family: var(--font-display);
    font-size: 24px;
    font-weight: 600;
    letter-spacing: 0;
    text-transform: none;
    color: var(--accent);
  }
  .bare .content {
    padding: 0;
  }
  .small {
    margin-left: auto;
    font-size: 11px;
    letter-spacing: 0;
    text-transform: none;
    font-weight: 400;
  }
  .w-party .content {
    overflow: hidden;
  }
  .mover {
    position: absolute;
    inset: 0;
    border-radius: var(--radius);
    border: 1.5px dashed color-mix(in srgb, var(--accent) 55%, transparent);
    background: color-mix(in srgb, var(--accent) 5%, transparent);
    cursor: grab;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: 8px;
    touch-action: none;
  }
  .dragging .mover {
    cursor: grabbing;
  }
  .mover-label {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    padding: 3px 9px;
    border-radius: 7px;
    background: color-mix(in srgb, var(--bg-app) 80%, transparent);
    font-size: 12px;
  }
  .remove {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 7px;
    background: color-mix(in srgb, var(--bg-app) 80%, transparent);
    color: var(--ink-2);
  }
  .remove:hover {
    color: var(--danger);
  }
  .resizer {
    position: absolute;
    right: 2px;
    bottom: 2px;
    width: 18px;
    height: 18px;
    cursor: nwse-resize;
    border-right: 3px solid var(--accent);
    border-bottom: 3px solid var(--accent);
    border-radius: 0 0 8px 0;
    touch-action: none;
  }
  .banner {
    position: relative;
    height: 100%;
    overflow: hidden;
    border-radius: var(--radius);
    background: var(--bg-raised) center 30% / cover;
  }
  .banner-fade {
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, color-mix(in srgb, var(--bg-app) 88%, transparent), transparent 55%);
  }
  .banner-empty {
    position: absolute;
    top: 14px;
    right: 14px;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 6px 10px;
    border-radius: var(--radius-sm);
    color: var(--ink-3);
    font-size: 13px;
  }
  .banner-empty:hover {
    color: var(--ink);
    background: var(--glass-soft);
  }
  .banner-content {
    position: absolute;
    left: 28px;
    right: 28px;
    bottom: 16px;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    padding-bottom: 8px;
    border-bottom: 2px solid var(--accent);
  }
  h1 {
    margin: 0;
    font-size: 34px;
    font-weight: 600;
    line-height: 1.1;
    color: var(--accent);
    text-shadow: 0 2px 16px rgba(0, 0, 0, 0.7);
  }
  .banner-actions {
    display: flex;
    gap: 2px;
  }
  .banner-actions button {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 6px 12px;
    border-radius: var(--radius-sm);
    font-size: 13.5px;
    color: var(--ink);
    text-shadow: 0 1px 8px rgba(0, 0, 0, 0.8);
  }
  .banner-actions button :global(svg) {
    color: var(--accent);
  }
  .banner-actions button:hover {
    background: color-mix(in srgb, var(--bg-app) 60%, transparent);
  }
  .bar {
    height: 3px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--ink) 6%, transparent);
    margin-bottom: 8px;
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 0.6s ease;
  }
  .path-step {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 7px 6px;
    border-radius: 9px;
    text-align: left;
    color: var(--ink-2);
    font-size: 13px;
  }
  .path-step:hover {
    background: color-mix(in srgb, var(--ink) 4%, transparent);
    color: var(--ink);
  }
  .path-step.done {
    color: var(--ink-4);
    text-decoration: line-through;
  }
  .step-icon {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 8px;
    background: color-mix(in srgb, var(--ink) 5%, transparent);
    flex: none;
  }
  .done .step-icon {
    background: var(--accent-soft);
    color: var(--accent);
  }
  .link-row {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 6px 4px;
    border-radius: 6px;
    font-size: 13px;
    text-align: left;
    color: var(--ink-2);
  }
  .link-row:hover {
    background: color-mix(in srgb, var(--ink) 4%, transparent);
    color: var(--ink);
  }
  .recent-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 10px;
  }
  .tile {
    text-align: left;
    border-radius: 6px;
    overflow: hidden;
    border: 1px solid var(--line);
    background: rgba(0, 0, 0, 0.2);
    transition: all 0.18s ease;
  }
  .tile:hover {
    transform: translateY(-2px);
    border-color: var(--line-strong);
  }
  .tile-art {
    height: 70px;
    display: grid;
    place-items: center;
    background-size: cover;
    background-position: center;
    background-color: color-mix(in srgb, var(--c, #555) 18%, transparent);
    color: color-mix(in srgb, var(--c, #aaa) 80%, white);
  }
  .tile-body {
    padding: 8px 10px 9px;
  }
  .tile-title {
    font-family: var(--font-display);
    font-size: 16.5px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tile-meta {
    font-size: 11px;
    color: var(--ink-3);
  }
</style>
