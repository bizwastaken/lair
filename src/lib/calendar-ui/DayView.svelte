<script lang="ts">
  // One day of the world calendar: its moons, what happens on it, and moving today.
  import { app } from '../store.svelte';
  import { absDay, addDays, fmtDay, moonPhase, sameDay, type GDate } from '../calendar';
  import { dayMarks } from './timeline';
  import { pageMenu, showMenu } from '../contextmenu.svelte';
  import Moon from './Moon.svelte';
  import Icon from '../components/Icon.svelte';

  let { day, onmove, onclose }: { day: GDate; onmove: (d: GDate) => void; onclose?: () => void } = $props();
  const cal = $derived(app.calendar);
  const n = $derived(absDay(cal, day));
  const now = $derived(absDay(cal, app.today));
  const on = $derived.by(() => {
    const m = dayMarks(cal, app.datedIn(day.year), n, n, now);
    return [...(m.days.get(n) ?? []).filter((e) => !m.through.includes(e)), ...m.through];
  });
  const away = $derived.by(() => {
    const d = n - now, days = Math.abs(d).toLocaleString('en') + (Math.abs(d) === 1 ? ' day' : ' days');
    return !d ? 'Today' : d > 0 ? `In ${days}` : `${days} ago`;
  });
  async function nextDay() {
    const d = addDays(cal, app.today, 1);
    await app.setToday(d);
    onmove(d);
  }
</script>

<section class="day-view" aria-label="Day">
  <header>
    <div><strong>{fmtDay(cal, day)}</strong><small>{away}</small></div>
    <button class="btn icon small ghost" title="Previous day" onclick={() => onmove(addDays(cal, day, -1))}><Icon name="chevron-left" size={15} /></button>
    <button class="btn icon small ghost" title="Next day" onclick={() => onmove(addDays(cal, day, 1))}><Icon name="chevron-right" size={15} /></button>
    {#if onclose}<button class="btn icon small ghost" title="Close day" onclick={onclose}><Icon name="x" size={15} /></button>{/if}
  </header>
  {#each cal.moons as m}
    {@const phase = moonPhase(cal, day, m)!}
    <p class="moon"><Moon at={phase.at} size={18} /> {m.name}: {phase.phase.toLowerCase()}</p>
  {/each}
  {#each on as e (e.page.id + e.s)}
    {@const type = app.typeById.get(e.page.type_id)}
    <button class="ev" style:--c={type?.color} data-preview={e.page.id}
      onclick={(ev) => (ev.ctrlKey ? app.openSplit(e.page.id) : app.go({ name: 'page', id: e.page.id }))}
      oncontextmenu={(ev) => showMenu(ev, pageMenu(e.page.id))}>
      <i></i><span>{e.page.title}</span>
      {#if e.e > e.s && e.e - e.s < 100}<small>Day {n - e.s + 1} of {e.e - e.s + 1}</small>{/if}
    </button>
  {:else}
    <p class="none">No events on this day.</p>
  {/each}
  <div class="actions">
    <button class="btn small" onclick={() => app.newEvent(day)}><Icon name="plus" size={13} /> Event</button>
    {#if sameDay(day, app.today)}
      <button class="btn small" title="Move today forward one day" onclick={nextDay}>End the day</button>
    {:else}
      <button class="btn small" onclick={() => app.setToday(day)}>Make this today</button>
    {/if}
  </div>
</section>

<style>
  .day-view{min-width:0;font:13px/1.4 var(--font-ui);color:var(--ink)}
  header{display:flex;align-items:flex-start;gap:2px;margin-bottom:8px}
  header div{flex:1;min-width:0}
  header strong{display:block;font:600 17px/1.2 var(--font-display)}
  small{font-size:12px;color:var(--ink-2)}
  .moon{display:flex;align-items:center;gap:7px;margin:0 0 6px;color:var(--ink-2)}
  .none{margin:4px 0;color:var(--ink-2)}
  .ev{display:flex;align-items:baseline;gap:8px;width:100%;padding:5px 6px;border-radius:var(--radius-sm);text-align:left;color:var(--ink)}
  .ev:hover{background:color-mix(in srgb,var(--ink) 7%,transparent)}
  .ev i{flex:none;width:7px;height:7px;border-radius:50%;background:var(--c,var(--accent))}
  .ev span{flex:1;min-width:0;overflow-wrap:anywhere}
  .ev small{white-space:nowrap}
  .actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
</style>
