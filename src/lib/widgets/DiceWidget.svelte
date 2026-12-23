<script lang="ts">
  // Dice: a button for each die, or type any roll (2d6+3, 4d6kh3, 2d20kl1).
  // Rolls made on a stat block land in the same log.
  import { app } from '../store.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import { roll, natural, type Roll } from '../tools/dice';

  let expr = $state('');
  let wrong = $state(false);
  // How far back the up arrow has gone through earlier typed rolls.
  let back = $state(-1);
  let typed = $state<string[]>([]);
  const log = $derived(app.sidekick.dice);
  const saved = $derived((app.settings.savedRollsV1 as string[] | undefined) ?? []);
  const DICE = $derived(app.prefs.diceSet.map(Number));

  function go(e: string, label?: string) {
    const r = roll(e);
    if (r) app.logRoll(label ? { ...r, label } : r);
    return !!r;
  }
  function submit() {
    const text = expr.trim();
    if (!text) return;
    wrong = !go(text);
    if (wrong) return;
    typed = [text, ...typed.filter((t) => t !== text)].slice(0, 20);
    back = -1;
    expr = '';
  }
  function keys(e: KeyboardEvent) {
    if (e.key === 'Enter') return submit();
    if ((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || !typed.length) return;
    e.preventDefault();
    back = Math.max(-1, Math.min(typed.length - 1, back + (e.key === 'ArrowUp' ? 1 : -1)));
    expr = typed[back] ?? '';
    wrong = false;
  }
  const save = (list: string[]) => app.setSetting('savedRollsV1', list);
  function several(e: MouseEvent, sides: number) {
    showMenu(e, [2, 3, 4, 5, 6, 8, 10].map((n) => ({ label: `${n}d${sides}`, run: () => void go(`${n}d${sides}`) })));
  }
  function savedMenu(e: MouseEvent, text: string) {
    showMenu(e, [
      { head: text, icon: 'dices' },
      { label: 'Roll', icon: 'dices', run: () => void go(text) },
      { label: 'Remove from saved rolls', icon: 'x', run: () => save(saved.filter((s) => s !== text)) },
    ]);
  }
  function rollMenu(e: MouseEvent, r: Roll) {
    showMenu(e, [
      { label: 'Roll again', icon: 'rotate-ccw', hint: r.expr, run: () => void go(r.expr, r.label) },
      { label: 'Save this roll', icon: 'star', disabled: saved.includes(r.expr), run: () => save([...saved, r.expr]) },
      { label: 'Copy result', icon: 'copy', run: async () => {
        try { await navigator.clipboard.writeText(`${r.label ?? r.expr}: ${r.total}`); app.notify('Copied.'); }
        catch { app.notify('Could not reach the clipboard.', 'error'); }
      } },
      { sep: true },
      { label: 'Clear the log', icon: 'eraser', run: () => { app.sidekick.dice = []; } },
    ]);
  }
  const working = (r: Roll) => r.parts.map((p) => p.rolls.map((x, j) => (p.kept[j] ? x : `(${x})`)).join(' ')).join(' | ') + (r.mod ? ` ${r.mod > 0 ? '+' : '−'} ${Math.abs(r.mod)}` : '');
</script>

<div class="dice">
  {#if DICE.length}<div class="quick">
    {#each DICE as n}<button title="Right-click to roll several" onclick={() => go(`1d${n}`)} oncontextmenu={(e) => several(e, n)}>d{n}</button>{/each}
  </div>{/if}
  {#if app.prefs.diceEdge}<div class="quick">
    <button onclick={() => go('2d20kh1')}>Advantage</button>
    <button onclick={() => go('2d20kl1')}>Disadvantage</button>
  </div>{/if}
  {#if saved.length}
    <div class="quick saved" aria-label="Saved rolls">
      {#each saved as text (text)}<button title="Right-click to remove" onclick={() => go(text)} oncontextmenu={(e) => savedMenu(e, text)}>{text}</button>{/each}
    </div>
  {/if}
  <input class="expr" aria-label="Roll" aria-invalid={wrong} placeholder="Type a roll, like 2d6+3, and press Enter" bind:value={expr} oninput={() => (wrong = false)} onkeydown={keys} />
  {#if wrong}<p class="wrong" role="status">Try something like 2d6+3, 4d6kh3 (keep the highest 3) or d20-1.</p>{/if}
  <ol class="log">
    {#each log as r, i}
      <li class:latest={i === 0} class:best={app.prefs.diceNaturals && natural(r) === 20} class:worst={app.prefs.diceNaturals && natural(r) === 1}>
        <button title="Click to roll again. Right-click for more." onclick={() => go(r.expr, r.label)} oncontextmenu={(e) => rollMenu(e, r)}>
          <b>{r.total}</b>
          <span>{#if r.label}<span class="for">{r.label}</span>{/if}<span class="muted">{r.expr}{#if app.prefs.diceWorking}: {working(r)}{/if}{#if natural(r)} · natural {natural(r)}{/if}</span></span>
        </button>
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
  .quick.saved button { flex: 0 1 auto; padding-inline: 10px; color: var(--accent); }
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
  .expr[aria-invalid='true'] { border-color: var(--danger); }
  .wrong { margin: 0; font-size: 12px; color: var(--danger); }
  .log {
    flex: 1;
    min-height: 0;
    overflow: auto;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .log button {
    display: flex;
    align-items: baseline;
    gap: 10px;
    width: 100%;
    padding: 3px 2px;
    text-align: left;
    font-size: 12.5px;
    color: var(--ink);
    border-radius: var(--radius-sm);
  }
  .log button:hover { background: var(--accent-soft); }
  .log b {
    min-width: 30px;
    font-family: var(--font-display);
    font-size: 18px;
    color: var(--ink-2);
  }
  .for { display: block; }
  .log li.latest b {
    font-size: 24px;
    color: var(--accent);
  }
  .log li.best b { color: var(--good); }
  .log li.worst b { color: var(--danger); }
</style>
