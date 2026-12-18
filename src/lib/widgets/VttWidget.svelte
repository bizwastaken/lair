<script lang="ts">
  // The table's map spot: a window onto one of your maps, and the door to the
  // VTT once that module is in. Pick the map from the list under it.
  import { api } from '../api';
  import Icon from '../components/Icon.svelte';
  import { app } from '../store.svelte';
  import type { MapSummary } from '../types';

  let maps = $state<MapSummary[]>([]);
  api.listMaps().then((m) => (maps = m));
  const chosen = $derived(maps.find((m) => m.id === app.settings.tableMap) ?? maps[0]);
</script>

<div class="vtt">
  <button class="view" style:background-image={chosen?.image ? `url("${app.asset(chosen.image)}")` : undefined} onclick={() => (chosen ? app.go({ name: 'map', id: chosen.id }) : app.go({ name: 'maps' }))}>
    {#if !chosen}
      <span class="empty"><Icon name="map" size={22} stroke={1.4} /> Add a map in Maps and it shows here.</span>
    {/if}
  </button>
  <div class="foot">
    {#if maps.length > 1}
      <select value={chosen?.id} onchange={(e) => app.setSetting('tableMap', e.currentTarget.value)}>
        {#each maps as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
      </select>
    {:else}
      <span class="muted">{chosen?.name ?? 'No maps yet'}</span>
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
