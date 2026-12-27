<script lang="ts">
  // A one-button roll: long rest interruptions, weather and similar quick checks.
  import { app } from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import Steady from '../components/Steady.svelte';

  let { kind, compact=false }: { kind: 'rest' | 'weather'; compact?:boolean } = $props();

  // Generic weather; your own table can replace this once roll tables arrive.
  const WEATHER = [
    'Clear skies', 'Clear and warm', 'Light breeze, a few clouds', 'Overcast', 'Low mist until midday',
    'Thick fog', 'Light rain', 'Steady rain', 'Heavy rain', 'Strong winds', 'Thunderstorm', 'Humid and still',
  ];

  const REST = ['The night passes quietly.', 'Something happens during the rest.'];
  const outcomes = $derived(kind === 'rest' ? REST : WEATHER);

  /** The lowest d100 roll that interrupts a rest. */
  const from = $derived(101 - app.prefs.restChance);
  let result = $state<string | null>(null);
  let die = $state<number | null>(null);

  function roll() {
    if (kind === 'rest') {
      die = 1 + Math.floor(Math.random() * 100);
      result = REST[die >= from ? 1 : 0];
    } else {
      die = 1 + Math.floor(Math.random() * WEATHER.length);
      result = WEATHER[die - 1];
    }
  }
</script>

<div class="roll">
  <div class="top">
    {#if compact}<strong class="hint"><Icon name={kind==='rest'?'moon':'cloud-sun'} size={15}/>{kind==='rest'?'Long rest':'Weather'}</strong>{:else}<span class="hint muted">{kind === 'rest' ? 'Roll a d100. ' + (from > 100 ? 'Nothing ever happens.' : from + ' or higher, something happens.') : 'Roll for today’s weather.'}</span>{/if}
    <button title={kind==='rest'?'Roll for a long rest interruption ('+(from>100?'never':from+'+ on d100')+')':'Roll for weather'} class="btn primary sm" onclick={roll}><Icon name="dices" size={14} /> Roll</button>
  </div>
  <Steady options={outcomes}>
    {#snippet show(text)}
      {#if text ?? result}
        <div class="result" class:fade-in={!text} class:alert={!text && kind === 'rest' && (die ?? 0) >= from}>
          <span class="die">{kind === 'rest' ? 'd100' : `d${WEATHER.length}`}: {text ? 0 : die}</span>
          {text ?? result}
        </div>
      {:else}
        <div class="result empty muted">{kind==='rest'?(from>100?'No interruptions':from<=1?'Always interrupted':'Interrupted on '+from+'+ (d100)'):'Roll for local conditions.'}</div>
      {/if}
    {/snippet}
  </Steady>
</div>

<style>
  .roll {
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 13px;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  strong.hint{font:600 17px var(--font-display);color:var(--h2)}
  .hint {
    flex: 1;
  }
  .sm {
    height: 28px;
  }
  .result {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    border-radius: 9px;
    background: color-mix(in srgb, var(--ink) 4%, transparent);
    font-size: 15px;
    font-family: var(--font-display);
    font-weight: 600;
  }
  .result.alert {
    background: var(--accent-soft);
    color: var(--accent);
  }
  .result.empty {
    font-family: var(--font-ui);
    font-weight: 400;
    font-size: 13px;
  }
  .die {
    font-family: var(--font-ui);
    font-size: 11px;
    font-weight: 500;
    color: var(--ink-3);
  }
</style>
