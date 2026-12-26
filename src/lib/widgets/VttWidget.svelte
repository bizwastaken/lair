<script lang="ts">
  import { api } from '../api';
  import Icon from '../components/Icon.svelte';
  import { app } from '../store.svelte';
  import { mapPicture } from '../../modules/vtt/picture';
  import { defaultGround } from '../../modules/vtt/grounds';
  import type { BattleMap } from '../types';

  let maps = $state<BattleMap[]>([]);
  api.listBattlemaps().then((m) => (maps = m));
  const chosen = $derived(maps.find((m) => m.id === app.settings.tableMap));
  const image = $derived(chosen ? chosen.image : defaultGround(app.settings['battle.blank'] as Parameters<typeof defaultGround>[0]));
</script>

<div class="vtt">
  <button class="view" style:background-image={image ? `url("${mapPicture(image)}")` : undefined} onclick={() => app.go({name:'table'})}>
    {#if !chosen && !image}
      <span class="empty"><Icon name="map" size={22} stroke={1.4} /> Default map</span>
    {/if}
  </button>
  <div class="foot">
    {#if maps.length}
      <select value={chosen?.id??''} onchange={(e) => app.setSetting('tableMap', e.currentTarget.value)}>
        <option value="">Default map</option>
        {#each maps as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
      </select>
    {:else}
      <span class="muted">{chosen?.name ?? 'No battlemaps yet'}</span>
    {/if}
    <button class="btn sm" onclick={() => app.go({ name: 'table' })}><Icon name="swords" size={13} /> Open the VTT</button>
  </div>
</div>

<style>
  .vtt {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
  }
  .view {
    flex: 1;
    min-height: 0;
    display: grid;
    place-items: center;
    border-radius: var(--radius-sm);
    background: color-mix(in srgb, var(--ink) 4%, transparent) center / cover no-repeat;
    border: 1px solid var(--line);
  }
  .view:hover {
    border-color: var(--line-strong);
  }
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--ink-3);
  }
  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 13px;
  }
  select {
    padding: 4px 8px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--bg-raised);
    color: var(--ink);
    font: inherit;
    font-size: 13px;
  }
</style>
