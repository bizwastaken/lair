<script lang="ts">
  import {app} from '../../lib/store.svelte';
  import {api} from '../../lib/api';
  import PaneButton from '../../lib/components/PaneButton.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import type {BattleMap} from '../../lib/types';
  import Battlefield from './Battlefield.svelte';
  import TvControls from './TvControls.svelte';
  import {tv} from './tv.svelte';
  import {ownKey} from './scenery';
  import {pickImage} from '../../lib/image';

  let maps=$state<BattleMap[]>();
  let id=$state(String(app.settings.tableMap??''));
  const selected=$derived(maps?.find(m=>m.id===id));
  const mapKey=$derived('battle.'+(selected?.id??'blank'));
  let removing=$state(false),busy=$state(false);
  let name=$state(''),image=$state('');
  $effect(()=>{name=selected?.name??'';image=selected?.image??'';removing=false});
  const world=app.worldPath;
  let settings=$state(false);
  function panel(open:boolean){tv.panel=open;if(open)settings=false;if(!open){tv.sizing=false;tv.ruler=false}}
  api.listBattlemaps().then(list=>{
    maps=list;
    if(!list.some(m=>m.id===id))id='';
  }).catch(()=>{maps=[];app.notify('Could not load battlemaps.','error')});

  function choose(next:string){
    id=next;
    removing=false;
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
      delete app.settings['battle.'+old];delete app.settings[ownKey(old)];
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
    <button class="btn small ghost" disabled={!maps||busy} onclick={add}>New battlemap</button>
    <button class="btn small ghost" class:live={tv.open&&!tv.black} aria-expanded={tv.panel} onclick={()=>panel(!tv.panel)}><Icon name="monitor" size={14}/>{!tv.open?'Player screen':tv.black?'TV is black':'TV is on'}</button>
    <button class="btn small ghost" class:live={settings} aria-expanded={settings} onclick={()=>{if(!settings)panel(false);settings=!settings}}><Icon name="settings" size={14}/>Settings</button>
    <PaneButton id="vtt" label="VTT"/>
  </header>
  {#snippet basics()}
    {#if selected}
    <form onsubmit={e=>{e.preventDefault();if(!removing)save({id,name,image})}}>
      {#if removing}
        <span>Delete {selected.name} and its tokens, grid, walls and fog?</span>
        <button class="btn small" type="button" onclick={()=>removing=false}>Keep</button>
        <button class="btn small danger" type="button" disabled={busy} onclick={remove}>Delete battlemap</button>
      {:else}
        <input class="input" bind:value={name} aria-label="Battlemap name" required/>
        <button class="btn small" type="button" onclick={async()=>{const src=await pickImage(4096);if(src)image=src}}>{image===selected.image?'Replace image':'Image selected'}</button>
        <button class="btn small primary" disabled={!name.trim()||busy||name===selected.name&&image===selected.image}>Save</button>
        <button class="btn small ghost danger" type="button" onclick={()=>removing=true}>Delete battlemap</button>
      {/if}
    </form>
    {/if}
  {/snippet}
  <div class="stage">
  {#if tv.panel}<TvControls id={mapKey} name={selected?.name??'the blank mat'} onclose={()=>panel(false)}/>{/if}
  {#if maps}
    {#key selected?.id}<Battlefield map={selected} bind:settings basics={selected?basics:undefined}/>{/key}
  {/if}
  </div>
</div>
<style>
  .stage{container:stage/inline-size;position:relative;flex:1;min-height:0;display:flex;flex-direction:column}
  .live{color:var(--accent)}
  .table{height:100%;display:flex;flex-direction:column;background:var(--bg-note)}
  header{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:6px 15px;border-bottom:1px solid var(--line);color:var(--accent);font-size:13px}
  form{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:13px}
  h1{font:600 24px var(--font-display);margin:4px auto 0 0;color:var(--ink)}
  select.input{width:clamp(140px,28%,320px);font-size:13px}
  form input{flex:1 0 100%}
</style>
