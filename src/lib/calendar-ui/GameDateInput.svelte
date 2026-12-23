<script lang="ts">
  // An in-world date field (stored as YYYY-MM-DD, like Calendarium's fc-date)
  // with a readable label and a quick "Today" fill.
  import { app } from '../store.svelte';
  import { fmtIso, fmtDay, fmtStored, parseDate, parseYearly, validDate } from '../calendar';

  let { value = $bindable(), oninput }: { value: unknown; oninput?: () => void } = $props();
  const d = $derived(parseDate(value));
  const yearly = $derived(parseYearly(value));
  /** Swap between one date and the same day every year. */
  function repeat() {
    if (d) set('*' + fmtIso(d).replace(/^-?\d+/, ''));
    else if (yearly) set(fmtIso({ year: app.today.year, month: yearly.month, day: yearly.day }));
  }
  const set = (v: string) => {
    value = v;
    oninput?.();
  };
</script>

<div class="gd">
  <div class="row">
    <input class="input" value={value ?? ''} oninput={(e) => set(e.currentTarget.value)} placeholder={fmtIso(app.today)} />
    <button class="btn small" type="button" onclick={() => set(fmtIso(app.today))}>Today</button>
  </div>
  {#if validDate(app.calendar,d)}<span class="lbl">{fmtDay(app.calendar,d)}</span>
  {:else if yearly}<span class="lbl">{fmtStored(app.calendar,value)}</span>
  {:else if d}<span class="lbl">Outside this calendar</span>{/if}
  {#if d||yearly}<label class="lbl"><input type="checkbox" checked={!!yearly} onchange={repeat}/> Every year</label>{/if}
</div>

<style>
  .gd {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .row {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  label {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .lbl {
    font-size: 11.5px;
    color: var(--ink-3);
  }
</style>
