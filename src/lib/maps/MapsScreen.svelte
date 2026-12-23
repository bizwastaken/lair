<script lang="ts">
  import Rose from './Rose.svelte';
  import {linkTitle} from '../links';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { MapSummary } from '../types';
  import Icon from '../components/Icon.svelte';
  import {ancestors,homeMap,type MapIndex} from './atlas';
  import {showMenu} from '../contextmenu.svelte';
  import { pickImage } from '../image';
  import {liveSpot} from './whereabouts';
  import type {PartyDesk} from '../party';

  let {place,list=false}:{place?:string;list?:boolean}=$props();
  let ready=$state(false);
  const note=$derived(place?app.pageById.get(place):undefined);
  let maps = $state<MapSummary[]>([]);
  let confirm = $state<string | null>(null);
  let directory=$state.raw<MapIndex>([]);
  let filter=$state('');
  let category=$state(''),sort=$state('recent');
  const query=$derived(filter.trim().toLowerCase());
  const facets=$derived([...new Set(maps.map(m=>m.category?.trim()||'').filter(Boolean))].sort());
  const count=$derived(maps.reduce((n,m)=>n+m.pins,0));
  const catalogue=$derived.by(()=>{
    const names=new Map(maps.map(m=>[m.id,m.name]));
    const pins=new Map(directory.map(m=>[m.id,m.pins]));
    const list=maps.filter(m=>!category||category===m.category?.trim()).map(m=>{
      const parents=ancestors(m.id,directory).map(id=>names.get(id)).filter(Boolean).join(' › ');
      const marks=pins.get(m.id)??[];
      const nested=new Set(marks.flatMap(p=>p.map&&names.has(p.map)?[p.map]:[]));
      const hits=query?marks.flatMap(p=>{
        const page=p.pageId?app.pageById.get(p.pageId):undefined;
        const title=page?.title||(p.title?linkTitle(p.title):'')||p.label||names.get(p.map??'')||'Unnamed pin';
        return [title,p.layer,page?.subtype].join(' ').toLowerCase().includes(query)?[{id:p.id,title}]:[];
      }):[];
      return {...m,parents,children:nested.size,hits};
    }).filter(m=>m.hits.length||[m.name,m.category,m.caption,m.parents].join(' ').toLowerCase().includes(query));
    return list.sort((a,b)=>sort==='recent'?b.updated-a.updated:a.name.localeCompare(b.name));
  });
  // The map that shows the party's place itself, not the ones it is nested in.
  const desk=$derived(app.settings.partyDeskV1 as PartyDesk|undefined);
  const partyAt=$derived(desk?.location);
  const spot=$derived.by(()=>{const at=liveSpot(desk);return at&&maps.some(m=>m.id===at.map)?at:undefined});
  const partyName=$derived(app.pageById.get((spot?.note??(spot?.name?'':partyAt?.note))??'')?.title??spot?.name??partyAt?.name);
  const partyMaps=$derived(new Set(spot?[spot.map]:partyAt?.note?directory.filter(m=>m.pins.some(p=>(p.pageId??app.pageByTitle.get(linkTitle(p.title??'').toLowerCase())?.id)===partyAt.note)).map(m=>m.id):[]));
  async function load() {
    [maps,directory]=await Promise.all([api.listMaps(),api.mapPins()]);
    ready=true;
  }
  // Cartography opens on the world itself. The list of maps is one step back.
  const home=$derived(homeMap(maps,directory,app.settings.homeMap));
  load().then(()=>{
    if(!list&&!place&&home&&app.view.name==='maps')app.view={name:'map',id:home};
  }).catch(()=>{ready=true;app.notify('Could not load your maps. Check the campaign folder.','error')});
  const setHome=(id:string)=>app.setSetting('homeMap',id).catch(()=>app.notify('Could not save that choice.','error'));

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
    category='';
    load();
  }
</script>

{#if ready&&(list||place||!home)}
<div class="maps fade-in">
  <header>
    <div class="crest"><Rose size={82}/></div>
    <div class="heading">
      <span class="kicker">Campaign atlas</span><h1 class="display">Cartography</h1>
    </div>
    <span class="totals">{maps.length} {maps.length===1?'map':'maps'} <i>◆</i> {count} {count===1?'pin':'pins'}</span>
    <button class="btn primary" onclick={create} title="Choose a map image"><Icon name="plus" size={15}/> New map</button>
  </header>
  {#if note}<p>Choose a map for <strong>{note.title}</strong>, then click its position.</p>{/if}
  {#if maps.length}
    <div class="filter">
      <label><Icon name="search" size={16}/><input type="search" aria-label="Search maps" placeholder="Find a map, place or layer…" bind:value={filter}/></label>
      <select class="input" aria-label="Sort maps" bind:value={sort}><option value="recent">Recently updated</option><option value="name">Name</option></select>
    </div>
    {#if facets.length}
      <div class="facets">
        {#each ['',...facets] as cat}
          <button aria-pressed={category===cat} onclick={()=>category=cat}>{cat||'All maps'}</button>
        {/each}
      </div>
    {/if}
    {#if !catalogue.length}
      <p>No matching maps. <button class="btn small" onclick={()=>{filter='';category=''}}>Clear filters</button></p>
    {/if}
  {:else}
    <button class="new" onclick={create}>
      <Icon name="image-plus" size={30} stroke={1.3}/>
      <strong>Choose a map image</strong>
      <span>Start with a world, a single settlement or a floor plan.</span>
      <span>Mark places, link their notes and nest more detailed maps inside.</span>
    </button>
  {/if}
  <div class="grid">
    {#each catalogue as m (m.id)}
      <div class="tile" role="group" aria-label={m.name} oncontextmenu={e=>showMenu(e,[
        {head:m.name,icon:'map'},
        {label:'Open',icon:'map',run:()=>app.go({name:'map',id:m.id,place})},
        {label:home===m.id?'Cartography opens here':'Open Cartography here',icon:'house',disabled:home===m.id&&app.settings.homeMap===m.id,run:()=>setHome(m.id)},
        {label:'Delete map',icon:'trash-2',danger:true,confirm:true,run:()=>del(m.id)}
      ])}>
        <button class="open" onclick={() => app.go({ name: 'map', id: m.id,place })}>
          <div class="thumb" style:background-image={m.image ? `url("${app.asset(m.image)}")` : ''}>
            {#if m.category?.trim()}<span class="badge">{m.category}</span>{/if}
            {#if !m.image}<Icon name="map" size={26} stroke={1.3} />{/if}
          </div>
          <div class="meta">
            {#if m.parents}<small title={m.parents}>{m.parents}</small>{/if}
            <strong class="display">{m.name}</strong>
            {#if m.caption}<span class="caption">{m.caption}</span>{/if}
            <span class="muted"><Icon name="map-pin" size={13}/> {m.pins === 1 ? '1 pin' : `${m.pins} pins`}{#if m.children} · {m.children} nested {m.children===1?'map':'maps'}{/if}{#if home===m.id&&maps.length>1} · Opens first{/if}</span>
            {#if partyMaps.has(m.id)}<span class="party"><Icon name="flag" size={13}/> The party is here: {partyName}</span>{/if}
          </div>
        </button>
        {#if !note&&m.hits.length}
          <div class="hits">
            {#each m.hits as hit}
              <button onclick={()=>app.go({name:'map',id:m.id,pin:hit.id})}><Icon name="map-pin" size={13}/>{hit.title}<Icon name="chevron-right" size={14}/></button>
            {/each}
          </div>
        {/if}
        {#if confirm === m.id}
          <div class="confirm"><button class="btn small" onclick={() => (confirm = null)}>Keep</button><button class="btn small danger" onclick={() => del(m.id)}>Delete</button></div>
        {:else}
          <button class="del btn icon small ghost" title="Delete map" onclick={() => (confirm = m.id)}><Icon name="trash-2" size={13} /></button>
        {/if}
      </div>
    {/each}
  </div>
</div>
{/if}

<style>
  .maps{max-width:1320px;margin:auto;padding:clamp(16px,3vw,42px);container-type:inline-size}
  header,.totals,.filter,.filter label,.facets,.hits button,.meta .muted{display:flex;align-items:center;gap:12px}
  header{flex-wrap:wrap;border-bottom:3px double var(--line-strong);padding-bottom:18px}
  .heading{flex:1}
  .crest,.kicker,.totals i,.meta small{color:var(--accent)}
  .kicker,.badge{font:650 11px var(--font-ui);text-transform:uppercase;letter-spacing:.13em}
  .totals{font:14px var(--font-ui);color:var(--ink-2);margin-right:8px}
  .totals i{font-size:8px}
  h1{font-size:clamp(33px,5cqw,48px);margin:2px 0 0;line-height:1.08}
  .new{display:grid;width:100%;min-height:300px;place-items:center;align-content:center;gap:8px;margin:26px auto;border:1px dashed var(--line-strong);background:var(--bg-note);padding:24px;color:var(--ink-2)}
  .new strong{color:var(--accent);font:600 25px var(--font-display)}
  .new:hover,.tile:hover{border-color:var(--accent)}
  .filter{justify-content:space-between;margin:20px 0;flex-wrap:wrap}
  .filter label{padding:0 12px;border:1px solid var(--line-strong);background:var(--bg-input);border-radius:var(--radius-sm);width:min(420px,100%);color:var(--ink-2)}
  .filter label:focus-within{outline:2px solid var(--accent)}
  .filter input{min-width:0;flex:1;background:none;border:0;outline:none;height:36px;color:var(--ink);font:14px var(--font-ui)}
  .filter select{width:auto;height:38px}
  .facets{gap:18px;flex-wrap:wrap;margin-bottom:18px;border-bottom:1px solid var(--line)}
  .facets button{padding:0 1px 8px;color:var(--ink-2);font:550 14px var(--font-ui);border-bottom:2px solid transparent;overflow-wrap:anywhere}
  .facets button[aria-pressed=true],.facets button:hover{color:var(--accent);border-color:currentColor}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,286px),1fr));gap:20px;align-items:start}
  .tile{position:relative;border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden;background:var(--bg-note);box-shadow:0 3px 8px #20140812}
  .open{display:block;text-align:left;width:100%;color:var(--ink)}
  .thumb{width:100%;aspect-ratio:1.68;position:relative;display:grid;place-items:center;background:var(--bg-app) center/cover;border-bottom:1px solid var(--line-strong)}
  .thumb::after{content:"";position:absolute;inset:7px;border:1px solid #ffefc9c4;box-shadow:0 0 0 1px #31190566;pointer-events:none}
  .badge{position:absolute;top:14px;left:14px;max-width:65%;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;color:var(--ink);background:var(--bg-note);padding:5px 8px}
  .meta{display:grid;gap:5px;padding:14px 16px 15px;overflow-wrap:anywhere}
  .meta small{font:12px var(--font-ui)}
  .meta strong{font-size:23px}
  .party{display:flex;align-items:center;gap:5px;color:var(--accent);font:600 13px var(--font-ui)}
  .meta .muted{font:13px var(--font-ui);gap:5px}
  .caption{color:var(--ink-2);font:italic 15px/1.4 var(--font-display);margin-bottom:4px}
  .del,.confirm{position:absolute;right:14px;top:14px;display:flex;gap:4px;background:var(--bg-note);color:var(--ink)}
  .tile:not(:hover,:focus-within) .del{opacity:0}
  .hits{border-top:1px solid var(--line);max-height:175px;overflow:auto}
  .hits button{padding:9px 15px;width:100%;color:var(--accent);text-align:left;overflow-wrap:anywhere}
  .hits button:hover{background:var(--bg-raised)}
  .hits button :global(svg:last-child){margin-left:auto}
  @container(max-width:620px){.totals,.crest{display:none}}
</style>
