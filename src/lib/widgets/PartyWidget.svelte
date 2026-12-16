<script lang="ts">
  // Party cards: every Character whose subtype is "Party member".
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { Page } from '../types';
  import Icon from '../components/Icon.svelte';

  let members = $state<Page[]>([]);

  const ids = $derived(app.pages.filter((p) => p.type_id === 'character' && p.subtype === 'Party member').map((p) => p.id + p.updated).join());

  $effect(() => {
    ids;
    const list = app.pages.filter((p) => p.type_id === 'character' && p.subtype === 'Party member');
    Promise.all(list.map((p) => api.getPage(p.id))).then((r) => (members = r.filter((x): x is Page => !!x)));
  });

  const v = (p: Page, k: string) => {
    const x = p.props[k];
    return x === undefined || x === null || x === '' ? '–' : String(x);
  };
  const hpPct = (p: Page) => {
    const hp = Number(p.props.hp), max = Number(p.props.hp_max);
    return hp > 0 && max > 0 ? Math.max(0, Math.min(100, (hp / max) * 100)) : 0;
  };

  async function addMember() {
    await app.newPage('character', '', { subtype: 'Party member' });
  }
</script>

<div class="party">
  {#each members as m (m.id)}
    <button class="card" onclick={() => app.go({ name: 'page', id: m.id })}>
      <span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>
      <div class="portrait" style:background-image={m.banner ? `url("${app.asset(m.banner)}")` : undefined}>
        {#if !m.banner}<Icon name="user-round" size={40} stroke={1.1} />{/if}
        <div class="ac"><span>{v(m, 'ac')}</span><small>AC</small></div>
      </div>
      <div class="info">
        <div class="name display">{m.title}</div>
        <div class="player">{v(m, 'player') === '–' ? '' : v(m, 'player')}</div>
        <div class="hp">
          <span class="hp-label">HP</span>
          <span class="hp-val">{v(m, 'hp')}{m.props.hp_max ? ` / ${m.props.hp_max}` : ''}</span>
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
    grid-auto-columns: minmax(170px, 1fr);
    gap: 14px;
    overflow-x: auto;
    padding: 2px;
  }
  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 6px;
    text-align: left;
    border-radius: 6px;
    border: 1px solid rgba(214, 181, 109, 0.45);
    background: linear-gradient(180deg, rgba(20, 22, 18, 0.85), rgba(12, 14, 11, 0.92));
    box-shadow: inset 0 0 0 3px rgba(12, 14, 11, 0.9), inset 0 0 0 4px rgba(214, 181, 109, 0.18);
    transition: transform 0.2s ease, box-shadow 0.2s ease;
    overflow: hidden;
  }
  .card:hover {
    transform: translateY(-3px);
    box-shadow: inset 0 0 0 3px rgba(12, 14, 11, 0.9), inset 0 0 0 4px rgba(214, 181, 109, 0.35), var(--shadow);
  }
  .corner {
    position: absolute;
    width: 12px;
    height: 12px;
    border-color: var(--gold);
    border-style: solid;
    z-index: 2;
    pointer-events: none;
  }
  .tl { top: 3px; left: 3px; border-width: 2px 0 0 2px; }
  .tr { top: 3px; right: 3px; border-width: 2px 2px 0 0; }
  .bl { bottom: 3px; left: 3px; border-width: 0 0 2px 2px; }
  .br { bottom: 3px; right: 3px; border-width: 0 2px 2px 0; }
  .portrait {
    position: relative;
    flex: 1 1 55%;
    min-height: 80px;
    display: grid;
    place-items: center;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.04) center 20% / cover;
    color: var(--ink-4);
    border-bottom: 1px solid rgba(214, 181, 109, 0.4);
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
    background: rgba(12, 14, 11, 0.85);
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
    color: #f6efdd;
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
    background: rgba(255, 255, 255, 0.07);
    margin: 4px 0 8px;
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: linear-gradient(90deg, #7fae6a, #a9d18e);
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
    background: rgba(12, 14, 11, 0.35);
  }
  .card.add:hover {
    color: var(--ink);
  }
</style>
