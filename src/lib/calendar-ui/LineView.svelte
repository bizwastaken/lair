<script lang="ts">
  // The Timeline as one long line: ages along the top, a row for each kind of
  // note, and an overview of all of history underneath.
  import { flushSync } from 'svelte';
  import { app } from '../store.svelte';
  import { absDay, fmtIso, fmtLong, fmtSpan, fromAbs, yearLabel, yearlyIn, type GDate } from '../calendar';
  import { pageMenu, showMenu, type MenuItem } from '../contextmenu.svelte';
  import Scenery from '../components/Scenery.svelte';
  import { readTable } from '../../modules/vtt/tablePrefs';
  import { entries, pack, ticks, type Entry, type Era } from './timeline';

  let { items, eras, yearly = true, onevent, onperiod, onspan }: {
    items: Entry[]; eras: Era[]; yearly?: boolean;
    onevent: (on: GDate) => void; onperiod: (from: GDate) => void;
    /** Told which stretch of time is on screen. */
    onspan?: (text: string) => void;
  } = $props();

  const cal = $derived(app.calendar);
  const today = $derived(absDay(cal, app.today));
  let width = $state(900), zoom = $state(1), moved = $state({ x: 0, y: 0 });
  let scroller = $state<HTMLDivElement>();
  const EDGE = 20, LANE = 32, TOP = 40;

  const range = $derived.by(() => {
    let lo = today, hi = today;
    for (const i of [...items, ...eras]) { lo = Math.min(lo, i.s); hi = Math.max(hi, i.e); }
    const pad = Math.max(10, Math.round((hi - lo) * 0.05));
    return { lo: lo - pad, hi: hi + pad };
  });
  const days = $derived(range.hi - range.lo);
  const fit = $derived((width - EDGE * 2) / days);
  // Close enough to tell days apart, within the widest page a browser can scroll.
  const closest = $derived(Math.max(1, Math.min(60, 2.4e7 / days) / fit));
  const ppd = $derived(fit * Math.min(zoom, closest));
  const x = (n: number) => (n - range.lo) * ppd;

  const pen = document.createElement('canvas').getContext('2d')!;
  pen.font = '12.5px Inter, system-ui, sans-serif';
  const widths = new Map<string, number>();
  const wide = (text: string) => widths.get(text) ?? (widths.set(text, Math.min(230, pen.measureText(text).width + 18)), widths.get(text)!);

  const seen = $derived({ from: range.lo + (moved.x - EDGE) / ppd, to: range.lo + (moved.x + width - EDGE) / ppd });
  const yearPx = $derived(ppd * 365);
  // Yearly dates join in once a year is wide enough to hold them.
  const everyYear = $derived.by(() => {
    if (!yearly || yearPx < 500) return [];
    const a = fromAbs(cal, Math.floor(seen.from)).year, b = fromAbs(cal, Math.ceil(seen.to)).year;
    return entries(cal, app.yearly.flatMap(({ page, on }) => Array.from({ length: b - a + 1 }, (_, i) => yearlyIn(cal, on, a + i)).flatMap((at) => (at ? [{ page, ...at }] : []))));
  });

  const eraRows = $derived(Math.max(0, ...eras.map((e) => e.row + 1)));
  const rows = $derived.by(() => {
    const order = app.types.filter((t) => items.some((i) => i.page.type_id === t.id));
    const groups = order.map((t) => ({ id: t.id, name: t.plural, list: items.filter((i) => i.page.type_id === t.id) }));
    if (everyYear.length) groups.push({ id: ' yearly', name: 'Every year', list: everyYear });
    let y = TOP + eraRows * 30 + (eraRows ? 8 : 0);
    return groups.map((g) => {
      const { spots, lanes } = pack(g.list, x, wide, zoom < closest);
      const top = y;
      y += 24 + lanes * LANE + 12;
      return { ...g, spots, top, next: y };
    });
  });
  const height = $derived((rows.at(-1)?.next ?? TOP) + 10);
  const marks = $derived(ticks(cal, Math.max(range.lo, seen.from - 80 / ppd), Math.min(range.hi, seen.to + 20 / ppd), ppd));

  const spanText = $derived.by(() => {
    const a = fromAbs(cal, Math.max(range.lo, Math.floor(seen.from))), b = fromAbs(cal, Math.min(range.hi, Math.ceil(seen.to)));
    if (yearPx > 1400) return a.month === b.month && a.year === b.year ? `${cal.months[a.month]?.name} ${yearLabel(cal, a.year)}` : `${cal.months[a.month]?.name} ${yearLabel(cal, a.year)} to ${cal.months[b.month]?.name} ${yearLabel(cal, b.year)}`;
    return a.year === b.year ? yearLabel(cal, a.year) : `${yearLabel(cal, a.year)} to ${yearLabel(cal, b.year)}`;
  });
  $effect(() => onspan?.(spanText));

  // ----- moving -----
  /** Zoom, keeping the day at `px` from the left where it is. */
  export function zoomBy(times: number, px = width / 2) {
    if (!scroller) return;
    const at = range.lo + (scroller.scrollLeft + px - EDGE) / ppd;
    zoom = Math.min(closest, Math.max(1, Math.min(zoom, closest) * times));
    place(at, px);
  }
  function place(day: number, px: number) {
    flushSync();
    scroller!.scrollLeft = x(day) + EDGE - px;
    moved = { x: scroller!.scrollLeft, y: scroller!.scrollTop };
  }
  /** Fill the line with one stretch of time. */
  export function show(from: number, to: number) {
    if (!scroller) return;
    zoom = Math.min(closest, Math.max(1, (width * 0.7) / Math.max(1, to - from + 1) / fit));
    place((from + to + 1) / 2, width / 2);
  }
  export function all() { zoom = 1; flushSync(); }
  export function goToday() { if (yearPx < 60) show(today - 1100, today + 1100); else place(today, width / 2); }

  // The line moves like the battlemap: scroll to zoom where the pointer is, drag to move.
  function onWheel(e: WheelEvent) {
    e.preventDefault();
    if (e.shiftKey) scroller!.scrollTop += e.deltaY || e.deltaX;
    else if (e.deltaY) zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022) * readTable(app.settings.vttV1).zoomSpeed / 100), e.clientX - scroller!.getBoundingClientRect().left);
  }
  function drag(e: PointerEvent, move: (ev: PointerEvent) => void) {
    e.preventDefault();
    const view = (e.currentTarget as HTMLElement).ownerDocument.defaultView!;
    const up = () => (view.removeEventListener('pointermove', move), view.removeEventListener('pointerup', up), view.removeEventListener('pointercancel', up));
    view.addEventListener('pointermove', move);
    view.addEventListener('pointerup', up);
    view.addEventListener('pointercancel', up);
  }
  function grab(e: PointerEvent) {
    const el = scroller, r = el?.getBoundingClientRect();
    // Leave the scrollbars and the entries to themselves.
    if (!el || !r || e.button !== 0 || (e.target as HTMLElement).closest('button') || e.clientX - r.left > el.clientWidth || e.clientY - r.top > el.clientHeight) return;
    const sx = e.clientX + el.scrollLeft, sy = e.clientY + el.scrollTop;
    drag(e, (ev) => { el.scrollLeft = sx - ev.clientX; el.scrollTop = sy - ev.clientY; });
  }
  function jump(e: PointerEvent) {
    if (e.button !== 0) return;
    const strip = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const to = (ev: PointerEvent) => place(range.lo + Math.min(1, Math.max(0, (ev.clientX - strip.left) / strip.width)) * days, width / 2);
    to(e);
    drag(e, to);
  }

  // Right-click an empty spot to add something there.
  function options(e: MouseEvent) {
    if ((e.target as HTMLElement).closest('button')) return;
    const at = fromAbs(cal, Math.floor(range.lo + (e.clientX - scroller!.getBoundingClientRect().left + scroller!.scrollLeft - EDGE) / ppd));
    // Zoomed out, a pixel can be weeks; offer the year instead of a day nobody chose.
    const exact = ppd >= 3, on = exact ? at : { year: at.year, month: 0, day: 1 };
    const when = exact ? fmtLong(cal, at) : yearLabel(cal, at.year);
    const list: MenuItem[] = [
      { label: `New event in ${when}`.replace(' in ', exact ? ' on ' : ' in '), icon: 'plus', run: () => onevent(on) },
      { label: `New period from ${when}`, icon: 'chart-gantt', run: () => onperiod(on) },
    ];
    if (exact) list.push({ label: `Make ${when} today`, icon: 'calendar-days', run: () => void app.setToday(at) });
    showMenu(e, list);
  }

  const color = (id: string) => app.typeById.get(id)?.color;
  const tip = (it: Entry) => `${it.page.title}: ${fmtLong(cal, it.start)}${it.end ? ` to ${fmtLong(cal, it.end)}, ${fmtSpan(cal, it.start, it.end)}` : ''}`;
  const eraTip = (it: Era) => it.open ? `${it.page.title}: from ${fmtLong(cal, it.start)}` : tip(it);
  const part = (n: number) => ((n - range.lo) / days) * 100;
</script>

<div class="line">
  <div class="view">
    <Scenery x={-moved.x} y={-moved.y} />
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="scroll" bind:clientWidth={width} bind:this={scroller} onwheel={onWheel} onpointerdown={grab} oncontextmenu={options} onscroll={(e) => (moved = { x: e.currentTarget.scrollLeft, y: e.currentTarget.scrollTop })}>
      <div class="canvas" style:width={`${x(range.hi)}px`} style:height={`${height}px`}>
        {#each eras as it, i (it.page.id)}
          <div class="age" class:odd={i % 2 === 1} style:left={`${x(it.s)}px`} style:width={`${x(it.e + 1) - x(it.s)}px`}></div>
        {/each}
        {#each marks as t (t.at)}<div class="tick" class:major={t.major} style:left={`${x(t.at)}px`}></div>{/each}
        <div class="ruler">
          {#each marks as t (t.at)}<span class:major={t.major} style:left={`${x(t.at) + EDGE}px`}>{t.label}</span>{/each}
        </div>
        <div class="today-line" style:left={`${x(today)}px`}><span>Today</span></div>
        {#each eras as it, i (it.page.id)}
          <button class="era" class:odd={i % 2 === 1} class:open={it.open} data-preview={it.page.id} title={eraTip(it)}
            style:left={`${x(it.s)}px`} style:width={`${Math.max(8, x(it.e + 1) - x(it.s))}px`} style:top={`${TOP + it.row * 30}px`}
            onclick={(e) => app.openPage(it.page.id, e)} oncontextmenu={(e) => showMenu(e, [{ label: 'Zoom to this age', icon: 'search', run: () => show(it.s, it.e) }, { sep: true }, ...pageMenu(it.page.id)])}>
            <span>{it.page.title}</span>
          </button>
        {/each}
        {#each rows as row (row.id)}
          <div class="row" style:top={`${row.top}px`}><span>{row.name}</span></div>
          {#each row.spots as sp (sp.type === 'many' ? 'm' + sp.items[0].page.id : sp.it.page.id + sp.it.s)}
            {@const top = `${row.top + 24 + sp.lane * LANE}px`}
            {#if sp.type === 'many'}
              {@const last = sp.items[sp.items.length - 1]}
              <button class="many" style:left={`${sp.left}px`} style:top={top} style:--c={color(row.id)} title={sp.items.map((i) => i.page.title).join('\n')} onclick={() => show(sp.items[0].s, last.s)}>
                <span class="dot"></span><span class="ttl">{sp.items.length} {row.name.toLowerCase()}</span>
              </button>
            {:else}
              <button class="item" class:period={sp.bar > 0} class:inside={sp.inside} data-preview={sp.it.page.id} title={tip(sp.it)}
                style:left={`${sp.left}px`} style:top={top} style:--c={color(sp.it.page.type_id)} style:--w={`${sp.bar}px`}
                onclick={(e) => app.openPage(sp.it.page.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(sp.it.page.id))}>
                {#if sp.bar > 0}<span class="bar"></span>{:else}<span class="dot"></span>{/if}
                <span class="ttl">{sp.it.page.title}</span>
              </button>
            {/if}
          {/each}
        {/each}
      </div>
    </div>
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="overview" title="All of history. Drag to move through it." onpointerdown={jump}>
    {#each eras as it, i (it.page.id)}<i class="o-era" class:odd={i % 2 === 1} style:left={`${part(it.s)}%`} style:width={`${part(it.e) - part(it.s)}%`}></i>{/each}
    {#each items as it (it.page.id)}<i class="o-mark" style:left={`${part(it.s)}%`} style:width={it.e > it.s ? `${part(it.e) - part(it.s)}%` : undefined} style:--c={color(it.page.type_id)}></i>{/each}
    <i class="o-today" style:left={`${part(today)}%`}></i>
    {#if zoom > 1.01}<i class="window" style:left={`${Math.max(0, part(seen.from))}%`} style:width={`${Math.min(100, part(seen.to)) - Math.max(0, part(seen.from))}%`}></i>{/if}
  </div>
</div>

<style>
  .line{flex:1;min-height:260px;display:flex;flex-direction:column;border:1px solid var(--line-strong);border-radius:var(--radius);overflow:hidden}
  .view{flex:1;position:relative;min-height:0}
  .scroll{position:absolute;inset:0;overflow:auto;cursor:grab;scrollbar-width:none}
  .scroll::-webkit-scrollbar{display:none}
  .scroll:active{cursor:grabbing}
  .canvas{position:relative;min-height:100%;margin:0 20px}
  .age{position:absolute;top:0;bottom:0;background:color-mix(in srgb,var(--brass) 16%,transparent);border-left:1px solid color-mix(in srgb,var(--on-art) 55%,transparent)}
  .age.odd{background:color-mix(in srgb,var(--accent) 16%,transparent)}
  .tick{position:absolute;top:0;bottom:0;border-left:1px solid color-mix(in srgb,var(--on-art) 14%,transparent)}
  .tick.major{border-color:color-mix(in srgb,var(--on-art) 32%,transparent)}
  .ruler{position:sticky;top:0;z-index:4;height:32px;margin:0 -20px;overflow:hidden;background:var(--bg-raised);border-bottom:1px solid var(--line-strong)}
  .ruler span{position:absolute;padding:8px 6px;font-size:11px;color:var(--ink-2);white-space:nowrap}
  .ruler .major{font-weight:600;color:var(--ink)}
  .today-line{position:absolute;top:0;bottom:0;border-left:2px solid var(--accent);z-index:1}
  .today-line span{position:absolute;bottom:6px;left:0;padding:2px 7px;font-size:11px;color:var(--accent-ink);background:var(--accent)}
  .era{position:absolute;z-index:3;height:26px;padding:0;text-align:left;background:color-mix(in srgb,var(--brass) 34%,var(--bg-raised));border:1px solid color-mix(in srgb,var(--brass) 70%,var(--ink));color:var(--ink);font:600 14px var(--font-display);overflow:clip}
  .era.odd{background:color-mix(in srgb,var(--accent) 24%,var(--bg-raised));border-color:color-mix(in srgb,var(--accent) 70%,var(--ink))}
  .era.open{border-right-style:dashed}
  .era span{position:sticky;left:8px;padding:0 9px;white-space:nowrap}
  .row{position:absolute;left:0;right:0;height:20px;pointer-events:none}
  .row span{position:sticky;left:12px;display:inline-block;font:600 13.5px/20px var(--font-display);color:var(--on-art);text-shadow:0 1px 3px #000,0 0 2px #000}
  .item,.many{position:absolute;z-index:2;display:flex;align-items:center;gap:5px;height:26px;padding:0;white-space:nowrap;color:var(--ink);font-size:12.5px}
  .item:hover,.many:hover{z-index:3}
  .dot{width:11px;height:11px;margin-left:-5px;border-radius:50%;background:var(--c,var(--accent));box-shadow:0 0 0 2px rgba(0,0,0,.45);flex:none}
  .ttl{max-width:225px;overflow:hidden;text-overflow:ellipsis;padding:3px 7px;background:var(--bg-raised);border:1px solid var(--line);border-radius:var(--radius-sm)}
  .item:hover .ttl,.many:hover .ttl{border-color:var(--accent)}
  .many .ttl{font-weight:600}
  .many .dot{box-shadow:0 0 0 2px rgba(0,0,0,.45),0 0 0 5px color-mix(in srgb,var(--c,var(--accent)) 55%,transparent)}
  .bar{width:var(--w);height:22px;flex:none;border-radius:4px;background:color-mix(in srgb,var(--c,var(--accent)) 62%,var(--bg-raised));border:1px solid color-mix(in srgb,var(--c,var(--accent)) 65%,#000)}
  .item.inside{width:var(--w)}
  .item.inside .bar{position:absolute;left:0}
  /* The name stays in sight while any of the period does. */
  .item.inside .ttl{position:sticky;left:5px;margin-left:5px;flex:none;padding:1px 7px}
  .overview{position:relative;height:34px;flex:none;background:var(--bg-raised);border-top:1px solid var(--line-strong);cursor:ew-resize;touch-action:none;overflow:hidden}
  .overview i{position:absolute;pointer-events:none}
  .o-era{top:0;bottom:0;background:color-mix(in srgb,var(--brass) 30%,transparent)}
  .o-era.odd{background:color-mix(in srgb,var(--accent) 20%,transparent)}
  .o-mark{top:11px;height:12px;min-width:3px;background:var(--c,var(--accent));opacity:.85}
  .o-today{top:0;bottom:0;width:2px;background:var(--accent)}
  .window{top:0;bottom:0;min-width:10px;border:2px solid var(--ink);background:color-mix(in srgb,var(--ink) 10%,transparent);border-radius:3px}
</style>
