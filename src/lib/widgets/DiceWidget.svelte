<script lang="ts">
  // Dice: quick buttons for each die, or type any roll (2d6+3, 4d6kh3, 2d20kl1).
  import { app } from '../store.svelte';
  import { roll } from '../tools/dice';

  let expr = $state('');
  const log = $derived(app.sidekick.dice);
  const DICE = [4, 6, 8, 10, 12, 20, 100];

  function go(e: string) {
    const r = roll(e);
    if (r) app.sidekick.dice = [r, ...log].slice(0, 30);
  }
</script>

<div class="dice">
  <div class="quick">
    {#each DICE as n}<button onclick={() => go(`1d${n}`)}>d{n}</button>{/each}
  </div>
  <div class="quick">
    <button onclick={() => go('2d20kh1')}>Advantage</button>
    <button onclick={() => go('2d20kl1')}>Disadvantage</button>
  </div>
  <input class="expr" placeholder="Type a roll, like 2d6+3, and press Enter" bind:value={expr} onkeydown={(e) => e.key === 'Enter' && go(expr)} />
  <ol class="log">
    {#each log as r, i}
      <li class:latest={i === 0}>
        <b>{r.total}</b>
        <span class="muted">{r.expr}: {r.parts.map((p) => p.rolls.map((x, j) => (p.kept[j] ? x : `(${x})`)).join(' ')).join(' | ')}{r.mod ? ` ${r.mod > 0 ? '+' : '−'} ${Math.abs(r.mod)}` : ''}</span>
      </li>
    {/each}
  </ol>
</div>

<style>
  .dice {
    display: flex;
    flex-direction: column;
    gap: 8px;
    height: 100%;
  }
  .quick {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .quick button {
    flex: 1;
    padding: 6px 4px;
    border: 1px solid var(--line);
    border-radius: 6px;
    font-size: 12.5px;
    color: var(--ink-2);
  }
  .quick:first-child button { background:var(--bg-input); font-weight:550; color:var(--ink); }
  .quick button:hover {
    border-color: var(--accent);
    color: var(--ink);
  }
  .expr {
    padding: 7px 9px;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    background: var(--bg-note);
    color: var(--ink);
    font: inherit;
    font-size: 13px;
  }
  .log {
    flex: 1;
    min-height: 0;
    overflow: auto;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .log li {
    display: flex;
    align-items: baseline;
    gap: 10px;
    padding: 3px 2px;
    font-size: 12.5px;
  }
  .log b {
    min-width: 30px;
    font-family: var(--font-display);
    font-size: 18px;
    color: var(--ink-2);
  }
  .log li.latest b {
    font-size: 24px;
    color: var(--accent);
  }
</style>
