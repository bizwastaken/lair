<script lang="ts">
  // One map: pan and zoom the image, drop pins, link them to pages or to other maps.
  import { untrack } from 'svelte';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { MapPin, MapSummary, WorldMap } from '../types';
  import Icon from '../components/Icon.svelte';
  import LinkInput from '../components/LinkInput.svelte';
  import { linkTitle } from '../links';
  import { pickImage } from '../image';

  let { id }: { id: string } = $props();

  let map = $state<WorldMap | null>(null);
  let all = $state<MapSummary[]>([]);
  let parents = $state<{ id: string; name: string }[]>([]);
  let nat = $state({ w: 0, h: 0 });
  let size = $state({ w: 0, h: 0 });
  let view = $state({ x: 0, y: 0, k: 1 });
  let editing = $state(false);
  let labels = $state(true);
  let sel = $state<string | null>(null);
  let el = $state<HTMLDivElement>();

  async function load(mid: string) {
    map = null;
    sel = null;
    nat = { w: 0, h: 0 };
    const m = await api.getMap(mid);
    if (!m) return app.go({ name: 'maps' });
    m.data = { ...(m.data ?? {}), pins: m.data?.pins ?? [] };
    map = m;
    all = await api.listMaps();
    // Maps that have a pin opening this one, for the breadcrumb.
    const found: { id: string; name: string }[] = [];
    for (const s of all) {
      if (s.id === mid || !s.pins) continue;
      const full = await api.getMap(s.id);
      if (full?.data?.pins?.some((p) => p.map === mid)) found.push({ id: s.id, name: s.name });
    }
    parents = found.slice(0, 1);
  }
  $effect(() => {
    const mid = id;
    untrack(() => load(mid));
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  function touch() {
    clearTimeout(timer);
    timer = setTimeout(save, 400);
  }
  async function save() {
    if (!map) return;
    await api.saveMap({ ...$state.snapshot(map), data: { ...$state.snapshot(map.data), view: { ...view } } });
  }
  $effect(() => () => {
    clearTimeout(timer);
    save();
  });

  function fit() {
    if (!nat.w || !size.w) return;
    const k = Math.min((size.w - 60) / nat.w, (size.h - 60) / nat.h);
    view = { k, x: (size.w - nat.w * k) / 2, y: (size.h - nat.h * k) / 2 };
  }
  function onImg(e: Event) {
    const img = e.currentTarget as HTMLImageElement;
    nat = { w: img.naturalWidth, h: img.naturalHeight };
    const v = map?.data.view;
    if (v && v.k) view = { ...v };
    else fit();
  }

  function wheel(e: WheelEvent) {
    e.preventDefault();
    const r = el!.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    const k = Math.min(8, Math.max(0.05, view.k * Math.exp(-e.deltaY * 0.0022)));
    view = { k, x: px - ((px - view.x) / view.k) * k, y: py - ((py - view.y) / view.k) * k };
    touch();
  }
  function toMap(e: { clientX: number; clientY: number }) {
    const r = el!.getBoundingClientRect();
    return { x: (e.clientX - r.left - view.x) / view.k / nat.w, y: (e.clientY - r.top - view.y) / view.k / nat.h };
  }
  function down(e: PointerEvent) {
    if ((e.target as HTMLElement).closest('button, a, select, input, .card')) return;
    const sx = e.clientX, sy = e.clientY, ox = view.x, oy = view.y;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 3) moved = true;
      view = { ...view, x: ox + ev.clientX - sx, y: oy + ev.clientY - sy };
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (moved) touch();
      else if (editing && nat.w) addPin(toMap(ev));
      else sel = null;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  function dbl(e: MouseEvent) {
    if (!editing && nat.w && !(e.target as HTMLElement).closest('button, .card')) {
      editing = true;
      addPin(toMap(e));
    }
  }

  function addPin(at: { x: number; y: number }) {
    if (!map || at.x < 0 || at.y < 0 || at.x > 1 || at.y > 1) return;
    const pin: MapPin = { id: Math.random().toString(36).slice(2, 10), x: at.x, y: at.y };
    map.data.pins.push(pin);
    sel = pin.id;
    touch();
  }
  function pinDown(e: PointerEvent, pin: MapPin) {
    e.stopPropagation();
    if (!editing) return;
    const sx = e.clientX, sy = e.clientY, ox = pin.x, oy = pin.y;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 3) moved = true;
      if (!moved) return;
      const p = map!.data.pins.find((q) => q.id === pin.id)!;
      p.x = Math.min(1, Math.max(0, ox + (ev.clientX - sx) / view.k / nat.w));
      p.y = Math.min(1, Math.max(0, oy + (ev.clientY - sy) / view.k / nat.h));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (moved) touch();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  function pinClick(e: MouseEvent, pin: MapPin) {
    e.stopPropagation();
    if (!editing && pin.map && !pin.title) return app.go({ name: 'map', id: pin.map });
    sel = sel === pin.id ? null : pin.id;
  }
  function removePin(pid: string) {
    if (!map) return;
    map.data.pins = map.data.pins.filter((p) => p.id !== pid);
    sel = null;
    touch();
  }
  async function changeImage() {
    const url = await pickImage(4096);
    if (url && map) {
      map.image = url;
      map.data.view = undefined;
      nat = { w: 0, h: 0 };
      touch();
    }
  }

  const selected = $derived(map?.data.pins.find((p) => p.id === sel) ?? null);
  const pageOf = (pin: MapPin) => (pin.title ? app.pageByTitle.get(linkTitle(pin.title).toLowerCase()) : undefined);
  const colorOf = (pin: MapPin) => pin.color || (pageOf(pin) ? app.typeById.get(pageOf(pin)!.type_id)?.color : '') || 'var(--accent)';
  const nameOf = (pin: MapPin) => (pin.title ? linkTitle(pin.title) : '') || pin.label || all.find((m) => m.id === pin.map)?.name || '';
  const SWATCHES = ['', 'var(--accent)', '#e08b7a', '#93b98a', '#7fa7d8', '#c49be0', 'var(--ink)'];

  function keys(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest('input, textarea, select')) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && editing && sel) removePin(sel);
    if (e.key === 'Escape') sel = null;
  }
</script>

<svelte:window onkeydown={keys} />

<div class="map-screen">
  {#if map}
    <div class="bar glass">
      <button class="crumb" onclick={() => app.go({ name: 'maps' })}><Icon name="map" size={14} /> Maps</button>
      {#each parents as p (p.id)}
        <span class="sep">/</span><button class="crumb" onclick={() => app.go({ name: 'map', id: p.id })}>{p.name}</button>
      {/each}
      <span class="sep">/</span>
      <input class="name display" bind:value={map.name} oninput={touch} aria-label="Map name" />
      <span class="grow"></span>
      <button class="btn small ghost" class:on={labels} onclick={() => (labels = !labels)} title="Show pin names">Names</button>
      <button class="btn small ghost" onclick={changeImage}><Icon name="image-plus" size={14} /> Image</button>
      <button class="btn small" class:primary={editing} onclick={() => (editing = !editing)}>
        <Icon name={editing ? 'check' : 'map-pin'} size={14} />{editing ? 'Done' : 'Edit pins'}
      </button>
    </div>

    {#if !map.image}
      <div class="empty">
        <Icon name="map" size={34} stroke={1.2} />
        <h2 class="display">Choose a map image</h2>
        <p class="muted">Any picture works: a hand-drawn region, a city plan, a dungeon.</p>
        <button class="btn primary" onclick={changeImage}><Icon name="image-plus" size={14} /> Choose image</button>
      </div>
    {:else}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="stage" class:editing bind:this={el} bind:clientWidth={size.w} bind:clientHeight={size.h} onwheel={wheel} onpointerdown={down} ondblclick={dbl}>
        <div class="layer" style:transform={`translate(${view.x}px, ${view.y}px) scale(${view.k})`}>
          <img src={app.asset(map.image)} alt={map.name} onload={onImg} draggable="false" />
          {#if nat.w}
            {#each map.data.pins as pin (pin.id)}
              <button
                class="pin"
                class:sel={sel === pin.id}
                class:nested={!!pin.map}
                style:left={`${pin.x * nat.w}px`}
                style:top={`${pin.y * nat.h}px`}
                style:--pc={colorOf(pin)}
                style:transform={`scale(${1 / view.k})`}
                onpointerdown={(e) => pinDown(e, pin)}
                onclick={(e) => pinClick(e, pin)}
                title={nameOf(pin) || 'Pin'}
              >
                <svg viewBox="0 0 24 32" width="26" height="34"><path d="M12 31s10-11.2 10-19A10 10 0 0 0 2 12c0 7.8 10 19 10 19z" /><circle cx="12" cy="12" r="4.2" /></svg>
                {#if labels && nameOf(pin)}<span class="pl">{nameOf(pin)}</span>{/if}
              </button>
            {/each}
          {/if}
        </div>
      </div>

      {#if selected}
        {@const pg = pageOf(selected)}
        {@const t = pg ? app.typeById.get(pg.type_id) : undefined}
        <div class="card glass">
          {#if pg?.banner}<div class="banner" style:background-image={`url("${app.asset(pg.banner)}")`}></div>{/if}
          {#if editing}
            <span class="label">Page</span>
            <LinkInput bind:value={selected.title} placeholder="Link a page" onchange={touch} />
            <span class="label">Opens map</span>
            <select class="input" bind:value={selected.map} onchange={touch}>
              <option value={undefined}>None</option>
              {#each all.filter((m) => m.id !== map?.id) as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
            </select>
            {#if !pg}
              <span class="label">Name</span>
              <input class="input" bind:value={selected.label} oninput={touch} placeholder="What's here?" />
            {/if}
            <span class="label">Colour</span>
            <div class="sw">
              {#each SWATCHES as c}
                <button class="s" class:on={(selected.color ?? '') === c} style:background={c || 'transparent'} title={c ? c : 'Match the page type'} onclick={() => ((selected.color = c || undefined), touch())}>{#if !c}<Icon name="x" size={11} />{/if}</button>
              {/each}
            </div>
            <div class="row">
              <button class="btn small danger" onclick={() => removePin(selected.id)}><Icon name="trash-2" size={13} /> Remove pin</button>
              <button class="btn small" onclick={() => (sel = null)}>Done</button>
            </div>
          {:else}
            <h3 class="display">{nameOf(selected) || 'Unnamed pin'}</h3>
            {#if t}<span class="sub">{pg?.subtype || t.name}</span>{/if}
            {#if pg?.summary}<p class="sum">{pg.summary}</p>{/if}
            <div class="row">
              {#if pg}<button class="btn small primary" onclick={(e) => app.openPage(pg.id, e)}>Open page</button>{/if}
              {#if selected.map}<button class="btn small" onclick={() => app.go({ name: 'map', id: selected.map! })}><Icon name="map" size={13} /> Open map</button>{/if}
            </div>
          {/if}
        </div>
      {/if}

      <div class="dock glass">
        <button class="btn icon small ghost" title="Zoom out" onclick={() => wheel(Object.assign(new WheelEvent('wheel', { deltaY: 200, clientX: size.w / 2 + el!.getBoundingClientRect().left, clientY: size.h / 2 + el!.getBoundingClientRect().top })))}><Icon name="minus" size={14} /></button>
        <span class="zoom">{Math.round(view.k * 100)}%</span>
        <button class="btn icon small ghost" title="Zoom in" onclick={() => wheel(new WheelEvent('wheel', { deltaY: -200, clientX: size.w / 2 + el!.getBoundingClientRect().left, clientY: size.h / 2 + el!.getBoundingClientRect().top }))}><Icon name="plus" size={14} /></button>
        <button class="btn icon small ghost" title="Fit" onclick={() => (fit(), touch())}><Icon name="maximize" size={14} /></button>
      </div>
      <p class="hint muted">
        {editing ? 'Click the map to drop a pin. Drag pins to move them. Delete removes the selected pin.' : 'Double-click to drop a pin. Scroll to zoom, drag to move.'}
      </p>
    {/if}
  {/if}
</div>

<style>
  .map-screen {
    position: relative;
    height: 100%;
    overflow: hidden;
    background: var(--bg-app);
  }
  .bar {
    position: absolute;
    z-index: 5;
    top: 16px;
    left: 16px;
    right: 16px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
  }
  .crumb {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--ink-2);
    font-size: 14px;
    padding: 4px 6px;
    border-radius: 6px;
  }
  .crumb:hover {
    color: var(--ink);
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .sep {
    color: var(--ink-3);
  }
  .name {
    background: none;
    border: none;
    color: var(--ink);
    font-size: 20px;
    min-width: 120px;
    width: 40%;
    padding: 2px 4px;
    border-radius: 6px;
  }
  .name:focus {
    outline: 1px solid var(--line-strong);
  }
  .grow {
    flex: 1;
  }
  .btn.on {
    color: var(--accent);
  }
  .stage {
    position: absolute;
    inset: 0;
    cursor: grab;
    touch-action: none;
    background-color: var(--bg-app);
    background-image: radial-gradient(circle, color-mix(in srgb, var(--ink) 10%, transparent) 1px, transparent 1.3px);
    background-size: 24px 24px;
  }
  .stage.editing {
    cursor: crosshair;
  }
  .layer {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  .layer img {
    display: block;
    user-select: none;
    box-shadow: 0 20px 80px rgba(0, 0, 0, 0.6);
    border-radius: 4px;
  }
  .pin {
    position: absolute;
    width: 0;
    height: 0;
    transform-origin: 0 0;
    cursor: pointer;
  }
  .editing .pin {
    cursor: move;
  }
  .pin svg {
    position: absolute;
    left: -13px;
    top: -33px;
    filter: drop-shadow(0 3px 4px rgba(0, 0, 0, 0.55));
    transition: transform 0.12s;
    transform-origin: 50% 100%;
  }
  .pin path {
    fill: var(--pc);
    stroke: color-mix(in srgb, var(--bg-app) 90%, transparent);
    stroke-width: 1.4;
  }
  .pin circle {
    fill: color-mix(in srgb, var(--bg-app) 85%, transparent);
  }
  .pin.nested circle {
    fill: var(--ink);
  }
  .pin:hover svg,
  .pin.sel svg {
    transform: scale(1.18);
  }
  .pin.sel path {
    stroke: var(--ink);
    stroke-width: 2;
  }
  .pl {
    position: absolute;
    left: 0;
    top: 4px;
    transform: translateX(-50%);
    white-space: nowrap;
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
    text-shadow: 0 0 3px #000, 0 0 6px #000, 0 1px 2px #000;
    pointer-events: none;
  }
  .card {
    position: absolute;
    z-index: 6;
    top: 76px;
    right: 16px;
    width: 300px;
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow: hidden;
  }
  .banner {
    margin: -14px -16px 6px;
    height: 120px;
    background-size: cover;
    background-position: center;
  }
  .card h3 {
    margin: 0;
    font-size: 24px;
  }
  .sub {
    font-family: var(--font-display);
    font-style: italic;
    color: var(--ink-3);
  }
  .sum {
    margin: 4px 0;
    color: var(--ink-2);
    font-size: 15px;
  }
  .card .label {
    margin-top: 4px;
  }
  .row {
    display: flex;
    gap: 6px;
    margin-top: 8px;
  }
  .sw {
    display: flex;
    gap: 6px;
  }
  .s {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 1px solid var(--line-strong);
    display: grid;
    place-items: center;
    color: var(--ink-3);
  }
  .s.on {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
  .dock {
    position: absolute;
    z-index: 5;
    bottom: 16px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 8px;
    border-radius: 999px;
  }
  .zoom {
    font-size: 12.5px;
    color: var(--ink-2);
    min-width: 44px;
    text-align: center;
  }
  .hint {
    position: absolute;
    z-index: 4;
    bottom: 22px;
    left: 18px;
    margin: 0;
    font-size: 13px;
    font-style: italic;
  }
  .empty {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: var(--ink-3);
  }
  .empty h2 {
    margin: 4px 0 0;
    color: var(--ink);
  }
  .empty p {
    margin: 0 0 8px;
  }
</style>
