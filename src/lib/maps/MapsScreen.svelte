<script lang="ts">
  // Atlas maps only.
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { MapSummary } from '../types';
  import Icon from '../components/Icon.svelte';
  import {ancestors,type MapIndex} from './atlas';
  import { pickImage } from '../image';

  let {place}:{place?:string}=$props();
  const note=$derived(place?app.pageById.get(place):undefined);
  let maps = $state<MapSummary[]>([]);
  let confirm = $state<string | null>(null);
  let directory=$state.raw<MapIndex>([]);
  let filter=$state('');
  const catalogue=$derived.by(()=>{
    const names=new Map(maps.map(m=>[m.id,m.name]));
    return maps.map(m=>{
      const parents=ancestors(m.id,directory).map(id=>names.get(id)).filter(Boolean).join(' › ');
      const nested=new Set(directory.find(d=>d.id===m.id)?.pins.flatMap(p=>p.map&&names.has(p.map)?[p.map]:[]));
      return {...m,parents,children:nested.size};
    }).filter(m=>[m.name,m.parents].join(' ').toLowerCase().includes(filter.trim().toLowerCase()));
  });
  async function load() {
    [maps,directory]=await Promise.all([api.listMaps(),api.mapPins()]);
  }
  load();

  async function create() {
    const image = await pickImage(4096);
    if (!image) return;
    try {
    const m = await api.saveMap({ name: `Map ${maps.length + 1}`, image });
    app.go({ name: 'map', id: m.id,place });
    } catch {app.notify('Could not save the map. Check available storage.','error')}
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
      <span class="label">Campaign atlas</span><h1 class="display">Cartography</h1>
      {#if note}<p class="muted">Choose a map for <strong>{note.title}</strong>, then click its position.</p>
      {:else}<p class="muted">Explore your world, chart routes and link settlements to their surroundings.</p>{/if}
    </div>
    <button class="btn primary" onclick={create}><Icon name="plus" size={14} /> New map</button>
  </header>
  {#if maps.length>1}<input class="input filter" type="search" aria-label="Search maps" placeholder="Search maps or parent regions…" bind:value={filter}/>{/if}
  <div class="grid">
    <button class="tile new" onclick={create}>
      <Icon name="image-plus" size={22} stroke={1.4} />
      <span>Choose a map image</span>
    </button>
    {#each catalogue as m (m.id)}
      <div class="tile">
        <button class="open" onclick={() => app.go({ name: 'map', id: m.id,place })}>
          <div class="thumb" style:background-image={m.image ? `url("${app.asset(m.image)}")` : ''}>
            {#if !m.image}<Icon name="map" size={26} stroke={1.3} />{/if}
          </div>
          <div class="meta">
            {#if m.parents}<small title={m.parents}>{m.parents}</small>{/if}
            <strong class="display">{m.name}</strong>
            <span class="muted">{m.pins === 1 ? '1 pin' : `${m.pins} pins`}{#if m.children} · {m.children} nested {m.children===1?'map':'maps'}{/if}</span>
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
  .filter{width:min(100%,390px);margin-bottom:18px}
  .meta small{font:12px var(--font-ui);margin:0 0 5px;color:var(--accent);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  header {flex-wrap:wrap}
  header>div{flex:1;min-width:270px}
  .meta strong{overflow-wrap:anywhere}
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
    background: var(--bg-note);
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
    width:100%;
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
    width:100%;
    padding: 10px 14px 12px;
    display: flex;
    flex-direction: column;
    background: var(--bg-note);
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
