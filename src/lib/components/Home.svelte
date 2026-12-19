<script lang="ts">
  // Home: the table. The campaign dashboard and the session tools (initiative,
  // soundbar, rules, dice, the map spot) as a board. Widgets sit anywhere on a dotted
  // canvas: drag a widget by its title, resize from its corner, drag the empty
  // background (or scroll) to pan, Ctrl + scroll to zoom. Saved per world.
  import { app } from '../store.svelte';
  import { pickImage } from '../image';
  import { BOARD_KEY, CATALOG, SNAP, defaultBoard, wid, type Widget, type WidgetKind } from '../dashboard';
  import Icon from './Icon.svelte';
  import { pageMenu, showMenu } from '../contextmenu.svelte';
  import PartyWidget from '../widgets/PartyWidget.svelte';
  import TimerWidget from '../widgets/TimerWidget.svelte';
  import TravelWidget from '../widgets/TravelWidget.svelte';
  import RollWidget from '../widgets/RollWidget.svelte';
  import CalendarWidget from '../widgets/CalendarWidget.svelte';
  import InitiativeWidget from '../widgets/InitiativeWidget.svelte';
  import SoundWidget from '../widgets/SoundWidget.svelte';
  import RulesWidget from '../widgets/RulesWidget.svelte';
  import Sidekick from '../tools/Sidekick.svelte';
  import DiceWidget from '../widgets/DiceWidget.svelte';
  import VttWidget from '../widgets/VttWidget.svelte';

  const saved = app.settings[BOARD_KEY] as Widget[] | undefined;
  let layout = $state<Widget[]>(saved ? withoutDefaultBanner(saved) : defaultBoard());

  /** The first table layout forced a banner across the top; take it out (once) and close the gap. */
  function withoutDefaultBanner(items: Widget[]): Widget[] {
    if (app.settings.tableBannerDropped) return items;
    app.setSetting('tableBannerDropped', true);
    const b = items.find((w) => w.kind === 'banner' && w.x === 0 && w.y === 0 && w.w === 1500);
    if (!b) return items;
    const next = items.filter((w) => w !== b).map((w) => ({ ...w, y: Math.max(0, w.y - 290) }));
    queueMicrotask(() => app.setSetting(BOARD_KEY, next));
    return next;
  }
  let view = $state((app.settings.dashboardView as { x: number; y: number; z: number } | undefined) ?? { x: 40, y: 32, z: 1 });
  let fitted = !!app.settings.dashboardView;
  let adding = $state(false);
  let drag = $state<null | { id: string; mode: 'move' | 'resize'; sx: number; sy: number; orig: Widget }>(null);
  let pan = $state<null | { sx: number; sy: number; ox: number; oy: number }>(null);
  let viewport = $state<HTMLDivElement>();

  const snap = (n: number) => Math.round(n / SNAP) * SNAP;
  const MIN = { w: 200, h: 120 };

  function save() {
    app.setSetting(BOARD_KEY, $state.snapshot(layout));
  }
  let viewTimer: ReturnType<typeof setTimeout> | undefined;
  function saveView() {
    clearTimeout(viewTimer);
    viewTimer = setTimeout(() => app.setSetting('dashboardView', $state.snapshot(view)), 400);
  }

  function down(e: PointerEvent, w: Widget, mode: 'move' | 'resize') {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, input, select, textarea, a') && mode === 'move') return;
    e.preventDefault();
    e.stopPropagation();
    drag = { id: w.id, mode, sx: e.clientX, sy: e.clientY, orig: { ...w } };
  }

  function startPan(e: PointerEvent) {
    // Middle button pans from anywhere, even over a widget; left button only on empty board.
    if (e.button !== 1 && (e.button !== 0 || (e.target !== viewport && !(e.target as HTMLElement).classList.contains('plane')))) return;
    e.preventDefault();
    pan = { sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y };
  }

  function move(e: PointerEvent) {
    if (pan) {
      view = { ...view, x: pan.ox + e.clientX - pan.sx, y: pan.oy + e.clientY - pan.sy };
      return;
    }
    if (!drag) return;
    const d = drag;
    const dx = (e.clientX - d.sx) / view.z;
    const dy = (e.clientY - d.sy) / view.z;
    layout = layout.map((w) => {
      if (w.id !== d.id) return w;
      if (d.mode === 'move') return { ...w, x: snap(d.orig.x + dx), y: snap(d.orig.y + dy) };
      return { ...w, w: Math.max(MIN.w, snap(d.orig.w + dx)), h: Math.max(MIN.h, snap(d.orig.h + dy)) };
    });
  }

  function up() {
    if (pan) {
      pan = null;
      saveView();
    }
    if (!drag) return;
    drag = null;
    save();
  }

  // Scroll pans the board, unless the pointer is over something that scrolls itself.
  function wheel(e: WheelEvent) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const r = viewport!.getBoundingClientRect();
      const z = Math.min(1.5, Math.max(0.4, view.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      view = { z, x: mx - ((mx - view.x) * z) / view.z, y: my - ((my - view.y) * z) / view.z };
      saveView();
      return;
    }
    for (let el = e.target as HTMLElement | null; el && el !== viewport; el = el.parentElement) {
      const st = getComputedStyle(el);
      if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 1) {
        const atTop = el.scrollTop <= 0 && e.deltaY < 0;
        const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && e.deltaY > 0;
        if (!atTop && !atEnd) return;
      }
    }
    e.preventDefault();
    view = { ...view, x: view.x - e.deltaX, y: view.y - e.deltaY };
    saveView();
  }

  function remove(id: string) {
    layout = layout.filter((w) => w.id !== id);
    save();
  }

  function add(kind: WidgetKind) {
    const r = viewport!.getBoundingClientRect();
    const spec = CATALOG[kind];
    // Drop it in the middle of what you're looking at.
    const w = spec.w * 110, h = spec.h * 70;
    const x = snap((r.width / 2 - view.x) / view.z - w / 2), y = snap((r.height / 2 - view.y) / view.z - h / 2);
    layout = [...layout, { id: wid(kind), kind, x, y, w, h }];
    adding = false;
    save();
  }

  function reset() {
    layout = defaultBoard();
    save();
    home();
  }

  /** Back to the start, zoomed so the main table (1500px wide) fits the window. */
  function home() {
    const r = viewport?.getBoundingClientRect();
    const z = r ? Math.max(0.5, Math.min(1, (r.width - 80) / 1500)) : 1;
    view = { x: 40, y: 32, z };
    saveView();
  }
  $effect(() => {
    if (viewport && !fitted) {
      fitted = true;
      home();
    }
  });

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

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="board"
  class:panning={!!pan}
  bind:this={viewport}
  onpointerdowncapture={(e) => e.button === 1 && startPan(e)}
  onpointerdown={(e) => e.button === 0 && startPan(e)}
  onmousedown={(e) => e.button === 1 && e.preventDefault()}
  onauxclick={(e) => e.button === 1 && e.preventDefault()}
  onwheel={wheel}
  onscroll={(e) => {
    // Focusing a field inside a widget can scroll the board itself; panning is ours.
    e.currentTarget.scrollTop = 0;
    e.currentTarget.scrollLeft = 0;
  }}
  oncontextmenu={(e) =>
    e.target === viewport || (e.target as HTMLElement).classList.contains('plane')
      ? showMenu(e, [
          ...Object.entries(CATALOG).map(([k, c]) => ({ label: `Add ${c.name.toLowerCase()}`, icon: c.icon, run: () => add(k as WidgetKind) })),
          { sep: true },
          { label: 'Back to the start', icon: 'house', run: home },
          { label: 'Reset dashboard', icon: 'rotate-ccw', danger: true, confirm: true, run: reset },
        ])
      : null}
  style:background-size={`${24 * view.z}px ${24 * view.z}px`}
  style:background-position={`${view.x}px ${view.y}px`}
>
  <div class="plane" style:transform={`translate(${view.x}px, ${view.y}px) scale(${view.z})`}>
    {#each layout as w (w.id)}
      {@const spec = CATALOG[w.kind]}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <section
        oncontextmenu={(e) =>
          (e.target as HTMLElement).closest('[data-page]') ? null : showMenu(e, [
                        ...(w.kind === 'banner' ? [{ label: 'Change banner image', icon: 'image', run: setBanner }] : []),
            { label: 'Add widget', icon: 'plus', run: () => void (adding = true) },
            { sep: true },
            { label: `Remove ${spec.name.toLowerCase()}`, icon: 'x', danger: true, run: () => remove(w.id) },
          ])}
        class="widget w-{w.kind}"
        class:dragging={drag?.id === w.id}
        style:left={`${w.x}px`}
        style:top={`${w.y}px`}
        style:width={`${w.w}px`}
        style:height={`${w.h}px`}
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
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <header class="head" onpointerdown={(e) => down(e, w, 'move')} title="Drag to move">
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
              {:else if w.kind === 'initiative'}
                <InitiativeWidget />
              {:else if w.kind === 'sound'}
                <SoundWidget />
              {:else if w.kind === 'rules'}
                <RulesWidget />
              {:else if w.kind === 'dice'}
                <DiceWidget />
              {:else if w.kind === 'sidekick'}
                <Sidekick compact />
              {:else if w.kind === 'vtt'}
                <VttWidget />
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
                  <button class="link-row" data-page onclick={(e) => app.openPage(p.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(p.id))}><Icon name="pin" size={13} /> {p.title}</button>
                {:else}
                  <p class="muted">Pin pages from their page header.</p>
                {/each}
              {:else if w.kind === 'recent'}
                {#if app.recent.length}
                  <div class="recent-grid">
                    {#each app.recent as p (p.id)}
                      {@const t = app.typeById.get(p.type_id)}
                      <button class="tile" data-page onclick={(e) => app.openPage(p.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(p.id))}>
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

        {#if w.kind === 'banner'}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="grip" title="Drag to move" onpointerdown={(e) => down(e, w, 'move')}><Icon name="move" size={13} /></div>
        {/if}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="resizer" title="Drag to resize" onpointerdown={(e) => down(e, w, 'resize')}></div>
      </section>
    {/each}
  </div>

  <div class="dock">
    <div class="add-wrap">
      <button class="btn" onclick={() => (adding = !adding)}><Icon name="plus" size={14} /> Add widget</button>
      {#if adding}
        <div class="add-menu">
          {#each Object.entries(CATALOG) as [k, c]}
            <button onclick={() => add(k as WidgetKind)}><Icon name={c.icon} size={14} /> {c.name}</button>
          {/each}
        </div>
      {/if}
    </div>
    <button class="btn icon" title="Back to the start" onclick={home}><Icon name="house" size={14} /></button>
    {#if view.z !== 1}<span class="zoom">{Math.round(view.z * 100)}%</span>{/if}
  </div>
</div>

<style>
  .board {
    position: absolute;
    inset: 0;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
    background-color: var(--bg-app);
    background-image: radial-gradient(circle, color-mix(in srgb, var(--ink) 14%, transparent) 1px, transparent 1.4px);
  }
  .board.panning {
    cursor: grabbing;
  }
  .plane {
    position: absolute;
    left: 0;
    top: 0;
    width: 1px;
    height: 1px;
    transform-origin: 0 0;
  }
  .widget {
    position: absolute;
    cursor: default;
  }
  .widget.dragging {
    z-index: 5;
    opacity: 0.94;
  }
  .widget.dragging > :first-child {
    box-shadow: var(--shadow);
  }
  .grip {
    position: absolute;
    top: 10px;
    left: 10px;
    z-index: 3;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-sm);
    background: color-mix(in srgb, var(--bg-app) 70%, transparent);
    color: var(--ink-2);
    cursor: move;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .widget:hover .grip {
    opacity: 1;
  }
  .resizer {
    position: absolute;
    right: -4px;
    bottom: -4px;
    z-index: 3;
    width: 16px;
    height: 16px;
    cursor: nwse-resize;
    border-right: 2px solid var(--accent);
    border-bottom: 2px solid var(--accent);
    border-radius: 0 0 4px 0;
    opacity: 0;
    transition: opacity 0.15s;
  }
  .widget:hover .resizer,
  .dragging .resizer {
    opacity: 0.8;
  }
  .dock {
    position: absolute;
    left: 16px;
    bottom: 16px;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .dock .btn {
    background: var(--bg-raised);
  }
  .zoom {
    padding: 4px 8px;
    border-radius: var(--radius-sm);
    background: var(--bg-raised);
    font-size: 12px;
    white-space: nowrap;
    color: var(--ink-3);
  }
  .add-wrap {
    position: relative;
  }
  .add-menu {
    position: absolute;
    left: 0;
    bottom: calc(100% + 6px);
    width: 220px;
    padding: 4px;
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
  }
  .add-menu button {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    text-align: left;
    font-size: 13px;
  }
  .add-menu button:hover {
    background: var(--glass-soft);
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
    height: 44px;
    padding: 0 18px;
    border-bottom: 1px solid var(--line);
    font-size: 13.5px;
    font-weight: 600;
    color: var(--ink);
    flex: none;
    cursor: move;
  }
  .head :global(svg) {
    color: var(--accent);
  }
  .content {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 16px 18px;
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
