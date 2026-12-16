<script lang="ts">
  // An in-world date field (stored as YYYY-MM-DD, like Calendarium's fc-date)
  // with a readable label and a quick "Today" fill.
  import { app } from '../store.svelte';
  import { fmtIso, fmtLong, parseDate, weekday } from '../calendar';

  let { value = $bindable(), oninput }: { value: unknown; oninput?: () => void } = $props();
  const d = $derived(parseDate(value));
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
  {#if d}<span class="lbl">{app.calendar.weekdays[weekday(app.calendar, d)] ?? ''}, {fmtLong(app.calendar, d)}</span>{/if}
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
  .lbl {
    font-size: 11.5px;
    color: var(--ink-3);
  }
</style>
