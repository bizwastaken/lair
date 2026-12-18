<script lang="ts">
  // Initiative tracker: the party comes from their pages, creatures from the
  // compendium. Type a number in the HP box and press Enter to deal damage,
  // +5 to heal, or t5 for temporary hit points.
  import Icon from '../components/Icon.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import { app } from '../store.svelte';
  import { compendium, crOf, type Entry } from '../tools/compendium.svelte';
  import { drawer } from '../tools/reference.svelte';
  import { CONDITIONS, initiative, type Combatant } from '../tools/initiative.svelte';
  import { signed } from '../tools/dice';

  initiative.sync();
  const c = $derived(initiative.combat);
  let q = $state('');
  let count = $state(1);
  let searching = $state(false);
  const hits = $derived(compendium.status === 'ready' && q.trim().length >= 2 ? compendium.search(q, ['monster'], 12) : []);
  let hpEdit = $state<Record<string, string>>({});

  function focusSearch() {
    searching = true;
    compendium.load();
  }

  function add(e: Entry) {
    initiative.addCreature(e, count);
    q = '';
    count = 1;
  }

  function addTyped() {
    if (hits[0]) return add(hits[0]);
    initiative.addCustom(q);
    q = '';
  }

  function applyHp(x: Combatant) {
    const t = (hpEdit[x.id] ?? '').trim();
    if (!t) return;
    const n = Number(t.replace(/^[+t]/i, ''));
    if (!Number.isFinite(n)) return;
    if (/^t/i.test(t)) initiative.update(x.id, { temp: Math.max(0, n) });
    else initiative.hurt(x.id, t.startsWith('+') ? -n : n);
    hpEdit[x.id] = '';
  }

  function open(x: Combatant, e: MouseEvent) {
    const entry = initiative.entry(x);
    if (entry) drawer.showEntry(entry);
    else if (x.page) app.openPage(x.page, e);
  }

  function rowMenu(e: MouseEvent, x: Combatant) {
    showMenu(e, [
      ...(x.slug || x.page ? [{ label: x.slug ? 'Show stat block' : 'Open page', icon: x.slug ? 'scroll-text' : 'file-text', run: () => open(x, e) }] : []),
      { label: 'Full health', icon: 'heart', run: () => initiative.update(x.id, { hp: x.max, temp: 0 }) },
      { label: x.hidden ? 'Show to players' : 'Hide from players', icon: x.hidden ? 'eye' : 'eye-off', run: () => initiative.update(x.id, { hidden: !x.hidden }) },
      { sep: true },
      ...CONDITIONS.map((k) => ({ label: `${x.conditions.includes(k) ? '✓ ' : ''}${k}`, run: () => initiative.toggleCondition(x.id, k) })),
      { sep: true },
      { label: 'Remove from fight', icon: 'x', danger: true, run: () => initiative.remove(x.id) },
    ]);
  }

  const pct = (x: Combatant) => (x.max ? Math.max(0, Math.min(100, (x.hp / x.max) * 100)) : 0);
</script>

<div class="init">
  <div class="bar">
    {#if c.started}
      <span class="round">Round {c.round}</span>
      <button class="btn sm" title="Previous turn" onclick={() => initiative.next(-1)}><Icon name="skip-back" size={13} /></button>
      <button class="btn primary sm" onclick={() => initiative.next(1)}>Next turn <Icon name="skip-forward" size={13} /></button>
      <button class="btn sm ghost end" onclick={() => initiative.end()}>End fight</button>
    {:else}
      <button class="btn sm" onclick={() => initiative.addParty()}><Icon name="users" size={13} /> Add party</button>
      <button class="btn sm" onclick={() => initiative.rollMissing()} disabled={!c.list.length}><Icon name="dices" size={13} /> Roll for creatures</button>
      <button class="btn primary sm end" onclick={() => initiative.start()} disabled={!c.list.length}><Icon name="swords" size={13} /> Start</button>
    {/if}
  </div>

  <div class="add">
    <Icon name="search" size={13} />
    <input
      class="q"
      placeholder={compendium.status === 'missing' ? 'Add by name (no compendium in this world)' : 'Add a creature from the compendium'}
      bind:value={q}
      onfocus={focusSearch}
      onblur={() => setTimeout(() => (searching = false), 150)}
      onkeydown={(e) => e.key === 'Enter' && addTyped()}
    />
    <input class="count" type="number" min="1" max="20" title="How many" bind:value={count} onfocus={focusSearch} onblur={() => setTimeout(() => (searching = false), 150)} onkeydown={(e) => e.key === 'Enter' && addTyped()} />
    {#if searching && hits.length}
      <div class="hits">
        {#each hits as h (h.slug)}
          <button onmousedown={(e) => e.preventDefault()} onclick={() => add(h)}>
            <span>{h.name}</span><span class="muted">CR {crOf(h) || '–'} · {h.source}</span>
          </button>
        {/each}
      </div>
    {:else if searching && compendium.status === 'loading'}
      <div class="hits"><p class="muted">Opening the compendium…</p></div>
    {/if}
  </div>

  <ol class="list">
    {#each c.list as x, i (x.id)}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <li class="row {x.side}" class:turn={c.started && i === c.turn} class:down={x.max > 0 && x.hp <= 0} oncontextmenu={(e) => rowMenu(e, x)}>
        <input
          class="ini"
          type="number"
          title={`Initiative (bonus ${signed(x.bonus)})`}
          value={x.init ?? ''}
          placeholder={signed(x.bonus)}
          onchange={(e) => initiative.update(x.id, { init: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) })}
        />
        <div class="who">
          <button class="name" onclick={(e) => open(x, e)}>{x.name}{#if x.hidden}<Icon name="eye-off" size={11} />{/if}</button>
          {#if x.conditions.length}
            <div class="conds">{#each x.conditions as k}<button class="cond" title="Remove" onclick={() => initiative.toggleCondition(x.id, k)}>{k}</button>{/each}</div>
          {/if}
        </div>
        <span class="ac" title="Armour class"><Icon name="shield" size={12} />{x.ac}</span>
        <div class="hp" title="Type damage and press Enter. +5 heals, t5 gives 5 temporary HP.">
          <div class="hpbar"><span style:width={`${pct(x)}%`}></span></div>
          <span class="hpn">{x.hp}{#if x.max}/{x.max}{/if}{#if x.temp}<em> +{x.temp}</em>{/if}</span>
          <input class="dmg" placeholder="±" bind:value={hpEdit[x.id]} onkeydown={(e) => e.key === 'Enter' && applyHp(x)} />
        </div>
      </li>
    {:else}
      <li class="empty muted">Add your party and a few creatures, then press Start. Right-click anyone for conditions.</li>
    {/each}
  </ol>
</div>

<style>
  .init {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .end {
    margin-left: auto;
  }
  .round {
    font-family: var(--font-display);
    font-size: 17px;
    color: var(--accent);
    margin-right: 4px;
  }
  .add {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 8px;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    color: var(--ink-3);
  }
  .add input {
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    outline: none;
  }
  .q {
    flex: 1;
    padding: 7px 0;
  }
  .count {
    width: 40px;
    text-align: right;
  }
  .hits {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% + 4px);
    z-index: 5;
    max-height: 260px;
    overflow: auto;
    padding: 4px;
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-sm);
    box-shadow: var(--shadow);
  }
  .hits p {
    margin: 6px 8px;
    font-size: 13px;
  }
  .hits button {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    padding: 6px 8px;
    border-radius: 6px;
    font-size: 13px;
    text-align: left;
    color: var(--ink);
  }
  .hits button:hover {
    background: var(--glass-soft);
  }
  .hits .muted {
    font-size: 12px;
    white-space: nowrap;
  }
  .list {
    flex: 1;
    min-height: 0;
    overflow: auto;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .row {
    display: grid;
    grid-template-columns: 46px 1fr auto 150px;
    align-items: center;
    gap: 10px;
    padding: 7px 8px;
    border-left: 3px solid transparent;
    border-bottom: 1px solid var(--line);
  }
  .row.party {
    border-left-color: color-mix(in srgb, var(--accent) 55%, transparent);
  }
  .row.foe {
    border-left-color: color-mix(in srgb, #c0504d 70%, transparent);
  }
  .row.turn {
    background: var(--accent-soft);
  }
  .row.down .name {
    text-decoration: line-through;
    color: var(--ink-4);
  }
  .ini {
    width: 46px;
    padding: 4px 6px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    text-align: center;
    appearance: textfield;
    -moz-appearance: textfield;
  }
  .ini::-webkit-inner-spin-button,
  .count::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
  .ini::placeholder {
    color: var(--ink-4);
    font-weight: 400;
    font-size: 13px;
  }
  .who {
    min-width: 0;
  }
  .name {
    display: flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    font-size: 14px;
    font-weight: 550;
    color: var(--ink);
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name:hover {
    color: var(--accent);
  }
  .conds {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-top: 3px;
  }
  .cond {
    padding: 0 6px;
    border-radius: 4px;
    font-size: 11px;
    background: color-mix(in srgb, var(--ink) 8%, transparent);
    color: var(--ink-2);
  }
  .cond:hover {
    text-decoration: line-through;
  }
  .ac {
    display: flex;
    align-items: center;
    gap: 3px;
    font-size: 13px;
    color: var(--ink-2);
  }
  .hp {
    display: grid;
    grid-template-columns: 1fr 44px;
    grid-template-rows: auto auto;
    gap: 2px 6px;
    align-items: center;
  }
  .hpbar {
    height: 5px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--ink) 8%, transparent);
    overflow: hidden;
  }
  .hpbar span {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width 0.3s ease;
  }
  .hpn {
    grid-row: 2;
    font-size: 12px;
    color: var(--ink-2);
  }
  .hpn em {
    color: var(--accent);
    font-style: normal;
  }
  .dmg {
    grid-row: 1 / 3;
    grid-column: 2;
    width: 44px;
    padding: 4px 6px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    text-align: center;
  }
  .empty {
    padding: 14px 4px;
    font-size: 13px;
  }
</style>
