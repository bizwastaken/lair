<script lang="ts">
  // Home dashboard calendar: the world calendar's current month, today, the
  // moon, and the dated pages (sessions, events, quests) on each day.
  import { app } from '../store.svelte';
  import { absDay, addDays, fmtIso, fmtLong, moonPhase, sameDay, weekday, yearLabel, type GDate } from '../calendar';
  import MonthGrid from '../calendar-ui/MonthGrid.svelte';
  import Icon from '../components/Icon.svelte';

  const cal = $derived(app.calendar);
  let view = $state<{ year: number; month: number } | null>(null);
  const shown = $derived(view ?? { year: app.today.year, month: app.today.month });
  let selected = $state<GDate | null>(null);
  const focus = $derived(selected ?? app.today);
  const moon = $derived(moonPhase(cal, focus));
  const onDay = $derived(
    app.dated.filter((d) => {
      const n = absDay(cal, focus);
      const s = absDay(cal, d.start);
      return d.end ? n >= s && n <= absDay(cal, d.end) : n === s;
    }),
  );

  function step(n: number) {
    let { year, month } = shown;
    month += n;
    while (month < 0) (month += cal.months.length), year--;
    while (month >= cal.months.length) (month -= cal.months.length), year++;
    view = { year, month };
  }

  function goToday() {
    view = null;
    selected = null;
  }

  async function advance(n: number) {
    await app.setToday(addDays(cal, app.today, n));
    view = null;
    selected = null;
  }

  function newEvent() {
    const typeId = app.typeById.has('event') ? 'event' : (app.types[0]?.id ?? 'lore');
    app.newPage(typeId, '', { props: { 'fc-date': fmtIso(focus) } });
  }
</script>

<div class="cal">
  <div class="bar">
    <button class="btn icon ghost" title="Previous month" onclick={() => step(-1)}><Icon name="chevron-left" size={15} /></button>
    <div class="title">
      <span class="month">{cal.months[shown.month]?.name}</span>
      <span class="year">{yearLabel(cal, shown.year)}</span>
    </div>
    <button class="btn icon ghost" title="Next month" onclick={() => step(1)}><Icon name="chevron-right" size={15} /></button>
  </div>

  <MonthGrid year={shown.year} month={shown.month} bind:selected />

  <div class="detail">
    <div class="when">
      <strong>{cal.weekdays[weekday(cal, focus)] ?? ''}, {fmtLong(cal, focus)}</strong>
      {#if sameDay(focus, app.today)}<span class="tag">Today</span>{/if}
    </div>
    {#if moon}<div class="muted small"><Icon name="moon" size={12} /> {moon.name}: {moon.phase}</div>{/if}
    {#each onDay as d (d.page.id)}
      {@const t = app.typeById.get(d.page.type_id)}
      <button class="ev" style:--c={t?.color} onclick={() => app.go({ name: 'page', id: d.page.id })}>
        <Icon name={t?.icon ?? 'file-text'} size={13} /> {d.page.title}
      </button>
    {/each}
    <div class="actions">
      {#if !sameDay(focus, app.today)}
        <button class="btn small" onclick={() => app.setToday(focus).then(goToday)}>Make today</button>
        <button class="btn small ghost" onclick={goToday}>Back to today</button>
      {:else}
        <button class="btn small" title="Move today forward one day" onclick={() => advance(1)}>Next day</button>
      {/if}
      <button class="btn small ghost" onclick={newEvent}><Icon name="plus" size={13} /> Event</button>
      <button class="btn small ghost" onclick={() => app.go({ name: 'timeline' })}><Icon name="chart-gantt" size={13} /> Timeline</button>
    </div>
  </div>
</div>

<style>
  /* Lighter grid on Home: plain numbers, like the vault calendar. */
  .cal :global(.day:not(:hover):not(.sel)) {
    background: none;
  }
  .cal :global(.day) {
    aspect-ratio: auto;
    height: 40px;
  }
  .cal {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .title {
    text-align: center;
    font-family: var(--font-display);
    line-height: 1.1;
  }
  .month {
    font-size: 20px;
    font-weight: 600;
    margin-right: 6px;
  }
  .year {
    color: var(--ink-3);
    font-size: 15px;
  }
  .detail {
    display: flex;
    flex-direction: column;
    gap: 6px;
    border-top: 1px solid var(--line);
    padding-top: 10px;
  }
  .when {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .tag {
    font-size: 10.5px;
    padding: 1px 7px;
    border-radius: 99px;
    background: var(--accent-soft);
    color: var(--accent);
  }
  .small {
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .ev {
    display: flex;
    align-items: center;
    gap: 7px;
    text-align: left;
    background: none;
    border: none;
    border-left: 2px solid var(--c, var(--accent));
    padding: 3px 8px;
    color: var(--ink);
    cursor: pointer;
    border-radius: 0 6px 6px 0;
  }
  .ev:hover {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 2px;
  }
</style>
