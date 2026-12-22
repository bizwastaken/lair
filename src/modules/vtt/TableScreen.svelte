<script lang="ts">
  import {app} from '../../lib/store.svelte';
  import {api} from '../../lib/api';
  import PaneButton from '../../lib/components/PaneButton.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import type {BattleMap} from '../../lib/types';
  import Battlefield from './Battlefield.svelte';
  import TvSize from './TvSize.svelte';
  import TvControls from './TvControls.svelte';
  import {tv} from './tv.svelte';
  import {pickImage} from '../../lib/image';

  let maps=$state<BattleMap[]>();
  let id=$state(String(app.settings.tableMap??''));
  const selected=$derived(maps?.find(m=>m.id===id));
  const mapKey=$derived('battle.'+(selected?.id??'blank'));
  let editing=$state(false),removing=$state(false),busy=$state(false);
  let name=$state(''),image=$state('');
  const world=app.worldPath;
  api.listBattlemaps().then(list=>{
    maps=list;
    if(!list.some(m=>m.id===id))id='';
  }).catch(()=>{maps=[];app.notify('Could not load battlemaps.','error')});

  function choose(next:string){
    id=next;
    editing=removing=false;
    app.setSetting('tableMap',next).catch(()=>app.notify('Could not remember this battlemap.','error'));
  }
  async function save(map:BattleMap){
    if(world!==app.worldPath||busy||!map.name.trim())return;
    busy=true;
    try{
      const saved=await api.saveBattlemap({...map,name:map.name.trim()});
      if(world!==app.worldPath)return;
      maps=[...(maps??[]).filter(m=>m.id!==saved.id),saved].sort((a,b)=>a.name.localeCompare(b.name));
      choose(saved.id);
    }catch{app.notify('Could not save this battlemap. Check available storage.','error')}
    finally{busy=false}
  }
  async function add(){
    const src=await pickImage(4096);
    if(!src||world!==app.worldPath)return;
    let n=1;
    while(maps?.some(m=>m.name==='Battlemap '+n))n++;
    await save({id:'',name:'Battlemap '+n,image:src});
  }
  async function remove(){
    if(!selected||busy||world!==app.worldPath)return;
    busy=true;
    try{
      const old=selected.id;
      await api.deleteBattlemap(old);
      if(world!==app.worldPath)return;
      maps=maps?.filter(m=>m.id!==old);
      delete app.settings['battle.'+old];
      if(tv.key==='battle.'+old)tv.clear();
      choose('');
    }catch{app.notify('Could not remove this battlemap.','error')}
    finally{busy=false}
  }
</script>
<div class="table">
  <header>
    <Icon name="swords" size={19}/><h1>VTT</h1>
    <select class="input" aria-label="Battle map" disabled={busy} value={id} onchange={e=>choose(e.currentTarget.value)}>
      <option value="">Blank battle mat</option>
      {#each maps??[] as m}<option value={m.id}>{m.name}</option>{/each}
    </select>
    {#if selected}
      <button class="btn icon ghost" title="Battlemap settings" aria-expanded={editing} onclick={()=>{name=selected!.name;image=selected!.image;editing=!editing;removing=false}}><Icon name="pencil" size={15}/></button>
    {/if}
    <button class="btn small primary" disabled={!maps||busy} onclick={add}><Icon name="plus" size={14}/>New battlemap</button>
    {#if !tv.open}<button class="btn small" title="Open the players' screen for your TV" onclick={()=>{tv.show();if(tv.open)tv.key=mapKey}}><Icon name="monitor" size={14}/>Player screen</button>{/if}
    <button class="btn small" title="How big the players' screen is" aria-expanded={tv.sizing} onclick={()=>{tv.sizing=!tv.sizing;tv.ruler=false}}>Screen size {tv.setup.diagonal}″</button>
    <PaneButton id="vtt" label="VTT"/>
  </header>
  {#if editing&&selected}
    <form onsubmit={e=>{e.preventDefault();if(!removing)save({id,name,image})}}>
      {#if removing}
        <span>Delete {selected.name} and its tokens, grid, walls and fog?</span>
        <button class="btn small" type="button" onclick={()=>removing=false}>Keep</button>
        <button class="btn small danger" type="button" disabled={busy} onclick={remove}>Delete battlemap</button>
      {:else}
        <input class="input" bind:value={name} aria-label="Battlemap name" required/>
        <button class="btn small" type="button" onclick={async()=>{const src=await pickImage(4096);if(src)image=src}}>{image===selected.image?'Replace image':'Image selected'}</button>
        <button class="btn small primary" disabled={!name.trim()||busy}>Save</button>
        <button class="btn small" type="button" onclick={()=>editing=false}>Cancel</button>
        <button class="btn icon ghost" type="button" title="Remove battlemap" onclick={()=>removing=true}><Icon name="trash-2" size={14}/></button>
      {/if}
    </form>
  {/if}
  {#if tv.sizing}<TvSize/>{/if}
  {#if tv.open}<TvControls id={mapKey} name={selected?.name??'the blank mat'}/>{/if}
  {#if maps}
    {#key selected?.id}<Battlefield map={selected}/>{/key}
  {/if}
</div>
<style>
  .table{height:100%;display:flex;flex-direction:column;background:var(--bg-note)}
  header,form{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:10px 15px;border-bottom:1px solid var(--line-strong);color:var(--accent);font-size:13px}
  form{background:var(--bg-raised)}
  h1{font:600 24px var(--font-display);margin:4px auto 0 0;color:var(--ink)}
  select.input{width:clamp(140px,28%,320px);font-size:13px}
  form input{flex:1;min-width:150px}
</style>
