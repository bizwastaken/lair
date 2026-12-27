<script lang="ts">
  import {untrack} from 'svelte';
  import {app} from '../../lib/store.svelte';
  import {api} from '../../lib/api';
  import Row from '../../lib/settings/Row.svelte';
  import {mapPicture} from './picture';
  import PaneButton from '../../lib/components/PaneButton.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import type {BattleMap} from '../../lib/types';
  import MapLibrary,{library} from './MapLibrary.svelte';
  import {SHELF,change,putMap,readShelf} from './shelf';
  import Battlefield from './Battlefield.svelte';
  import TvControls from './TvControls.svelte';
  import {tv} from './tv.svelte';
  import {ownKey} from './scenery';
  import {pickMapFiles,readMap} from '../../lib/mapFile';
  import {menu,showMenu,type MenuItem} from '../../lib/contextmenu.svelte';
  import {groundImage,groundOf,grounds,isWide,mapName,squaresIn,tvSquares,type Ground} from './grounds';
  import {newScene,type Scene} from './scene';
  import {readStart} from './tablePrefs';

  let maps=$state<BattleMap[]>();
  let id=$state(String(app.settings.tableMap??''));
  const selected=$derived(maps?.find(m=>m.id===id));
  const mapKey=$derived('battle.'+(selected?.id??'blank'));
  let busy=$state(false);
  let field=$state<ReturnType<typeof Battlefield>>();
  const world=app.worldPath;
  let settings=$state(false);
  function panel(open:boolean){tv.panel=open;if(open)settings=false;if(!open){tv.sizing=false;tv.ruler=false}}
  api.listBattlemaps().then(list=>{
    maps=list;
    if(!list.some(m=>m.id===id))id='';
  }).catch(()=>{maps=[];app.notify('Could not load battlemaps.','error')});

  function choose(next:string){
    id=next;
    app.setSetting('tableMap',next).catch(()=>app.notify('Could not remember this battlemap.','error'));
  }
  // A place in Cartography can open one of its battlemaps while the VTT is in a window of its own.
  const asked=$derived(String(app.settings.tableMap??''));
  $effect(()=>{
    const next=asked;
    untrack(()=>{if(next&&next!==id&&maps?.some(m=>m.id===next))id=next});
  });
  /** Save a battlemap and open it, unless told to stay. `scene` is what a new one starts with. */
  async function save(map:BattleMap,{scene,stay}:{scene?:unknown;stay?:boolean}={}){
    if(world!==app.worldPath||busy||!map.name.trim())return;
    busy=true;
    try{
      const saved=await api.saveBattlemap({...map,name:map.name.trim()});
      if(world!==app.worldPath)return;
      if(scene)await app.setSetting('battle.'+saved.id,scene).catch(()=>{});
      maps=[...(maps??[]).filter(m=>m.id!==saved.id),saved].sort((a,b)=>a.name.localeCompare(b.name));
      if(!stay)choose(saved.id);
      return saved;
    }catch{app.notify('Could not save this battlemap. Check available storage.','error')}
    finally{busy=false}
  }
  const taken=()=>(maps??[]).map(m=>m.name);
  /** File a new map under the folder it was added to, and show that folder open. */
  async function fileUnder(map:BattleMap|undefined,folder:string){
    if(!map||!folder)return;
    await app.setSetting(SHELF,change(putMap(readShelf(app.settings[SHELF]),map.id,folder),folder,{closed:false})).catch(()=>app.notify('Could not save the library.','error'));
  }
  /** One map opens straight away. Several go into the library. */
  async function addPictures(files:File[],folder=''){
    let added=0;
    for(const file of files){
      const picture=await readMap(file);
      if(world!==app.worldPath)return;
      if(!picture)continue;
      // Squares named in the file set the grid.
      const across=squaresIn(picture.name,picture.width,picture.height);
      const saved=await save({id:'',name:mapName(picture.name,taken()),image:picture.url},{stay:files.length>1,scene:across?{...newScene(),...readStart(app.settings.vttStartV1),grid:across}:undefined});
      if(saved){added++;await fileUnder(saved,folder)}
    }
    if(files.length>1&&added)library.open=true;
    if(files.length>1&&added)app.notify(added===1?'1 battlemap added to your library.':added+' battlemaps added to your library.');
  }
  const duplicate=(map:BattleMap)=>save({id:'',name:mapName(map.name,taken()),image:map.image},{stay:true,scene:app.settings['battle.'+map.id]?$state.snapshot(app.settings['battle.'+map.id]):undefined});
  const addGround=async(kind:Ground,folder:string)=>fileUnder(await save({id:'',name:mapName(grounds[kind][0],taken()),image:groundImage(kind)}),folder);
  const kinds=Object.entries(grounds) as [Ground,(typeof grounds)[Ground]][];
  /** A menu under the button that opened it. */
  function under(e:MouseEvent,items:MenuItem[]){
    const at=(e.currentTarget as Element).getBoundingClientRect();
    showMenu(e,items);
    if(menu.open)menu.open={...menu.open,x:at.left,y:at.bottom+4};
  }
  const adding=(folder='')=>[
    {label:'Choose pictures or videos',icon:'image-plus',run:async()=>addPictures(await pickMapFiles(),folder)},{sep:true},
    ...kinds.map(([kind,[label,icon]])=>({label,icon,run:()=>addGround(kind,folder)}))] satisfies MenuItem[];
  /** A map already on one of the older 3:2 grounds stays that shape, so nothing on it moves. */
  const groundFor=(kind:Ground,now?:string)=>groundImage(kind,!groundOf(now)||isWide(now));
  // Changing the picture keeps the last one until another map is opened, in case it was a slip.
  let before=$state.raw<BattleMap&{squares?:Pick<Scene,'grid'|'dx'|'dy'>}>();
  async function swap(image:string,squares?:Pick<Scene,'grid'|'dx'|'dy'>){
    if(!selected||image===selected.image)return;
    const old=$state.snapshot(selected);
    await save({...old,image});
    if(selected?.image!==image)return;
    if(isWide(image)&&!isWide(old.image))squares={grid:tvSquares.across,dx:0,dy:0};
    before={...old,squares:squares&&field?.regrid(squares)};
  }
  // Pictures and videos dropped anywhere on the VTT become battlemaps.
  let over=$state(false);
  const files=(e:DragEvent)=>!!e.dataTransfer?.types.includes('Files');
  function drop(e:DragEvent){
    over=false;
    if(!files(e))return;
    e.preventDefault();e.stopPropagation();
    if(!busy)void addPictures([...e.dataTransfer!.files],(e.target as Element).closest?.('[data-folder]')?.getAttribute('data-folder')??'');
  }
  async function remove(map:BattleMap){
    if(busy||world!==app.worldPath)return false;
    busy=true;
    try{
      const old=map.id;
      await api.deleteBattlemap(old);
      if(world!==app.worldPath)return false;
      maps=maps?.filter(m=>m.id!==old);
      delete app.settings['battle.'+old];delete app.settings[ownKey(old)];
      if(tv.key==='battle.'+old)tv.clear();
      if(before?.id===old)before=undefined;
      if(id===old)choose('');
      return true;
    }catch{app.notify('Could not delete this battlemap.','error');return false}
    finally{busy=false}
  }
</script>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="table" ondragovercapture={e=>{if(files(e)){e.preventDefault();over=true}}} ondragleave={e=>{if(!(e.currentTarget as Element).contains(e.relatedTarget as Node))over=false}} ondropcapture={drop}>
  <header>
    <Icon name="swords" size={19}/><h1>VTT</h1>
    <span class="title" title={selected?.name}>{maps?selected?.name??'Default map':''}</span>
    <button class="btn small ghost" title="Clear what you have put on this map" aria-haspopup="menu" disabled={!field?.clearable().length} onclick={e=>under(e,field!.clearable())}><Icon name="eraser" size={14}/><span class="word">Clear</span></button>
    <button class="btn small ghost" class:live={tv.open&&!tv.black} aria-expanded={tv.panel} onclick={()=>panel(!tv.panel)}><Icon name="monitor" size={14}/>{!tv.open?'Player screen':tv.black&&!tv.card?'Screen hidden':'Screen live'}</button>
    {#if tv.open&&(!tv.black||tv.card||tv.key===mapKey)}<button class="btn small" title={tv.black&&!tv.card?'Show this map on the player screen':'Hide the map from players (B)'} onclick={()=>tv.black&&!tv.card?tv.showMap():tv.blackout()}>{tv.black&&!tv.card?'Show map':'Hide map'}</button>{/if}
    <button class="btn small ghost" title="Battlemap settings" class:live={settings} aria-expanded={settings} onclick={()=>{if(!settings)panel(false);settings=!settings}}><Icon name="settings" size={14}/><span class="word">Settings</span></button>
    <PaneButton id="vtt" label="VTT"/>
    <button class="btn small" title="Battlemap library" class:primary={library.open} aria-expanded={library.open} onclick={()=>library.open=!library.open}><Icon name="library" size={14}/><span class="word">Library</span></button>
  </header>
  {#snippet basics()}
    {#if selected}
      <Row label="Name"><input class="input" aria-label="Battlemap name" value={selected.name} onchange={e=>{const name=e.currentTarget.value.trim();if(name&&selected)void save({...selected,name});else e.currentTarget.value=selected?.name??''}}/></Row>
      <Row label="Map">
        <div class="looks">
          <button type="button" aria-pressed={!groundOf(selected.image)&&!!selected.image} disabled={busy} onclick={async()=>{const [file]=await pickMapFiles(false),p=file&&await readMap(file);if(p)await swap(p.url)}}>{#if selected.image&&!groundOf(selected.image)}<img src={mapPicture(selected.image)} alt=""/>{:else}<span><Icon name="image-plus" size={18}/></span>{/if}{groundOf(selected.image)||!selected.image?'Picture or video':'Replace'}</button>
          {#each kinds as [kind,[label]]}<button type="button" aria-pressed={groundOf(selected.image)===kind} disabled={busy} onclick={()=>swap(groundFor(kind,selected?.image))}><img src={mapPicture(groundImage(kind))} alt=""/>{label}</button>{/each}
        </div>
      </Row>
      {#if before&&before.id===selected.id&&before.image!==selected.image}<Row label="Changed by mistake?"><button class="btn small" disabled={busy} onclick={()=>before&&swap(before.image,before.squares)}>Restore previous map</button></Row>{/if}
    {:else}
      <Row label="Ground" hint="What shows when no battlemap is open. On a plain mat, players also see the walls you draw.">
        <div class="looks">
          {#each kinds as [kind,[label]]}<button type="button" aria-pressed={field?.ground()===kind} onclick={()=>field?.lay(kind)}><img src={mapPicture(groundImage(kind))} alt=""/>{label}</button>{/each}
          <button type="button" aria-pressed={!field?.ground()} onclick={()=>field?.lay()}><span></span>Plain</button>
        </div>
      </Row>
    {/if}
  {/snippet}
  <div class="body">
  <div class="stage">
  {#if over}<div class="dropping">Drop to add to your library</div>{/if}
  {#if tv.panel}<TvControls id={mapKey} name={selected?.name??'the default map'} toParty={field?.toParty()} onclose={()=>panel(false)}/>{/if}
  {#if maps}
    {#key selected?.id}<Battlefield bind:this={field} map={selected} bind:settings {basics}/>{/key}
  {/if}
  </div>
  {#if library.open&&maps}<MapLibrary {maps} {id} {busy} {choose} {duplicate} {remove} {adding} add={e=>under(e,adding())} rename={(map,name)=>save({...map,name},{stay:true})}/>{/if}
  </div>
</div>
<style>
  .body{position:relative;flex:1;min-height:0;display:flex}
  .title{margin-right:auto;min-width:0;max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-left:12px;border-left:1px solid var(--line-strong);font:600 15px var(--font-display);color:var(--ink-2)}
  .stage{container:stage/inline-size;position:relative;flex:1;min-width:0;min-height:0;display:flex;flex-direction:column}
  .dropping{position:absolute;z-index:20;inset:10px;display:grid;place-items:center;pointer-events:none;font:600 22px var(--font-display);color:var(--ink);background:color-mix(in srgb,var(--bg-raised) 72%,transparent);border:2px dashed var(--accent);border-radius:12px}
  .looks{display:flex;flex-wrap:wrap;gap:8px}
  .looks button{display:grid;gap:4px;font:12px var(--font-ui);color:var(--ink-2);text-align:left}
  .looks img,.looks span{width:76px;height:52px;object-fit:cover;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-raised);display:grid;place-items:center}
  .looks button[aria-pressed=true]{color:var(--accent);font-weight:600}
  .looks button[aria-pressed=true] img{outline:2px solid var(--accent);outline-offset:1px}
  .live{color:var(--accent)}
  .table{container:table/inline-size;height:100%;display:flex;flex-direction:column;background:var(--bg-note)}
  header{position:relative;z-index:2;display:flex;gap:8px;align-items:center;padding:6px 15px;border-bottom:1px solid var(--line);color:var(--accent);font-size:13px}
  header>:global(:not(.title)){flex:none}
  /* One line at any width: the words go first, the icons stay. */
  @container table (max-width:700px){header{gap:4px;padding-inline:10px}.word{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden;white-space:nowrap}}
  @container table (max-width:430px){.title{visibility:hidden;padding:0;border:0}}
  h1{font:600 24px var(--font-display);margin:4px 4px 0 0;color:var(--ink)}
</style>
