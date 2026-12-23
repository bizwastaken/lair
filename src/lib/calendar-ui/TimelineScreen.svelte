<script lang="ts">
  // The world's timeline: every page with an in-world date (fc-date), with
  // periods for pages that also have an end date (fc-end). Chronicle, a
  // zoomable line, and Years / Months / Days calendar views.
  import { app } from '../store.svelte';
  import { absDay, addDays, monthDays, fmtIso, fmtLong, fromAbs, sameDay, yearLabel, type GDate } from '../calendar';
  import MonthGrid from './MonthGrid.svelte';
  import Icon from '../components/Icon.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import type { PageSummary } from '../types';
  import ChronicleView from './ChronicleView.svelte';
  import LineView from './LineView.svelte';
  import { entries, splitEras } from './timeline';

  type Mode = 'chronicle' | 'line' | 'years' | 'months' | 'days';
  let mode = $state<Mode>('chronicle');
  let chronicle=$state<ChronicleView>();
  let line=$state<LineView>();
  let span=$state('');
  let query=$state('');
  const needle=$derived(query.trim().toLowerCase());
  const cal = $derived(app.calendar);
  let cursor = $state<{ year: number; month: number }>({ year: app.today.year, month: app.today.month });
  let selected = $state<GDate | null>(null);
  let hidden = $state<Set<string>>(new Set());

  const wanted = (p: { type_id: string; title: string; summary: string }) => !hidden.has(p.type_id) && (!needle || (p.title+' '+p.summary).toLowerCase().includes(needle));
  const items = $derived(entries(cal, app.dated.filter((d) => wanted(d.page))));
  const ages = $derived(splitEras(items, absDay(cal, app.today)));
  const usedTypes = $derived([...new Set([...app.dated, ...app.yearly].map((d) => d.page.type_id))].map((id) => app.typeById.get(id)).filter((t) => !!t));
  /** The month and day views also show what comes round every year. */
  const inYear = (year: number) => entries(cal, app.datedIn(year).filter((d) => wanted(d.page)));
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
    line?.goToday();
    chronicle?.goToday();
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
  function inRange(from: number, to: number, list = items) {
    return list.filter((i) => i.s <= to && i.e >= from);
  }
  const yearStart = (y: number) => absDay(cal, { year: y, month: 0, day: 1 });
  const monthStart = (y: number, m: number) => absDay(cal, { year: y, month: m, day: 1 });

  // ----- create -----
  const eventType = $derived(app.typeById.has('event') ? 'event' : (app.types[0]?.id ?? 'lore'));
  function newEvent(on: GDate = selected ?? app.today) {
    app.newPage(eventType, '', { props: { 'fc-date': fmtIso(on) } });
  }
  function newPeriod(from: GDate = selected ?? app.today) {
    app.newPage(eventType, 'New period', { subtype: 'Era', props: { 'fc-date': fmtIso(from), 'fc-end': fmtIso(addDays(cal, from, yearStart(from.year+1)-yearStart(from.year))) } });
  }
  const dayItems = $derived(selected ? inRange(absDay(cal, selected), absDay(cal, selected), inYear(selected.year)) : []);
  /** For a year or a month: add to it, or open something in it. */
  function cardMenu(e: MouseEvent, name: string, from: GDate, found: { page: PageSummary }[]) {
    showMenu(e, [
      { head: name, icon: 'calendar-days', hint: found.length ? String(found.length) : undefined },
      { label: 'New event here', icon: 'plus', run: () => newEvent(from) },
      ...(found.length ? [{ sep: true }] : []),
      ...found.slice(0, 12).map(({ page }) => ({ label: page.title, icon: app.typeById.get(page.type_id)?.icon, run: () => app.go({ name: 'page', id: page.id }) })),
    ]);
  }
</script>

<div class="timeline fade-in">
  <header class="top">
    <div class="heading">
      <h1 class="display">Timeline</h1>
      <span class="muted">{cal.name} · today is {fmtLong(cal, app.today)}</span>
    </div>
    <div class="actions">
      <button class="btn" onclick={() => newEvent()}><Icon name="plus" size={14} /> Event</button>
      <button class="btn" onclick={() => newPeriod()}><Icon name="chart-gantt" size={14} /> Period</button>
      <button class="btn icon" title="Calendar settings" onclick={() => app.go({ name: 'settings', tab: 'calendar' })}><Icon name="settings" size={14} /></button>
    </div>
  </header>

  <div class="controls glass">
    <div class="seg">
      {#each [['chronicle','Chronicle'], ['line', 'Line'], ['years', 'Years'], ['months', 'Months'], ['days', 'Days']] as [m, label]}
        <button class:on={mode === m} onclick={() => {mode=m as Mode;query="";if(mode!=="days")selected=null}}>{label}</button>
      {/each}
    </div>
    {#if mode==='chronicle'||mode==='line'}
      <input class="input find" placeholder="Search the timeline" bind:value={query}/>
    {:else}
      <div class="nav">
        <button class="btn icon small ghost" onclick={() => step(-1)}><Icon name="chevron-left" size={15} /></button>
        <span class="nav-label">{navLabel}</span>
        <button class="btn icon small ghost" onclick={() => step(1)}><Icon name="chevron-right" size={15} /></button>
      </div>
    {/if}
    {#if mode==='line'}
      <button class="btn small" onclick={() => line?.all()}>Show all</button>
    {/if}
    <button class="btn small" onclick={toToday}>Today</button>
    {#if mode==='line'}<span class="span">{span}</span>{/if}
    <div class="filters">
      {#each usedTypes as t (t.id)}
        <button class="chip" class:off={hidden.has(t.id)} style:--c={t.color} onclick={() => toggle(t.id)}>
          <i></i>{t.plural}
        </button>
      {/each}
    </div>
  </div>

  {#if !app.dated.length && !app.yearly.length}
    <div class="empty glass">
      <Icon name="calendar-days" size={28} stroke={1.3} />
      <h2 class="display">Nothing on the timeline yet</h2>
      <p class="muted">Pages show up here when they have an in-world date. Events, sessions and quests have a date field; events can also have an end date to become a period, like a war or a reign.</p>
      <button class="btn primary" onclick={() => newEvent()}><Icon name="plus" size={14} /> Add an event today</button>
    </div>
  {:else if !items.length && (needle || !app.yearly.length)}
    <div class="empty glass"><h2>No matching entries</h2><button class="btn" onclick={()=>{hidden=new Set();query=''}}>Reset filters</button></div>
  {:else if mode==='chronicle'}
    <ChronicleView bind:this={chronicle} items={ages.rest} eras={ages.eras} yearly={!needle} onday={(d) => { cursor={year:d.year,month:d.month}; selected=d; mode='days'; }} />
  {:else if mode === 'line'}
    <LineView bind:this={line} items={ages.rest} eras={ages.eras} yearly={!needle} onevent={newEvent} onperiod={newPeriod} onspan={(t) => (span = t)} />
  {:else if mode === 'years'}
    <div class="cards years">
      {#each { length: 24 } as _, i}
        {@const y = yearsFrom + i}
        {@const evs = inRange(yearStart(y), yearStart(y+1)-1)}
        <button class="card glass" class:now={y === app.today.year} class:dim={!evs.length} onclick={() => ((cursor = { year: y, month: 0 }), (mode = 'months'))} oncontextmenu={(e) => cardMenu(e, yearLabel(cal, y), { year: y, month: 0, day: 1 }, evs)}>
          <div class="card-head"><strong>{yearLabel(cal, y)}</strong>{#if evs.length}<span class="count">{evs.length}</span>{/if}</div>
          {#each evs.slice(0, 4) as e (e.page.id)}<div class="mini" style:--c={color(e.page.type_id)}>{e.page.title}</div>{/each}
          {#if evs.length > 4}<div class="muted small">and {evs.length - 4} more</div>{/if}
        </button>
      {/each}
    </div>
  {:else if mode === 'months'}
    {@const all = inYear(cursor.year)}
    <div class="cards months">
      {#each cal.months as m, i}
        {@const from = monthStart(cursor.year, i)}
        {@const evs = inRange(from, from+monthDays(cal,cursor.year,i)-1, all)}
        <button class="card glass" class:now={cursor.year === app.today.year && i === app.today.month} class:dim={!evs.length} onclick={() => ((cursor = { year: cursor.year, month: i }), (mode = 'days'))} oncontextmenu={(e) => cardMenu(e, m.name + ' ' + yearLabel(cal, cursor.year), { year: cursor.year, month: i, day: 1 }, evs)}>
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
            <button class="ev" data-about={e.page.id} style:--c={color(e.page.type_id)} onclick={() => app.go({ name: 'page', id: e.page.id })}>{e.page.title}</button>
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
  .span{font:600 15px var(--font-display);color:var(--ink-2)}
  /* A laptop is short: give the height to the timeline. */
  @media(max-height:820px){.timeline{padding:14px 20px 18px;gap:10px}.top{padding-bottom:8px;align-items:center}h1{font-size:26px}.heading{display:flex;align-items:baseline;gap:14px}}
  @media(max-width:1400px){.controls{gap:9px}.find{max-width:150px;min-width:110px}.nav-label{min-width:120px}}
  @media(max-width:1100px){.timeline{padding:16px}.top{align-items:center}.actions{flex-wrap:wrap}}
</style>
