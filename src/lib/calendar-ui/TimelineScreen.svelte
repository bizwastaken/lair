<script lang="ts">
  // The world's timeline: every page with an in-world date (fc-date), with
  // periods for pages that also have an end date (fc-end). Chronicle, a
  // zoomable line, and Years / Months / Days calendar views.
  import { flushSync } from 'svelte';
  import { app } from '../store.svelte';
  import { absDay, addDays, monthDays, daysPerYear, fmtIso, fmtLong, fromAbs, sameDay, yearLabel, type GDate } from '../calendar';
  import MonthGrid from './MonthGrid.svelte';
  import Icon from '../components/Icon.svelte';
  import Scenery from '../components/Scenery.svelte';
  import {readTable} from '../../modules/vtt/tablePrefs';

  type Mode = 'chronicle' | 'line' | 'years' | 'months' | 'days';
  let mode = $state<Mode>('chronicle');
  let chronicle=$state<HTMLDivElement>();
  let query=$state('');
  const needle=$derived(query.trim().toLowerCase());
  const cal = $derived(app.calendar);
  let cursor = $state<{ year: number; month: number }>({ year: app.today.year, month: app.today.month });
  let selected = $state<GDate | null>(null);
  let hidden = $state<Set<string>>(new Set());

  const items = $derived(
    app.dated
      .filter((d) => !hidden.has(d.page.type_id) && (!needle || (d.page.title+' '+d.page.summary).toLowerCase().includes(needle)))
      .map((d) => {
        const s = absDay(cal, d.start);
        return { ...d, s, e: d.end ? Math.max(s, absDay(cal, d.end)) : s };
      })
      .sort((a, b) => a.s - b.s || b.e - a.e),
  );
  const usedTypes = $derived([...new Set(app.dated.map((d) => d.page.type_id))].map((id) => app.typeById.get(id)).filter((t) => !!t));
  const todayAbs = $derived(absDay(cal, app.today));
  const color = (typeId: string) => app.typeById.get(typeId)?.color;

  function toggle(id: string) {
    const next = new Set(hidden);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    hidden = next;
  }

  // ----- navigation -----
  function step(n: number) {
    if (mode === 'months') cursor = { ...cursor, year: cursor.year + n };
    else if (mode === 'years') cursor = { ...cursor, year: cursor.year + n * 24 };
    else {
      let { year, month } = cursor;
      month += n;
      while (month < 0) (month += cal.months.length), year--;
      while (month >= cal.months.length) (month -= cal.months.length), year++;
      cursor = { year, month };
    }
  }
  function toToday() {
    cursor = { year: app.today.year, month: app.today.month };
    selected = null;
    if (mode === 'line') scrollToAbs(todayAbs);
    if(mode==='chronicle')chronicle?.querySelector('.present')?.scrollIntoView({block:'center'});
  }
  const yearsFrom = $derived(cursor.year - 11);
  const navLabel = $derived(
    mode === 'months'
      ? yearLabel(cal, cursor.year)
      : mode === 'years'
        ? `${yearLabel(cal, yearsFrom)} to ${yearLabel(cal, yearsFrom + 23)}`
        : `${cal.months[cursor.month]?.name ?? ''} ${yearLabel(cal, cursor.year)}`,
  );

  // ----- years / months -----
  const dpy = $derived(daysPerYear(cal));
  function inRange(from: number, to: number) {
    return items.filter((i) => i.s <= to && i.e >= from);
  }
  const yearStart = (y: number) => absDay(cal, { year: y, month: 0, day: 1 });
  const monthStart = (y: number, m: number) => absDay(cal, { year: y, month: m, day: 1 });

  // ----- line -----
  let width = $state(900);
  let zoom = $state(1);
  let scroller = $state<HTMLDivElement>();
  let moved = $state({ x: 0, y: 0 });
  const EDGE = 20;
  const range = $derived.by(() => {
    const lo = Math.min(todayAbs, ...items.map((i) => i.s));
    const hi = Math.max(todayAbs, ...items.map((i) => i.e));
    const pad = Math.max(10, Math.round((hi - lo) * 0.06));
    return { lo: lo - pad, hi: hi + pad };
  });
  const ppd = $derived(Math.max(0.0005, ((width - 40) / Math.max(1, range.hi - range.lo)) * zoom));
  const x = (n: number) => (n - range.lo) * ppd;
  const LANE = 48;
  const lanes = $derived.by(() => {
    const ends: number[] = [];
    return items.map((it) => {
      const left = x(it.s);
      const right = Math.max(x(it.e + 1), left + 210);
      let lane = ends.findIndex((end) => end < left - 6);
      if (lane < 0) lane = ends.push(right) - 1;
      else ends[lane] = right;
      return { ...it, left, barW: it.e > it.s ? Math.max(6, x(it.e + 1) - left) : 0, lane };
    });
  });
  const laneCount = $derived(Math.max(1, ...lanes.map((l) => l.lane + 1)));
  const ticks = $derived.by(() => {
    const out: { x: number; label: string; major: boolean }[] = [];
    const y0 = fromAbs(cal, range.lo).year;
    const y1 = fromAbs(cal, range.hi).year + 1;
    const yearPx = dpy * ppd;
    if (yearPx * 1 < 900 || cal.months.length === 0) {
      const every = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000].find((n) => n * yearPx >= 70) ?? 1000;
      for (let y = Math.ceil(y0 / every) * every; y <= y1; y += every) out.push({ x: x(yearStart(y)), label: yearLabel(cal, y), major: true });
    } else {
      for (let y = y0; y <= y1; y++)
        cal.months.forEach((m, i) => {
          out.push({ x: x(monthStart(y, i)), label: i === 0 ? `${m.name} ${yearLabel(cal, y)}` : m.name, major: i === 0 });
        });
    }
    return out.filter((t) => t.x >= -50 && t.x <= x(range.hi) + 50);
  });
  function scrollToAbs(n: number) {
    scroller?.scrollTo({ left: Math.max(0, x(n) + EDGE - width / 2), behavior: 'smooth' });
  }
  /** Zoom, keeping the day at `px` from the left where it is. */
  function zoomBy(times: number, px = width / 2) {
    if (!scroller) return;
    const at = range.lo + (scroller.scrollLeft + px - EDGE) / ppd;
    zoom = Math.min(4000, Math.max(1, zoom * times));
    flushSync();
    scroller.scrollLeft = x(at) + EDGE - px;
  }
  // The line moves like the battlemap: scroll to zoom where the pointer is, drag to move.
  function onWheel(e: WheelEvent) {
    e.preventDefault();
    if (e.deltaY) zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022) * readTable(app.settings.vttV1).zoomSpeed / 100), e.clientX - scroller!.getBoundingClientRect().left);
  }
  function grab(e: PointerEvent) {
    const el = scroller, r = el?.getBoundingClientRect();
    // Leave the scrollbars and the entries to themselves.
    if (!el || !r || e.button !== 0 || (e.target as HTMLElement).closest('button') || e.clientX - r.left > el.clientWidth || e.clientY - r.top > el.clientHeight) return;
    e.preventDefault();
    const sx = e.clientX + el.scrollLeft, sy = e.clientY + el.scrollTop;
    const move = (ev: PointerEvent) => { el.scrollLeft = sx - ev.clientX; el.scrollTop = sy - ev.clientY; };
    const up = () => (window.removeEventListener('pointermove', move), window.removeEventListener('pointerup', up));
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  // ----- create -----
  const eventType = $derived(app.typeById.has('event') ? 'event' : (app.types[0]?.id ?? 'lore'));
  function newEvent(on: GDate = selected ?? app.today) {
    app.newPage(eventType, '', { props: { 'fc-date': fmtIso(on) } });
  }
  function newPeriod() {
    const from = selected ?? app.today;
    app.newPage(eventType, 'New period', { subtype: 'Era', props: { 'fc-date': fmtIso(from), 'fc-end': fmtIso(addDays(cal, from, yearStart(from.year+1)-yearStart(from.year))) } });
  }
  const dayItems = $derived(selected ? inRange(absDay(cal, selected), absDay(cal, selected)) : []);
</script>

<div class="timeline fade-in">
  <header class="top">
    <div class="heading">
      <h1 class="display">Timeline</h1>
      <span class="muted">{cal.name} · today is {fmtLong(cal, app.today)}</span>
    </div>
    <div class="actions">
      <button class="btn" onclick={() => newEvent()}><Icon name="plus" size={14} /> Event</button>
      <button class="btn" onclick={newPeriod}><Icon name="chart-gantt" size={14} /> Period</button>
      <button class="btn icon" title="Calendar settings" onclick={() => app.go({ name: 'settings', tab: 'calendar' })}><Icon name="settings" size={14} /></button>
    </div>
  </header>

  <div class="controls glass">
    <div class="seg">
      {#each [['chronicle','Chronicle'], ['line', 'Line'], ['years', 'Years'], ['months', 'Months'], ['days', 'Days']] as [m, label]}
        <button class:on={mode === m} onclick={() => {mode=m as Mode;query="";if(mode!=="days")selected=null}}>{label}</button>
      {/each}
    </div>
    {#if mode==='chronicle'}
      <input class="input find" placeholder="Search the chronicle" bind:value={query}/>
    {:else if mode !== 'line'}
      <div class="nav">
        <button class="btn icon small ghost" onclick={() => step(-1)}><Icon name="chevron-left" size={15} /></button>
        <span class="nav-label">{navLabel}</span>
        <button class="btn icon small ghost" onclick={() => step(1)}><Icon name="chevron-right" size={15} /></button>
      </div>
    {:else}
      <div class="nav">
        <button class="btn icon small ghost" title="Zoom out" onclick={() => zoomBy(1 / 1.6)}>−</button>
        <span class="muted small">Scroll to zoom, drag to move</span>
        <button class="btn icon small ghost" title="Zoom in" onclick={() => zoomBy(1.6)}>+</button>
      </div>
    {/if}
    <button class="btn small" onclick={toToday}>Today</button>
    <div class="filters">
      {#each usedTypes as t (t.id)}
        <button class="chip" class:off={hidden.has(t.id)} style:--c={t.color} onclick={() => toggle(t.id)}>
          <i></i>{t.plural}
        </button>
      {/each}
    </div>
  </div>

  {#if !app.dated.length}
    <div class="empty glass">
      <Icon name="calendar-days" size={28} stroke={1.3} />
      <h2 class="display">Nothing on the timeline yet</h2>
      <p class="muted">Pages show up here when they have an in-world date. Events, sessions and quests have a date field; events can also have an end date to become a period, like a war or a reign.</p>
      <button class="btn primary" onclick={() => newEvent()}><Icon name="plus" size={14} /> Add an event today</button>
    </div>
  {:else if !items.length}
    <div class="empty glass"><h2>No matching entries</h2><button class="btn" onclick={()=>{hidden=new Set();query=''}}>Reset filters</button></div>
  {:else if mode==='chronicle'}
    <div class="chronicle" bind:this={chronicle}>
      {#each items as it,i (it.page.id)}
        {@const t=app.typeById.get(it.page.type_id)}
        {#if it.s>=todayAbs && (!i||items[i-1].s<todayAbs)}
          <div class="present">Today · {fmtLong(cal,app.today)}</div>
        {/if}
        {#if !i || items[i-1].start.year!==it.start.year}
          <h2>{yearLabel(cal,it.start.year)}</h2>
        {/if}
        <div class="entry" style:--tone={t?.color||'var(--accent)'}>
          <button class="when" title="Show in calendar" onclick={()=>{cursor={year:it.start.year,month:it.start.month};selected=it.start;mode='days'}}>
            {fmtLong(cal,it.start)}
            {#if it.end}<small>to {fmtLong(cal,it.end)}</small>{/if}
          </button>
          <span class="seal"><Icon name={t?.icon||'scroll-text'} size={16}/></span>
          <button class="record" onclick={()=>app.go({name:'page',id:it.page.id})}>
            <small>{it.page.subtype||t?.name||'Page'}{#if it.e>it.s} · {it.e-it.s+1} days{/if}
              {#if it.s<=todayAbs && it.e>=todayAbs} · {it.e===it.s?'Today':'Ongoing'}{/if}
            </small>
            <strong>{it.page.title}</strong>
            {#if it.page.summary}<span>{it.page.summary}</span>{/if}
          </button>
        </div>
      {/each}
      {#if items[items.length-1].s<todayAbs}<div class="present">Today · {fmtLong(cal,app.today)}</div>{/if}
    </div>
  {:else if mode === 'line'}
    <div class="line">
    <Scenery x={-moved.x} y={-moved.y} />
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="scroll" bind:clientWidth={width} bind:this={scroller} onwheel={onWheel} onpointerdown={grab} onscroll={(e) => (moved = { x: e.currentTarget.scrollLeft, y: e.currentTarget.scrollTop })}>
      <div class="canvas" style:width={`${x(range.hi) + 220}px`} style:height={`${laneCount * LANE + 70}px`}>
        {#each ticks as t}
          <div class="tick" class:major={t.major} style:left={`${t.x}px`}></div>
        {/each}
        <div class="ruler">
          {#each ticks as t}<span class:major={t.major} style:left={`${t.x + EDGE}px`}>{t.label}</span>{/each}
        </div>
        <div class="today-line" style:left={`${x(todayAbs)}px`}><span>Today</span></div>
        {#each lanes as it (it.page.id)}
          <button
            class="item"
            class:period={it.barW > 0}
            style:left={`${it.left}px`}
            style:top={`${44 + it.lane * LANE}px`}
            style:--c={color(it.page.type_id)}
            style:--w={`${it.barW}px`}
            title={`${it.page.title}: ${fmtLong(cal, it.start)}${it.end ? ` to ${fmtLong(cal, it.end)}` : ''}`}
            onclick={() => app.go({ name: 'page', id: it.page.id })}
          >
            {#if it.barW > 0}<span class="bar"></span>{:else}<span class="dot"></span>{/if}
            <span class="ttl">{it.page.title}</span>
          </button>
        {/each}
      </div>
    </div>
    </div>
  {:else if mode === 'years'}
    <div class="cards years">
      {#each { length: 24 } as _, i}
        {@const y = yearsFrom + i}
        {@const evs = inRange(yearStart(y), yearStart(y+1)-1)}
        <button class="card glass" class:now={y === app.today.year} class:dim={!evs.length} onclick={() => ((cursor = { year: y, month: 0 }), (mode = 'months'))}>
          <div class="card-head"><strong>{yearLabel(cal, y)}</strong>{#if evs.length}<span class="count">{evs.length}</span>{/if}</div>
          {#each evs.slice(0, 4) as e (e.page.id)}<div class="mini" style:--c={color(e.page.type_id)}>{e.page.title}</div>{/each}
          {#if evs.length > 4}<div class="muted small">and {evs.length - 4} more</div>{/if}
        </button>
      {/each}
    </div>
  {:else if mode === 'months'}
    <div class="cards months">
      {#each cal.months as m, i}
        {@const from = monthStart(cursor.year, i)}
        {@const evs = inRange(from, from+monthDays(cal,cursor.year,i)-1)}
        <button class="card glass" class:now={cursor.year === app.today.year && i === app.today.month} class:dim={!evs.length} onclick={() => ((cursor = { year: cursor.year, month: i }), (mode = 'days'))}>
          <div class="card-head"><strong>{m.name}</strong>{#if evs.length}<span class="count">{evs.length}</span>{/if}</div>
          {#each evs.slice(0, 5) as e (e.page.id)}
            <div class="mini" style:--c={color(e.page.type_id)}><span class="d">{e.s >= from ? fromAbs(cal, e.s).day : '…'}</span>{e.page.title}</div>
          {/each}
          {#if evs.length > 5}<div class="muted small">and {evs.length - 5} more</div>{/if}
        </button>
      {/each}
    </div>
  {:else}
    <div class="days">
      <div class="glass month-wrap"><MonthGrid year={cursor.year} month={cursor.month} chips bind:selected /></div>
      <aside class="glass day-side">
        {#if selected}
          <h3 class="display">{fmtLong(cal, selected)}</h3>
          {#each dayItems as e (e.page.id)}
            <button class="ev" style:--c={color(e.page.type_id)} onclick={() => app.go({ name: 'page', id: e.page.id })}>{e.page.title}</button>
          {:else}
            <p class="muted">Nothing on this day.</p>
          {/each}
          <div class="side-actions">
            <button class="btn small" onclick={() => newEvent(selected!)}><Icon name="plus" size={13} /> Event</button>
            {#if !sameDay(selected, app.today)}<button class="btn small ghost" onclick={() => app.setToday(selected!)}>Make today</button>{/if}
          </div>
        {:else}
          <p class="muted">Pick a day to see what happened, add an event, or move today.</p>
        {/if}
      </aside>
    </div>
  {/if}
</div>

<style>
  .timeline {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 28px 32px 40px;
    height: 100%;
    min-height: 0;
  }
  .top {
    padding-bottom:14px;border-bottom:1px solid var(--line-strong);
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 16px;
  }
  h1 {
    font-size: 38px;
    margin: 0;
    line-height: 1;
  }
  .heading .muted {
    font-size: 13px;
  }
  .actions {
    display: flex;
    gap: 8px;
  }
  .controls {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 10px;
    border-radius: var(--radius);
    flex-wrap: wrap;
  }
  .seg {
    display: flex;
    background: var(--bg-input);
    border-radius: 9px;
    padding: 3px;
  }
  .seg button {
    padding: 4px 12px;
    border-radius: 7px;
    font-size: 12.5px;
    color: var(--ink-3);
  }
  .seg button.on {
    background: color-mix(in srgb, var(--ink) 10%, transparent);
    color: var(--ink);
  }
  .nav {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .nav-label {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    min-width: 150px;
    text-align: center;
  }
  .small {
    font-size: 12px;
  }
  .filters {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-left: auto;
  }
  .chip {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    padding: 3px 10px;
    border-radius: 99px;
    border: 1px solid var(--line);
    color: var(--ink-2);
  }
  .chip i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--c, var(--accent));
  }
  .chip.off {
    opacity: 0.4;
  }
  .empty {
    border-radius: var(--radius);
    padding: 50px;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    max-width: 560px;
    margin: 30px auto;
  }
  .empty h2 {
    margin: 4px 0 0;
  }

  .line {
    flex: 1;
    min-height: 260px;
    border-radius: var(--radius);
    border: 1px solid var(--line-strong);
    overflow: hidden;
    position: relative;
  }
  .scroll {
    position: absolute;
    inset: 0;
    overflow: auto;
    cursor: grab;
  }
  .scroll:active {
    cursor: grabbing;
  }
  .canvas {
    position: relative;
    min-height: 100%;
    margin: 0 20px;
  }
  .tick {
    position: absolute;
    top: 0;
    bottom: 0;
    border-left: 1px dashed color-mix(in srgb, var(--on-art) 35%, transparent);
  }
  .tick.major {
    border-left: 1px solid color-mix(in srgb, var(--on-art) 45%, transparent);
  }
  .ruler {
    position: sticky;
    top: 0;
    z-index: 3;
    height: 32px;
    margin: 0 -20px;
    overflow: hidden;
    background: var(--bg-raised);
    border-bottom: 1px solid var(--line-strong);
  }
  .ruler span {
    position: absolute;
    font-size: 11px;
    color: var(--ink-3);
    padding: 8px 6px;
    white-space: nowrap;
  }
  .ruler .major {
    color: var(--ink-2);
    font-weight: 600;
  }
  .today-line {
    position: absolute;
    top: 0;
    bottom: 0;
    border-left: 3px solid var(--accent);
    z-index: 1;
  }
  .today-line span {
    position: absolute;
    bottom: 6px;
    left: 0;
    padding: 3px 7px;
    font-size: 10.5px;
    color: var(--accent-ink);
    background: var(--accent);
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .item {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 6px;
    height: 34px;
    white-space: nowrap;
    color: var(--ink);
    font-size: 12.5px;
    z-index: 2;
    cursor: pointer;
  }
  .item .dot {
    width: 11px;
    height: 11px;
    margin-left: -5px;
    border-radius: 50%;
    background: var(--c, var(--accent));
    box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.35);
    flex: none;
  }
  /* The name stays in sight while any of the period does. */
  .item.period {
    width: var(--w);
  }
  .item.period .bar {
    position: absolute;
    left: 0;
    width: var(--w);
    height: 100%;
    border-radius: 6px;
    background: color-mix(in srgb, var(--c, var(--accent)) 55%, var(--bg-raised));
    border: 1px solid color-mix(in srgb, var(--c, var(--accent)) 70%, #000);
  }
  .item.period .ttl {
    position: relative;
    padding-left: 9px;
  }
  .item:hover .ttl {
    text-decoration: underline;
  }

  .cards {
    display: grid;
    gap: 10px;
    overflow: auto;
  }
  .years {
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  }
  .months {
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  }
  .card {
    border-radius: var(--radius);
    padding: 12px 14px;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-height: 120px;
    color: var(--ink);
    cursor: pointer;
    border: 1px solid var(--line);
  }
  .card:hover {
    border-color: var(--line-strong);
  }
  .card.now {
    border-color: var(--accent);
  }
  .card.dim {
    opacity: 0.6;
  }
  .card-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-family: var(--font-display);
    font-size: 18px;
  }
  .count {
    font-family: var(--font-ui);
    font-size: 11px;
    color: var(--accent);
  }
  .mini {
    font-size: 12px;
    border-left: 2px solid var(--c, var(--accent));
    padding-left: 7px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .mini .d {
    color: var(--ink-3);
    margin-right: 6px;
    font-variant-numeric: tabular-nums;
  }
  .days {
    display: grid;
    grid-template-columns: 1fr 260px;
    gap: 12px;
    overflow: auto;
  }
  .month-wrap,
  .day-side {
    border-radius: var(--radius);
    padding: 12px;
  }
  .day-side h3 {
    margin: 0 0 10px;
    font-size: 20px;
  }
  .ev {
    display: block;
    width: 100%;
    text-align: left;
    border-left: 2px solid var(--c, var(--accent));
    padding: 4px 8px;
    margin-bottom: 4px;
    color: var(--ink);
  }
  .ev:hover {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .side-actions {
    display: flex;
    gap: 6px;
    margin-top: 10px;
    flex-wrap: wrap;
  }

  .find{max-width:210px;flex:1;min-width:150px}
  .seg button.on{background:var(--accent);color:var(--accent-ink,var(--on-art))}
  .chronicle{overflow:auto;min-height:0;padding:0 max(12px,calc(50% - 470px)) 50px;flex:1;--date:clamp(112px,18%,200px)}
  .chronicle h2{margin:24px 0 8px;padding-left:calc(var(--date) + 14px);font:600 28px var(--font-display);color:var(--accent)}
  .present{display:flex;align-items:center;gap:12px;color:var(--accent);font-size:12px;font-weight:600;letter-spacing:.06em;margin:14px 0}
  .present::before,.present::after{content:'';height:1px;background:var(--line-strong);flex:1}
  .entry{display:grid;grid-template-columns:var(--date) 56px minmax(0,1fr);align-items:center;position:relative;padding:7px 0}
  .entry::before{content:'';position:absolute;left:calc(var(--date) + 27px);top:0;bottom:0;border-left:2px solid var(--line-strong)}
  .when{color:var(--ink-2);text-align:right;font:500 16px/1.3 var(--font-display)}
  .when:hover{color:var(--accent)}
  .seal{position:relative;display:grid;place-items:center;justify-self:center;width:34px;height:34px;border-radius:50%;border:2px solid var(--tone);background:var(--bg-note);color:var(--ink)}
  .record{background:var(--bg-raised);padding:13px 18px;text-align:left;border:1px solid var(--line);border-left:3px solid var(--tone);color:var(--ink);overflow-wrap:anywhere}
  .record:hover{border-color:var(--accent)}
  .record strong{display:block;font:550 22px/1.16 var(--font-display);margin-top:5px}
  .entry small{display:block;font:600 10px/1.4 var(--font-ui);color:var(--ink-2);letter-spacing:.08em;text-transform:uppercase}
  .record span{display:-webkit-box;line-clamp:2;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;color:var(--ink-2);margin-top:4px}
  .item .ttl{position:relative;background:var(--bg-raised);max-width:185px;overflow:hidden;text-overflow:ellipsis;padding:4px 7px;border:1px solid var(--line);border-radius:var(--radius-sm)}
  .item.period .ttl{position:sticky;left:5px;margin-left:5px;flex:none}
  @media(max-width:1100px){.timeline{padding:16px}.top{align-items:center}.actions{flex-wrap:wrap}}
</style>
