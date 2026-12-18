<script lang="ts">
  // A one-button roll: long rest interruptions, weather and similar quick checks.
  import Icon from '../components/Icon.svelte';

  let { kind }: { kind: 'rest' | 'weather' } = $props();

  // Generic weather; your own table can replace this once roll tables arrive.
  const WEATHER = [
    'Clear skies', 'Clear and warm', 'Light breeze, a few clouds', 'Overcast', 'Low mist until midday',
    'Thick fog', 'Light rain', 'Steady rain', 'Heavy rain', 'Strong winds', 'Thunderstorm', 'Humid and still',
  ];

  let result = $state<string | null>(null);
  let die = $state<number | null>(null);

  function roll() {
    if (kind === 'rest') {
      die = 1 + Math.floor(Math.random() * 100);
      result = die >= 51 ? 'Something happens during the rest.' : 'The night passes quietly.';
    } else {
      die = 1 + Math.floor(Math.random() * WEATHER.length);
      result = WEATHER[die - 1];
    }
  }
</script>

<div class="roll">
  <div class="top">
    <span class="hint muted">{kind === 'rest' ? 'Roll a d100. 51 or higher, something happens.' : 'Roll for today’s weather.'}</span>
    <button class="btn primary sm" onclick={roll}><Icon name="dices" size={14} /> Roll</button>
  </div>
  {#if result}
    <div class="result fade-in" class:alert={kind === 'rest' && (die ?? 0) >= 51}>
      <span class="die">{kind === 'rest' ? `d100: ${die}` : `d${WEATHER.length}: ${die}`}</span>
      {result}
    </div>
  {:else}
    <div class="result empty muted">Not rolled yet.</div>
  {/if}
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
    background: rgba(224, 139, 122, 0.12);
    color: #f3c3b8;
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
