<script lang="ts">
  // Days of the world calendar as rows of weeks: a whole month, or the one week
  // passed in `rows`. Dots mark dated pages, or named chips where there is room.
  // Shared by the calendar widget and the Timeline.
  import { app } from '../store.svelte';
  import { absDay, festival, fmtDay, monthWeeks, moonPhase, sameDay, type GDate, type Week } from '../calendar';
  import { dayMarks, isEra, type Dated } from './timeline';
  import { dayMenu, pageMenu, showMenu } from '../contextmenu.svelte';
  import Moon from './Moon.svelte';

  let {
    year,
    month,
    rows,
    selected = $bindable(null),
    chips = false,
    weeks = false,
    moons = false,
    wanted,
    onpick,
  }: {
    year: number; month: number; rows?: Week[]; selected?: GDate | null; chips?: boolean;
    /** Number the weeks of the year down the side. */
    weeks?: boolean;
    /** Draw the first moon on every day. */
    moons?: boolean;
    wanted?: (p: Dated['page']) => boolean;
    onpick?: (d: GDate) => void;
  } = $props();

  const cal = $derived(app.calendar);
  const list = $derived(rows ?? monthWeeks(cal, year, month));
  const marks = $derived.by(() => {
    const days = list.flatMap((r) => r.days).filter((d) => !!d);
    const from = days[0], to = days[days.length - 1];
    // Yearly dates are placed one year at a time, so a week over New Year needs both.
    const dated = from.year === to.year ? app.datedIn(from.year) : [...app.datedIn(from.year), ...app.datedIn(to.year).slice(app.dated.length)];
    return dayMarks(cal, wanted ? dated.filter((d) => wanted(d.page)) : dated, absDay(cal, from), absDay(cal, to), absDay(cal, app.today)).days;
  });
  const color = (typeId: string) => app.typeById.get(typeId)?.color;
  const short = (w: string) => (w.length > 4 ? w.slice(0, 3) : w);
  function pick(d: GDate) {
    selected = d;
    onpick?.(d);
  }
</script>

<div class="grid" class:chips class:weeks style:--cols={cal.weekdays.length || 7}>
  {#if !cal.harptos}
    {#if weeks}<div></div>{/if}
    {#each cal.weekdays as w}<div class="wd" title={w}>{short(w)}</div>{/each}
  {/if}
  {#each list as row}
    {#if weeks}<div class="wn" title={row.feast ? undefined : 'Week ' + row.n}>{row.n || ''}</div>{/if}
    {#each row.days as d, col}
      {#if !d}<div></div>
      {:else}
        {@const n = absDay(cal, d)}
        {@const on = marks.get(n) ?? []}
        {@const moon = moons || chips ? moonPhase(cal, d) : null}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="day"
          class:feast={row.feast}
          class:out={!rows && d.month !== month}
          class:today={sameDay(d, app.today)}
          class:sel={sameDay(d, selected)}
          oncontextmenu={(e) => showMenu(e, dayMenu(d, on.map((x) => x.page), () => pick(d)))}
        >
          <button class="hit" aria-label={fmtDay(cal, d) + (on.length ? `, ${on.length} on this day` : '')} title={chips ? undefined : on.map((e) => e.page.title).join('\n')} onclick={() => pick(d)}></button>
          <span class="num">{festival(cal, d) ?? d.day}</span>
          {#if moon && (moons || moon.turns)}
            <span class="moon"><Moon at={moon.at} size={chips ? 15 : 8} title={`${moon.name}: ${moon.phase}`} /></span>
          {/if}
          {#if chips}
            {#each on.slice(0, on.length > 4 ? 3 : 4) as e (e.page.id + e.s)}
              <button
                class="entry" class:band={e.e > e.s} class:from={n === e.s} class:to={n === e.e}
                style:--c={color(e.page.type_id)} data-preview={e.page.id}
                aria-label={e.page.title}
                onclick={(ev) => (ev.ctrlKey ? app.openSplit(e.page.id) : app.go({ name: 'page', id: e.page.id }))}
                oncontextmenu={(ev) => showMenu(ev, pageMenu(e.page.id))}
              >{e.e === e.s || isEra(e.page) || n === e.s || col === 0 || d.day === 1 ? e.page.title : ''}</button>
            {/each}
            {#if on.length > 4}<span class="more">and {on.length - 3} more</span>{/if}
          {:else}
            <span class="dots">
              {#each on.slice(0, on.length > 3 ? 2 : 3) as e (e.page.id + e.s)}<i style:--c={color(e.page.type_id)}></i>{/each}
              {#if on.length > 3}<b>+</b>{/if}
            </span>
          {/if}
        </div>
      {/if}
    {/each}
  {/each}
</div>

<style>
  .grid{display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));font-family:var(--font-ui)}
  .grid.weeks{grid-template-columns:22px repeat(var(--cols),minmax(0,1fr))}
  .wd{padding:2px 0 6px;overflow:hidden;font-size:10.5px;letter-spacing:.06em;text-align:center;text-transform:uppercase;color:var(--ink-2)}
  .wn{display:grid;place-items:center;border-right:1px solid var(--line);font-size:10px;color:var(--ink-2)}
  .day{position:relative;display:flex;flex-direction:column;align-items:center;min-width:0;height:42px;padding-top:7px;border-radius:var(--radius-sm);font-size:13.5px;line-height:18px;color:var(--ink)}
  .day>*{position:relative;pointer-events:none}
  .day>.hit{position:absolute;inset:1px;pointer-events:auto;border-radius:inherit;cursor:pointer}
  .hit:hover{background:color-mix(in srgb,var(--ink) 8%,transparent)}
  .hit:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
  .out{opacity:.45}
  .today .num{font-weight:700;color:var(--accent)}
  .sel .hit{background:var(--accent-soft);box-shadow:inset 0 0 0 1px var(--accent)}
  .day.feast{grid-column:1/-1;height:34px;padding-top:4px;background:color-mix(in srgb,var(--brass) 15%,transparent);font:600 15px/18px var(--font-display);color:var(--accent)}
  .weeks .day.feast{grid-column:2/-1}
  .dots{display:flex;align-items:center;gap:3px;height:8px;margin-top:2px}
  .dots i{width:5px;height:5px;border-radius:50%;background:var(--c,var(--accent))}
  .dots b{font:600 10px/8px var(--font-ui);color:var(--ink-2)}
  .moon{position:absolute!important;top:1px;right:1px}

  .chips{border-top:1px solid var(--line-strong);border-left:1px solid var(--line-strong)}
  .chips .wd,.chips .wn{border-right:1px solid var(--line)}
  .chips .wd{padding-top:7px;border-bottom:1px solid var(--line-strong)}
  .chips .day{height:auto;min-height:92px;align-items:stretch;gap:2px;padding:6px 0;border-right:1px solid var(--line);border-bottom:1px solid var(--line);border-radius:0}
  .chips .day.feast{min-height:40px}
  .chips .num{padding:0 7px;margin-bottom:2px}
  .chips .moon{top:6px;right:6px}
  .entry{display:block;pointer-events:auto!important;height:19px;margin:0 5px;padding:0 6px;overflow:hidden;border-left:3px solid var(--c,var(--accent));background:color-mix(in srgb,var(--c,var(--accent)) 20%,transparent);font:12px/19px var(--font-ui);text-align:left;text-overflow:ellipsis;white-space:nowrap;color:var(--ink);cursor:pointer}
  .entry:hover{background:color-mix(in srgb,var(--c,var(--accent)) 34%,transparent)}
  .entry.band{margin:0;border-left:0}
  .entry.band.from{margin-left:5px;border-left:3px solid var(--c,var(--accent))}
  .entry.band.to{margin-right:5px}
  .more{padding:0 7px;font-size:11.5px;color:var(--ink-2)}
</style>
