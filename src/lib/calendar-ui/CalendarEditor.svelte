<script lang="ts">
  // Settings > Calendar: build a custom calendar (months, weekdays, moons,
  // eras) and set the in-world date. Saved as the `calendar` setting.
  import { app } from '../store.svelte';
  import { beforeClosing } from '../unsaved';
  import { DEFAULT_CALENDAR, STANDARD_CALENDAR, validDate, daysPerYear, fmtIso, fmtLong, parseDate, type Calendar } from '../calendar';
  import Icon from '../components/Icon.svelte';

  let cal = $state<Calendar>(structuredClone($state.snapshot(app.calendar)));
  let timer: ReturnType<typeof setTimeout> | undefined;
  function save() {
    clearTimeout(timer);
    timer = setTimeout(store, 400);
  }
  function store() {
    clearTimeout(timer);
    timer = undefined;
    return app.setSetting('calendar', $state.snapshot(cal));
  }
  $effect(() => beforeClosing(() => { if (timer) return store(); }));
  let today = $state(fmtIso(app.today));
  const todayOk = $derived(validDate(cal,parseDate(today)));

  function reset(preset:Calendar) {
    cal = structuredClone(preset);
    save();
  }
  function move<T>(arr: T[], i: number, by: number) {
    const j = i + by;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    save();
  }
</script>

<h2>Calendar</h2>
<p class="muted">
  Gamemaster dates use your calendar everywhere: the Home calendar, the timeline, and in-world date fields (written like {fmtIso(app.today)}).
</p>

<label class="field"><span>Calendar name</span><input class="input" bind:value={cal.name} oninput={save} /></label>

<div class="field">
  <span>Today in the world</span>
  <div class="row">
    <input class="input narrow" bind:value={today} />
    <button class="btn" disabled={!todayOk} onclick={() => app.setToday(parseDate(today)!)}>Set</button>
    {#if todayOk}<span class="muted">{fmtLong(cal, parseDate(today)!)}</span>{/if}
  </div>
</div>

{#if cal.harptos}
  <p>Faerûn · Three tendays per month, five festivals and Shieldmeet every fourth year. Use day 31 for the festival following a month and 07-32 for Shieldmeet.</p>
  <button class="btn small" onclick={()=>{cal.harptos=false;save()}}>Customise months without festivals</button>
{/if}
<div class="cols">
  {#if !cal.harptos}
  <section>
    <h3>Months <span class="muted">{cal.months.length} months, {daysPerYear(cal)} days a year</span></h3>
    {#each cal.months as m, i}
      <div class="item">
        <input class="input" bind:value={m.name} oninput={save} />
        <input class="input num" type="number" min="1" bind:value={m.length} oninput={save} title="Days" />
        <button class="btn icon small ghost up" title="Move up" onclick={() => move(cal.months, i, -1)}><Icon name="chevron-down" size={13} /></button>
        <button class="btn icon small ghost" title="Remove" onclick={() => (cal.months.splice(i, 1), save())}><Icon name="x" size={13} /></button>
      </div>
    {/each}
    <button class="btn small" onclick={() => (cal.months.push({ name: `Month ${cal.months.length + 1}`, length: 30 }), save())}><Icon name="plus" size={13} /> Month</button>
  </section>

  <section>
    <h3>Days of the week <span class="muted">{cal.weekdays.length} a week</span></h3>
    {#each cal.weekdays as _, i}
      <div class="item">
        <input class="input" bind:value={cal.weekdays[i]} oninput={save} />
        <button class="btn icon small ghost up" title="Move up" onclick={() => move(cal.weekdays, i, -1)}><Icon name="chevron-down" size={13} /></button>
        <button class="btn icon small ghost" title="Remove" onclick={() => (cal.weekdays.splice(i, 1), save())}><Icon name="x" size={13} /></button>
      </div>
    {/each}
    <button class="btn small" onclick={() => (cal.weekdays.push(`Day ${cal.weekdays.length + 1}`), save())}><Icon name="plus" size={13} /> Day</button>
    <label class="check"><input type="checkbox" bind:checked={cal.overflow} onchange={save} /> Weeks carry over between months</label>
    <label class="field small-f">
      <span>Year 1 starts on</span>
      <select class="input" bind:value={cal.firstWeekDay} onchange={save}>
        {#each cal.weekdays as w, i}<option value={i}>{w}</option>{/each}
      </select>
    </label>
  </section>

  {/if}
  <section>
    <h3>Moons</h3>
    {#each cal.moons as m, i}
      <div class="item">
        <input class="input" bind:value={m.name} oninput={save} />
        <input class="input num" type="number" min="1" bind:value={m.cycle} oninput={save} title="Days per cycle" />
        <input class="input num" type="number" bind:value={m.offset} oninput={save} title="Offset in days" />
        <button class="btn icon small ghost" title="Remove" onclick={() => (cal.moons.splice(i, 1), save())}><Icon name="x" size={13} /></button>
      </div>
    {/each}
    {#if cal.moons.length}<p class="muted tiny">Name, days per cycle, offset in days.</p>{/if}
    <button class="btn small" onclick={() => (cal.moons.push({ name: 'Moon', cycle: 30, offset: 0 }), save())}><Icon name="plus" size={13} /> Moon</button>

    <h3>Year numbering</h3>
    {#each cal.eras as e, i}
      <div class="item">
        <input class="input" bind:value={e.format} oninput={save} title={'Label, using {{year}} or {{abs_year}}'} />
        {#if e.start <= -100000000}
          <span class="num muted start">earliest</span>
        {:else}
          <input class="input num" type="number" bind:value={e.start} oninput={save} title="First year" />
        {/if}
        <button class="btn icon small ghost" title="Remove" onclick={() => (cal.eras.splice(i, 1), save())}><Icon name="x" size={13} /></button>
      </div>
    {/each}
    <p class="muted tiny">{'Label and first year. Use {{year}} for the year, or {{abs_year}} to count years before year 1 upward.'}</p>
    <button class="btn small" onclick={() => (cal.eras.push({ name: 'Era', format: '{{year}}', start: 1 }), save())}><Icon name="plus" size={13} /> Era</button>
  </section>
</div>

<button class="btn reset" onclick={()=>reset(DEFAULT_CALENDAR)}>Use Faerûn · Calendar of Harptos</button>
<button class="btn reset" onclick={()=>reset(STANDARD_CALENDAR)}>Use standard calendar</button>

<style>
  h3 {
    font-family: var(--font-display);
    font-size: 18px;
    margin: 6px 0 8px;
    display: flex;
    gap: 10px;
    align-items: baseline;
  }
  h3 .muted {
    font-family: var(--font-ui);
    font-size: 12px;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-bottom: 14px;
  }
  .field > span {
    font-size: 12px;
    color: var(--ink-3);
  }
  .row {
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .narrow {
    width: 150px;
  }
  .cols {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 22px;
    margin-top: 8px;
  }
  .item {
    display: flex;
    gap: 4px;
    margin-bottom: 4px;
    align-items: center;
  }
  .item .input {
    height: 30px;
  }
  .num {
    width: 64px;
    flex: none;
  }
  .check {
    display: flex;
    gap: 8px;
    align-items: center;
    margin: 12px 0 8px;
    font-size: 13px;
  }
  .small-f {
    max-width: 200px;
  }
  .tiny {
    font-size: 11.5px;
    margin: 2px 0 6px;
  }
  .start {
    font-size: 12px;
    text-align: center;
  }
  .up :global(svg) {
    transform: rotate(180deg);
  }
  .reset {
    margin-top: 22px;
  }
</style>
