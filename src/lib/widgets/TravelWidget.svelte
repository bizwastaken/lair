<script lang="ts">
  // 5e travel pace (PHB): speeds, daily distance, and time for a given distance.
  import {app} from '../store.svelte';
  import Steady from '../components/Steady.svelte';
  const PACES = {
    Slow: { mph: 2, day: 18, note: 'Able to use stealth.' },
    Normal: { mph: 3, day: 24, note: 'No bonus or penalty.' },
    Fast: { mph: 4, day: 30, note: '−5 to passive Perception.' },
  } as const;
  type Pace = keyof typeof PACES;

  let pace = $state<Pace>('Normal');
  let difficult = $state(false);
  let miles = $state<number | null>(null);

  const p = $derived(PACES[pace]);
  const km = $derived(app.prefs.travelUnit === 'km');
  const unit = $derived(km ? 'km' : 'miles');
  // The book's distances are for an 8 hour day. Kilometres round to the half, so they stay easy to say.
  const inUnit = (miles: number) => (km ? Math.round(miles * 3.218) / 2 : Math.round(miles * 100) / 100);
  const NOTES = Object.values(PACES).map((x) => x.note);
  const mph = $derived(inUnit(difficult ? p.mph / 2 : p.mph));
  const perDay = $derived(inUnit(difficult ? p.day / 2 : p.day));
  const hint = $derived(`Enter ${unit} to see the travel time.`);
  const LONG = '99 days and 7.5 h at 8 h a day (799.5 h total)';
  const result = $derived.by(() => {
    if (!miles || miles <= 0) return hint;
    const hours = miles / mph;
    const days = Math.floor(miles / perDay);
    const rem = (miles - days * perDay) / mph;
    const h = (x: number) => `${Math.round(x * 10) / 10} h`;
    return days ? `${days} day${days > 1 ? 's' : ''} and ${h(rem)} at 8 h a day (${h(hours)} total)` : h(hours);
  });
</script>

<div class="travel">
  <div class="paces">
    {#each Object.keys(PACES) as k}
      <button class="seg" class:on={pace === k} onclick={() => (pace = k as Pace)}>{k}</button>
    {/each}
  </div>
  <div class="line">
    <span class="speed"><b>{mph}</b> {km ? 'km/h' : 'mph'}</span>
    <span class="daily"><b>{perDay}</b> {unit} a day</span>
    <label class="chk"><input type="checkbox" bind:checked={difficult} /> Difficult terrain</label>
  </div>
  <div class="note">
    <Steady options={NOTES}>{#snippet show(text)}{text ?? p.note}{/snippet}</Steady>
  </div>
  <div class="calc">
    <input class="input" type="number" min="0" placeholder={km ? 'Km' : 'Miles'} aria-label={'Distance in ' + unit} bind:value={miles} />
    <div class="time muted">
      <Steady options={[hint, LONG]}>{#snippet show(text)}{text ?? result}{/snippet}</Steady>
    </div>
  </div>
</div>

<style>
  .travel {
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 13px;
  }
  .paces {
    display: flex;
    gap: 4px;
  }
  .seg {
    padding: 3px 11px;
    border-radius: 6px;
    font-size: 12px;
    color: var(--ink-3);
    border: 1px solid var(--line);
  }
  .seg.on {
    color: var(--ink);
    background: var(--accent-soft);
    border-color: color-mix(in srgb, var(--accent) 50%, transparent);
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    align-items: center;
  }
  b {
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }
  /* Room for 4.5 and 19.5, so the line breaks in the same place at every pace. */
  .speed {
    min-width: 62px;
  }
  .daily {
    min-width: 100px;
  }
  .time {
    flex: 1;
    min-width: 0;
  }
  .chk {
    display: flex;
    gap: 6px;
    align-items: center;
    color: var(--ink-2);
    margin-left: auto;
  }
  .chk input {
    accent-color: var(--accent);
  }
  .note {
    padding-left: 10px;
    border-left: 2px solid var(--gold);
    color: var(--ink-2);
  }
  .calc {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  .calc .input {
    width: 90px;
    flex: none;
  }
</style>
