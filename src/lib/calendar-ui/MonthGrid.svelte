<script lang="ts">
  // One month of the world calendar as a weekday grid, with dots (or chips)
  // for dated pages. Shared by the Home calendar widget and the Timeline.
  import { app } from '../store.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import { fmtIso, fmtLong, festival, monthDays, absDay, fromAbs, moonMark, sameDay, weekday, type GDate } from '../calendar';

  let {
    year,
    month,
    selected = $bindable(null),
    chips = false,
    onpick,
  }: { year: number; month: number; selected?: GDate | null; chips?: boolean; onpick?: (d: GDate) => void } = $props();

  const cal = $derived(app.calendar);
  const len = $derived(monthDays(cal,year,month));
  const lead = $derived(weekday(cal, { year, month, day: 1 }));
  const cols = $derived(cal.weekdays.length || 7);

  /** Pages on each day of this month (periods count on every day they span). */
  const byDay = $derived.by(() => {
    const first = absDay(cal, { year, month, day: 1 });
    const last = first + len - 1;
    type Cell = { events: typeof app.dated; periods: { d: (typeof app.dated)[number]; label: boolean }[] };
    const map = new Map<number, Cell>();
    const cell = (day: number) => map.get(day) ?? (map.set(day, { events: [], periods: [] }), map.get(day)!);
    for (const d of app.datedIn(year)) {
      const s = absDay(cal, d.start);
      const e = d.end ? Math.max(s, absDay(cal, d.end)) : s;
      if (e < first || s > last) continue;
      if (e === s) {
        cell(fromAbs(cal, s).day).events.push(d);
        continue;
      }
      // A period: a band on every day it covers, labelled where it starts or a week begins.
      for (let n = Math.max(s, first); n <= Math.min(e, last); n++) {
        const day = fromAbs(cal, n).day;
        const label = n === s || day === 1 || weekday(cal, { year, month, day }) === 0;
        cell(day).periods.push({ d, label });
      }
    }
    return map;
  });

  const short = (w: string) => (w.length > 4 ? w.slice(0, 3) : w);
  const eventType = $derived(app.typeById.has('event') ? 'event' : (app.types[0]?.id ?? 'lore'));
  function dayMenu(e: MouseEvent, d: GDate, pages: typeof app.dated) {
    showMenu(e, [
      { head: fmtLong(cal, d), icon: 'calendar-days' },
      { label: 'New event on this day', icon: 'plus', run: () => void app.newPage(eventType, '', { props: { 'fc-date': fmtIso(d) } }) },
      { label: 'Make this today', icon: 'sun', disabled: sameDay(d, app.today), run: () => app.setToday(d) },
      ...(pages.length ? [{ sep: true }] : []),
      ...pages.map(({ page }) => ({ label: page.title, icon: app.typeById.get(page.type_id)?.icon, run: () => app.go({ name: 'page', id: page.id }) })),
    ]);
  }
  const pick = (day: number) => {
    selected = { year, month, day };
    onpick?.(selected);
  };
</script>

<div class="grid" class:chips style:--cols={cols}>
  {#each cal.weekdays as w}<div class="wd" title={w}>{short(w)}</div>{/each}
  {#each { length: lead } as _}<div class="blank"></div>{/each}
  {#each { length: len } as _, i}
    {@const day = i + 1}
    {@const d = { year, month, day }}
    {@const feast=festival(cal,d)}
    {@const c = byDay.get(day)}
    {@const evs = c?.events ?? []}
    {@const pers = c?.periods ?? []}
    {@const moon = moonMark(cal, d)}
    <button
      class="day" class:feast={!!feast}
      class:today={sameDay(d, app.today)}
      class:sel={sameDay(d, selected)}
      class:has={evs.length > 0}
      onclick={() => pick(day)}
      oncontextmenu={(e) => dayMenu(e, d, [...pers.map((p) => p.d), ...evs])}
      title={[...pers.map((p) => p.d.page.title), ...evs.map((e) => e.page.title)].join(', ')}
    >
      <span class="num">{feast??day}</span>
      {#if moon}<span class="moon" title={moon.title}>{moon.icon}</span>{/if}
      {#if chips}
        {#each pers as p (p.d.page.id)}
          <span class="band" style:--c={app.typeById.get(p.d.page.type_id)?.color}>{p.label ? p.d.page.title : ''}</span>
        {/each}
        <span class="evs">
          {#each evs.slice(0, 3) as e (e.page.id)}
            <span class="chip-ev" style:--c={app.typeById.get(e.page.type_id)?.color}>{e.page.title}</span>
          {/each}
          {#if evs.length > 3}<span class="more">+{evs.length - 3}</span>{/if}
        </span>
      {:else}
        {#if evs.length}
          <span class="dots">
            {#each evs.slice(0, 4) as e (e.page.id)}<i style:--c={app.typeById.get(e.page.type_id)?.color}></i>{/each}
          </span>
        {/if}
        {#if pers.length}<span class="pline" style:--c={app.typeById.get(pers[0].d.page.type_id)?.color}></span>{/if}
      {/if}
    </button>
  {/each}
</div>

<style>
  .grid .day.feast{grid-column:1/-1;background:color-mix(in srgb,var(--brass) 15%,var(--bg-note));color:var(--accent);font:600 16px var(--font-display)}
  .grid {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    gap: 3px;
  }
  .wd {
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ink-3);
    text-align: center;
    padding: 2px 0 4px;
    overflow: hidden;
  }
  .day {
    position: relative;
    aspect-ratio: 1;
    min-height: 28px;
    border-radius: 8px;
    border: 1px solid transparent;
    background: color-mix(in srgb, var(--ink) 2.5%, transparent);
    color: var(--ink-2);
    font-size: 12.5px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    cursor: pointer;
    padding: 0;
  }
  .chips .day {
    aspect-ratio: auto;
    min-height: 92px;
    align-items: stretch;
    justify-content: flex-start;
    padding: 6px;
    text-align: left;
  }
  .day:hover {
    background: color-mix(in srgb, var(--ink) 7%, transparent);
    color: var(--ink);
  }
  .day.has {
    color: var(--ink);
  }
  .day.today {
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 600;
  }
  .day.sel {
    background: color-mix(in srgb, var(--accent) 22%, transparent);
    color: var(--ink);
  }
  .moon {
    position: absolute;
    top: 2px;
    right: 4px;
    font-size: 9px;
    opacity: 0.6;
  }
  .dots {
    display: flex;
    gap: 2px;
  }
  .dots i {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--c, var(--accent));
  }
  .band {
    display: block;
    height: 15px;
    margin: 0 -7px 2px;
    padding: 0 7px;
    font-size: 10.5px;
    line-height: 15px;
    background: color-mix(in srgb, var(--c, var(--accent)) 22%, transparent);
    color: var(--ink-2);
    white-space: nowrap;
    overflow: visible;
  }
  .pline {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 2px;
    height: 2px;
    background: color-mix(in srgb, var(--c, var(--accent)) 55%, transparent);
  }
  .evs {
    display: flex;
    flex-direction: column;
    gap: 3px;
    margin-top: 4px;
    min-width: 0;
  }
  .chip-ev {
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 5px;
    background: color-mix(in srgb, var(--c, var(--accent)) 28%, transparent);
    border-left: 2px solid var(--c, var(--accent));
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .more {
    font-size: 10.5px;
    color: var(--ink-3);
  }
</style>
