<script lang="ts">
  // The world calendar, laid out like Calendarium: its name, Week / Month / Year,
  // Today between the arrows, and a day view that opens when you click a day.
  // The Dashboard keeps the compact dot view even on a large monitor.
  import { app } from '../store.svelte';
  import { absDay, addDays, monthDays, weekOf, yearLabel, type GDate } from '../calendar';
  import { dayMarks } from '../calendar-ui/timeline';
  import { showMenu } from '../contextmenu.svelte';
  import MonthGrid from '../calendar-ui/MonthGrid.svelte';
  import DayView from '../calendar-ui/DayView.svelte';
  import Icon from '../components/Icon.svelte';

  let { dashboard = false }: { dashboard?: boolean } = $props();
  type Mode = 'week' | 'month' | 'year';
  const cal = $derived(app.calendar);
  const look = $derived({ mode: 'month' as Mode, weeks: false, moons: false, ...(app.settings.calendarView as object | undefined) });
  const set = (change: Partial<{ mode: Mode; weeks: boolean; moons: boolean }>) => app.setSetting('calendarView', { ...look, ...change });

  let at = $state<GDate | null>(null);
  let selected = $state<GDate | null>(null);
  let width = $state(0);
  let going = $state(false);
  let year = $state<HTMLElement>();
  const wide = $derived(!dashboard && width >= 680);
  const cursor = $derived(at ?? app.today);
  const week = $derived(look.mode === 'week' ? weekOf(cal, cursor) : null);
  /** Ages and long periods that cover all of what is showing. */
  const through = $derived.by(() => {
    const y = look.mode === 'year', first = absDay(cal, { year: cursor.year, month: y ? 0 : cursor.month, day: 1 });
    const last = y ? absDay(cal, { year: cursor.year + 1, month: 0, day: 1 }) - 1 : first + monthDays(cal, cursor.year, cursor.month) - 1;
    return dayMarks(cal, app.datedIn(cursor.year), first, last, absDay(cal, app.today)).through.filter((e) => e.s <= first && e.e >= last);
  });

  function step(n: number) {
    selected = null;
    if (week) {
      const days = week.days.filter((d) => !!d);
      at = n < 0 ? addDays(cal, days[0], -1) : addDays(cal, days[days.length - 1], 1);
    } else if (look.mode === 'year') at = { ...cursor, year: cursor.year + n, day: 1 };
    else {
      const m = cursor.month + n, months = cal.months.length;
      at = { year: cursor.year + Math.floor(m / months), month: (m + months) % months, day: 1 };
    }
  }
  function toToday() {
    at = null;
    if (selected) selected = app.today;
    if (look.mode === 'year') showMonth(app.today.month);
  }
  function move(d: GDate) {
    selected = at = d;
  }
  const showMonth = (m: number) => setTimeout(() => {
    const el = year?.children[m] as HTMLElement | undefined;
    if (year && el) year.scrollTop = el.offsetTop - year.offsetTop;
  });
  $effect(() => {
    if (look.mode === 'year' && year) showMonth(cursor.month);
  });

  let to = $state({ day: 1, month: 0, year: 1 });
  function go(e: SubmitEvent) {
    e.preventDefault();
    const { month } = to, y = Math.round(to.year || 0);
    move({ year: y, month, day: Math.min(Math.max(1, Math.round(to.day || 1)), monthDays(cal, y, month)) });
    going = false;
  }
  const options = (e: MouseEvent) => showMenu(e, [
    { label: 'Go to a day', icon: 'search', run: () => { to = { ...cursor }; going = true; } },
    { sep: true },
    { label: 'Week numbers', on: () => look.weeks, keep: true, run: () => set({ weeks: !look.weeks }) },
    ...(cal.moons.length ? [{ label: 'Moons', on: () => look.moons, keep: true, run: () => set({ moons: !look.moons }) }] : []),
    { sep: true },
    ...(app.moduleOn('timeline') ? [{ label: 'Open the Timeline', icon: 'chart-gantt', run: () => app.go({ name: 'timeline' }) }] : []),
    { label: 'Calendar settings', icon: 'settings', run: () => app.go({ name: 'settings', tab: 'calendar' }) },
  ]);
</script>

<div class="cal" class:dashboard class:wide bind:clientWidth={width}>
  <h3>{cal.name && cal.name !== 'Standard' ? cal.name : 'Calendar'}</h3>
  <div class="modes" role="group" aria-label="Show">
    {#each [['week', 'Week'], ['month', 'Month'], ['year', 'Year']] as [m, label]}
      <button aria-pressed={look.mode === m} onclick={() => set({ mode: m as Mode })}>{label}</button>
    {/each}
  </div>
  <div class="bar">
    <strong>{#if look.mode !== 'year'}{cal.months[cursor.month]?.name + ' '}{/if}<span>{yearLabel(cal, cursor.year)}</span></strong>
    <div class="nav">
      <button class="btn icon small ghost" title={'Previous ' + look.mode} onclick={() => step(-1)}><Icon name="chevron-left" size={16} /></button>
      <button class="btn small ghost" onclick={toToday}>Today</button>
      <button class="btn icon small ghost" title={'Next ' + look.mode} onclick={() => step(1)}><Icon name="chevron-right" size={16} /></button>
      <button class="btn icon small ghost" title="Calendar options" onclick={options}><Icon name="settings" size={15} /></button>
    </div>
  </div>
  {#if through.length}
    <p class="ages">{#each through as e, i (e.page.id)}{i ? ', ' : ''}<button data-preview={e.page.id} onclick={() => app.go({ name: 'page', id: e.page.id })}>{e.page.title}</button>{/each}</p>
  {/if}
  {#if going}
    <form onsubmit={go}>
      <input class="input" type="number" min="1" aria-label="Day" bind:value={to.day} />
      <select class="input" aria-label="Month" bind:value={to.month}>{#each cal.months as m, i}<option value={i}>{m.name}</option>{/each}</select>
      <input class="input" type="number" aria-label="Year" bind:value={to.year} />
      <button class="btn small primary">Go</button>
    </form>
  {/if}

  <div class="body" class:open={!!selected}>
    {#if look.mode === 'year'}
      <div class="year" bind:this={year}>
        {#each cal.months as m, i}
          <section>
            <button class="month" onclick={() => { selected = null; at = { year: cursor.year, month: i, day: 1 }; set({ mode: 'month' }); }}>{m.name}</button>
            <MonthGrid year={cursor.year} month={i} weeks={look.weeks} moons={look.moons} bind:selected />
          </section>
        {/each}
      </div>
    {:else}
      <MonthGrid year={cursor.year} month={cursor.month} rows={week ? [week] : undefined} chips={wide} weeks={look.weeks} moons={look.moons} bind:selected />
    {/if}
    {#if selected}
      <div class="open-day"><DayView day={selected} onmove={move} onclose={() => (selected = null)} /></div>
    {/if}
  </div>
</div>

<style>
  .cal{min-width:0;font-family:var(--font-ui);color:var(--ink)}
  h3{margin:0 0 8px;font:600 20px/1.2 var(--font-display);color:var(--ink)}
  .modes{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-bottom:10px}
  .modes button{padding:3px;border-radius:var(--radius-sm);font-size:13px;text-align:center;color:var(--ink-2)}
  .modes button:hover{background:color-mix(in srgb,var(--ink) 7%,transparent)}
  .modes button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink,var(--on-art))}
  .bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:2px 8px;margin-bottom:6px}
  .bar strong{font:600 21px/1.2 var(--font-display)}
  .bar strong span{color:var(--accent)}
  .nav{display:flex;align-items:center;margin-left:auto}
  .ages{margin:-3px 0 8px;font-size:12.5px;color:var(--ink-2)}
  .ages button{color:inherit}
  .ages button:hover{text-decoration:underline}
  form{display:grid;grid-template-columns:54px minmax(0,1fr) 74px auto;gap:5px;margin-bottom:10px}
  form .input{min-width:0;padding-inline:7px}
  .open-day{margin-top:10px;padding-top:10px;border-top:1px solid var(--line-strong)}
  .year{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(230px,100%),1fr));gap:16px 26px;max-height:min(460px,60vh);overflow:auto;padding-right:4px}
  .month{margin-bottom:4px;font:600 16px/1.2 var(--font-display);color:var(--ink)}
  .month:hover{color:var(--accent)}
  .year :global(.day){height:34px;padding-top:3px;font-size:12.5px}
  .dashboard h3,.dashboard .bar strong{width:fit-content;max-width:100%;overflow-wrap:anywhere;font-size:24px;color:var(--h1)}
  .dashboard h3::after,.dashboard .bar strong::after{content:"";display:block;margin-top:3px;width:min(132px,100%);height:3px;background:var(--brass)}
  .dashboard .nav button:not(.icon){font-size:11px;letter-spacing:.065em;text-transform:uppercase}
  .dashboard .bar{margin-bottom:12px}
  .wide .modes{width:260px}
  .wide .year{max-height:min(760px,72vh)}
  .wide .body.open{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:18px;align-items:start}
  .wide .open-day{margin:0;padding:0 0 0 16px;border-top:0;border-left:1px solid var(--line-strong)}
</style>
