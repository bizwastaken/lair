<script lang="ts">
  // All maps in the world.
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { MapSummary } from '../types';
  import Icon from '../components/Icon.svelte';
  import { pickImage } from '../image';

  let maps = $state<MapSummary[]>([]);
  let confirm = $state<string | null>(null);
  async function load() {
    maps = await api.listMaps();
  }
  load();

  async function create() {
    const image = (await pickImage(4096)) ?? '';
    const m = await api.saveMap({ name: `Map ${maps.length + 1}`, image });
    app.go({ name: 'map', id: m.id });
  }
  async function del(id: string) {
    await api.deleteMap(id);
    confirm = null;
    load();
  }
</script>

<div class="maps fade-in">
  <header>
    <div>
      <h1 class="display">Maps</h1>
      <p class="muted">Drop pins on your maps and link them to pages. A pin can open another map, so a region can lead to a town and a town to a building.</p>
    </div>
    <button class="btn primary" onclick={create}><Icon name="plus" size={14} /> New map</button>
  </header>
  <div class="grid">
    <button class="tile new" onclick={create}>
      <Icon name="image-plus" size={22} stroke={1.4} />
      <span>Choose a map image</span>
    </button>
    {#each maps as m (m.id)}
      <div class="tile">
        <button class="open" onclick={() => app.go({ name: 'map', id: m.id })}>
          <div class="thumb" style:background-image={m.image ? `url("${app.asset(m.image)}")` : ''}>
            {#if !m.image}<Icon name="map" size={26} stroke={1.3} />{/if}
          </div>
          <div class="meta">
            <strong class="display">{m.name}</strong>
            <span class="muted">{m.pins === 1 ? '1 pin' : `${m.pins} pins`}</span>
          </div>
        </button>
        {#if confirm === m.id}
          <div class="confirm"><button class="btn small" onclick={() => (confirm = null)}>Keep</button><button class="btn small danger" onclick={() => del(m.id)}>Delete</button></div>
        {:else}
          <button class="del btn icon small ghost" title="Delete map" onclick={() => (confirm = m.id)}><Icon name="trash-2" size={13} /></button>
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .maps {
    max-width: 1180px;
    margin: 0 auto;
    padding: 40px 40px 60px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 20px;
    margin-bottom: 22px;
  }
  h1 {
    font-size: 40px;
    margin: 0;
  }
  header p {
    margin: 4px 0 0;
    max-width: 62ch;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 14px;
  }
  .tile {
    position: relative;
    border-radius: 6px;
    border: 1px solid var(--line);
    overflow: hidden;
    background: var(--night-2, #141a24);
    min-height: 210px;
    display: flex;
    flex-direction: column;
  }
  .tile:hover {
    border-color: var(--line-strong);
  }
  .tile.new {
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: var(--ink-3);
    border-style: dashed;
    background: transparent;
  }
  .open {
    flex: 1;
    display: flex;
    flex-direction: column;
    text-align: left;
    color: var(--ink);
  }
  .thumb {
    flex: 1;
    min-height: 140px;
    display: grid;
    place-items: center;
    color: var(--ink-3);
    background-size: cover;
    background-position: center;
    filter: saturate(0.9);
  }
  .meta {
    padding: 10px 14px 12px;
    display: flex;
    flex-direction: column;
    background: color-mix(in srgb, var(--bg-app) 92%, transparent);
    border-top: 1px solid var(--line);
  }
  .meta strong {
    font-size: 19px;
  }
  .meta .muted {
    font-size: 12.5px;
  }
  .del {
    position: absolute;
    top: 6px;
    right: 6px;
  }
  .confirm {
    position: absolute;
    top: 6px;
    right: 6px;
    display: flex;
    gap: 4px;
  }
</style>
