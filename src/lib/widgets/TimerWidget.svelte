<script lang="ts">
  // Table timer: presets, start/pause, nudge, reset.
  import { onDestroy } from 'svelte';
  import Icon from '../components/Icon.svelte';

  const PRESETS = [1, 3, 5, 10];
  let total = $state(60);
  let left = $state(60);
  let running = $state(false);
  let tick: ReturnType<typeof setInterval> | undefined;

  function set(min: number) {
    stop();
    total = left = min * 60;
  }
  function start() {
    if (left <= 0) left = total;
    running = true;
    const end = Date.now() + left * 1000;
    tick = setInterval(() => {
      left = Math.max(0, Math.round((end - Date.now()) / 1000));
      if (left === 0) stop();
    }, 250);
  }
  function stop() {
    running = false;
    clearInterval(tick);
  }
  function nudge(s: number) {
    const wasRunning = running;
    stop();
    left = Math.max(0, left + s);
    total = Math.max(total, left);
    if (wasRunning) start();
  }
  onDestroy(stop);

  const r = 44;
  const c = 2 * Math.PI * r;
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
</script>

<div class="timer">
  <div class="presets">
    {#each PRESETS as m}
      <button class="seg" class:on={total === m * 60} onclick={() => set(m)}>{m}m</button>
    {/each}
  </div>
  <div class="body">
    <svg viewBox="0 0 100 100" class="ring" class:done={left === 0}>
      <circle cx="50" cy="50" r={r} class="track" />
      <circle cx="50" cy="50" r={r} class="prog" stroke-dasharray={c} stroke-dashoffset={c * (1 - left / Math.max(1, total))} />
      <text x="50" y="57" text-anchor="middle">{fmt(left)}</text>
    </svg>
    <div class="ctrls">
      <button class="btn primary" onclick={() => (running ? stop() : start())}>
        <Icon name={running ? 'x' : 'chevron-right'} size={14} /> {running ? 'Pause' : 'Start'}
      </button>
      <div class="row">
        <button class="btn" onclick={() => nudge(-60)}>−1 min</button>
        <button class="btn" onclick={() => nudge(60)}>+1 min</button>
        <button class="btn" onclick={() => ((left = total), stop())}>Reset</button>
      </div>
    </div>
  </div>
</div>

<style>
  .timer {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .presets {
    display: flex;
    gap: 4px;
    justify-content: flex-end;
  }
  .seg {
    padding: 2px 9px;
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
  .body {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: 0;
  }
  .ring {
    height: 100%;
    max-height: 130px;
    aspect-ratio: 1;
    transform: rotate(-90deg);
  }
  .ring text {
    transform: rotate(90deg);
    transform-origin: 50px 50px;
    fill: var(--ink);
    font-size: 20px;
    font-weight: 600;
    font-family: var(--font-ui);
  }
  .track {
    fill: none;
    stroke: color-mix(in srgb, var(--ink) 7%, transparent);
    stroke-width: 6;
  }
  .prog {
    fill: none;
    stroke: var(--accent);
    stroke-width: 6;
    stroke-linecap: round;
    transition: stroke-dashoffset 0.25s linear;
  }
  .done .prog {
    stroke: var(--danger);
  }
  .ctrls {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .row .btn {
    height: 26px;
    padding: 0 8px;
    font-size: 11.5px;
    white-space: nowrap;
  }
</style>
