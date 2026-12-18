<script lang="ts">
  // Party cards: every Character whose subtype is "Party member".
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { Page } from '../types';
  import Icon from '../components/Icon.svelte';
  import { pageMenu, showMenu } from '../contextmenu.svelte';

  let members = $state<Page[]>([]);

  const ids = $derived(app.pages.filter((p) => p.type_id === 'character' && p.subtype === 'Party member').map((p) => p.id + p.updated).join());

  $effect(() => {
    ids;
    const list = app.pages.filter((p) => p.type_id === 'character' && p.subtype === 'Party member');
    Promise.all(list.map((p) => api.getPage(p.id))).then((r) => (members = r.filter((x): x is Page => !!x)));
  });

  // Lair's own keys first, then the names the Obsidian party notes use.
  const ALIASES: Record<string, string[]> = { hp_max: ['hp_max', 'max_hp', 'maxhp'], init: ['init', 'init_bonus', 'initiative'], pp: ['pp', 'passive_perception'], pins: ['pins', 'passive_insight'], pinv: ['pinv', 'passive_investigation'] };
  const raw = (p: Page, k: string) => {
    for (const key of ALIASES[k] ?? [k]) {
      const x = p.props[key];
      if (x !== undefined && x !== null && x !== '') return x;
    }
    return undefined;
  };
  const v = (p: Page, k: string) => {
    const x = raw(p, k);
    if (x === undefined) return '–';
    if (k === 'init' && typeof x === 'number') return x >= 0 ? `+${x}` : String(x);
    return String(x);
  };
  const hpPct = (p: Page) => {
    const hp = Number(raw(p, 'hp')), max = Number(raw(p, 'hp_max'));
    return hp > 0 && max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  };

  async function addMember() {
    await app.newPage('character', '', { subtype: 'Party member' });
  }
</script>

<div class="party">
  {#each members as m (m.id)}
    <button class="card" data-page onclick={(e) => app.openPage(m.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(m.id))}>
      {#each ['tl', 'tr', 'bl', 'br'] as c}
        <svg class="corner {c}" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 22V8q0-6 6-6h14M6 22V11q0-5 5-5h11" /><path class="dot" d="M10 10l2-2 2 2-2 2z" /></svg>
      {/each}
      <svg class="mid top" viewBox="0 0 20 8" aria-hidden="true"><path d="M0 4h6l4-3 4 3h6M10 1v6" /></svg>
      <svg class="mid bottom" viewBox="0 0 20 8" aria-hidden="true"><path d="M0 4h6l4 3 4-3h6M10 1v6" /></svg>
      <div class="portrait" style:background-image={m.banner ? `url("${app.asset(m.banner)}")` : undefined}>
        {#if !m.banner}<Icon name="user-round" size={40} stroke={1.1} />{/if}
        <div class="ac"><span>{v(m, 'ac')}</span><small>AC</small></div>
      </div>
      <div class="info">
        <div class="name display">{m.title}</div>
        <div class="player">{v(m, 'player') === '–' ? '' : v(m, 'player')}</div>
        <div class="hp">
          <span class="hp-label">HP</span>
          <span class="hp-val">{raw(m, 'hp') !== undefined ? v(m, 'hp') + (raw(m, 'hp_max') !== undefined ? ` / ${raw(m, 'hp_max')}` : '') : v(m, 'hp_max')}</span>
        </div>
        <div class="bar"><span style:width={`${hpPct(m)}%`}></span></div>
        <div class="stats">
          <div><b>{v(m, 'init')}</b><small>Init</small></div>
          <div><b>{v(m, 'speed')}</b><small>Speed</small></div>
          <div><b>{v(m, 'pp')}</b><small>Perc</small></div>
          <div><b>{v(m, 'pins')}</b><small>Ins</small></div>
          <div><b>{v(m, 'pinv')}</b><small>Inv</small></div>
        </div>
      </div>
    </button>
  {/each}
  <button class="card add" onclick={addMember}>
    <Icon name="plus" size={22} />
    <span>{members.length ? 'Add party member' : 'Add your first party member'}</span>
  </button>
</div>

<style>
  .party {
    height: 100%;
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(150px, 180px);
    justify-content: start;
    align-items: start;
    gap: 14px;
    overflow-x: auto;
    padding: 2px;
  }
  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    max-height: 270px;
    min-height: 0;
    padding: 9px;
    text-align: left;
    border-radius: 2px;
    border: 1px solid var(--accent);
    background: var(--bg-raised);
    box-shadow: inset 0 0 0 4px var(--bg-raised), inset 0 0 0 5px color-mix(in srgb, var(--accent) 55%, transparent);
    transition: transform 0.2s ease;
    overflow: hidden;
  }
  .card:hover {
    transform: translateY(-2px);
  }
  .corner,
  .mid {
    position: absolute;
    z-index: 2;
    pointer-events: none;
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.3;
  }
  .corner {
    width: 22px;
    height: 22px;
  }
  .corner .dot {
    fill: var(--accent);
    stroke: none;
  }
  .tl { top: 1px; left: 1px; }
  .tr { top: 1px; right: 1px; transform: scaleX(-1); }
  .bl { bottom: 1px; left: 1px; transform: scaleY(-1); }
  .br { bottom: 1px; right: 1px; transform: scale(-1, -1); }
  .mid {
    left: calc(50% - 10px);
    width: 20px;
    height: 8px;
  }
  .mid.top { top: 1px; }
  .mid.bottom { bottom: 1px; }
  .portrait {
    position: relative;
    flex: 1 1 55%;
    min-height: 80px;
    display: grid;
    place-items: center;
    border-radius: 0;
    background: color-mix(in srgb, var(--ink) 4%, transparent) center 20% / cover;
    color: var(--ink-4);
    border-bottom: 1px solid var(--accent);
  }
  .ac {
    position: absolute;
    top: 6px;
    right: 6px;
    width: 34px;
    height: 40px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--bg-app) 85%, transparent);
    clip-path: polygon(0 0, 100% 0, 100% 72%, 50% 100%, 0 72%);
    color: var(--ink);
    font-weight: 600;
    font-size: 13px;
    line-height: 1;
  }
  .ac small {
    font-size: 8.5px;
    color: var(--ink-3);
    margin-top: 2px;
  }
  .info {
    padding: 8px 6px 4px;
  }
  .name {
    font-size: 20px;
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .player {
    font-size: 12px;
    color: var(--ink-3);
    min-height: 17px;
  }
  .hp {
    display: flex;
    gap: 6px;
    align-items: baseline;
    margin-top: 6px;
    font-size: 12px;
  }
  .hp-label {
    color: var(--ink-3);
    font-size: 10.5px;
    letter-spacing: 0.06em;
  }
  .bar {
    height: 4px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--ink) 7%, transparent);
    margin: 4px 0 8px;
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: #8fb47f;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    text-align: center;
  }
  .stats div {
    display: flex;
    flex-direction: column;
    border-left: 1px solid var(--line);
  }
  .stats div:first-child {
    border-left: 0;
  }
  .stats b {
    font-size: 13px;
    font-weight: 600;
  }
  .stats small {
    font-size: 9.5px;
    color: var(--ink-3);
  }
  .card.add {
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: var(--ink-3);
    border-style: dashed;
    border-color: var(--line-strong);
    box-shadow: none;
    background: none;
  }
  .card.add:hover {
    color: var(--ink);
  }
</style>
