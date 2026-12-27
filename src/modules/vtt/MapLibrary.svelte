<script lang="ts" module>
  /** Whether the library is showing. Kept while other pages are open. */
  export const library=$state({open:false});
</script>
<script lang="ts">
  // The battlemap library down the right side of the VTT: maps in folders, the way Foundry's sidebar does it.
  import {app} from '../../lib/store.svelte';
  import {showMenu,type MenuItem} from '../../lib/contextmenu.svelte';
  import {PRESETS,colorOf} from '../../lib/board/geometry';
  import Icon from '../../lib/components/Icon.svelte';
  import type {BattleMap} from '../../lib/types';
  import {thumb} from './picture';
  import type {Scene} from './scene';
  import {groundImage,grounds,offered,type Ground} from './grounds';
  import {SHELF,addFolder,arrange,change,dropFolder,forget,paths,pin,putFolder,putMap,readShelf,within,type Branch,type Folder,type Shelf} from './shelf';
  let {maps,id,busy,choose,rename,duplicate,remove,add,addGround}:{
    maps:BattleMap[];id:string;busy:boolean;choose:(id:string)=>void;rename:(map:BattleMap,name:string)=>void;
    duplicate:(map:BattleMap)=>Promise<BattleMap|undefined>;/** True once it is gone. */ remove:(map:BattleMap)=>Promise<boolean>;
    /** Choose pictures or videos, for a folder or none. */ add:(folder?:string)=>void;/** Make a battlemap of a picture that comes with the app. */ addGround:(kind:Ground)=>void;
  }=$props();
  const shelf=$derived(readShelf(app.settings[SHELF]));
  const current=$derived(maps.find(m=>m.id===id));
  let find=$state(''),list:HTMLDivElement;
  const shown=$derived(arrange(maps,shelf,find));
  /** The map or folder whose name is being typed. */
  let edit=$state.raw<{id:string;value:string}>();
  const store=(next:Shelf)=>app.setSetting(SHELF,next).catch(()=>app.notify('Could not save the library.','error'));

  function newFolder(parent=''){
    const id=crypto.randomUUID();
    find='';
    void store(addFolder(shelf,{id,name:'New folder',parent,colour:'',closed:false}));
    edit={id,value:'New folder'};
  }
  const allClosed=$derived(shelf.folders.every(f=>f.closed));
  const toggleAll=()=>{const closed=!allClosed;void store({...shelf,folders:shelf.folders.map(f=>({...f,closed}))})};
  function finish(){
    const done=edit;edit=undefined;
    const name=done?.value.trim();
    if(!done||!name)return;
    const map=maps.find(m=>m.id===done.id);
    if(map){if(name!==map.name)rename(map,name)}
    else void store(change(shelf,done.id,{name}));
  }
  function holds(m:BattleMap){
    const s=app.settings['battle.'+m.id] as Partial<Scene>|undefined;
    const count=(n:number|undefined,one:string)=>n?[n+' '+one+(n===1?'':'s')]:[];
    return [...count(s?.tokens?.length,'token'),...count(s?.notes?.length,'note')].join(', ');
  }
  /** Folders to move something to. A folder is never offered itself or what is inside it. */
  function places(at:string,move:(folder:string)=>void,skip?:string):MenuItem[]{
    const to=paths(shelf).filter(p=>!skip||!within(shelf.folders,p.id,skip));
    return [{label:'No folder',on:!at,run:()=>move('')},...(to.length?[{sep:true} as MenuItem]:[]),...to.map(p=>({label:p.name,on:p.id===at,run:()=>move(p.id)}))];
  }
  function mapMenu(e:MouseEvent,m:BattleMap){
    const at=shelf.where[m.id]??'';
    showMenu(e,[{head:m.name,icon:'map'},
      {label:'Open',icon:'swords',run:()=>choose(m.id)},
      {label:'Rename',icon:'pencil',run:()=>{edit={id:m.id,value:m.name}}},
      {label:shelf.pins.includes(m.id)?'Unpin':'Pin to the top',icon:'pin',run:()=>store(pin(shelf,m.id))},
      ...(shelf.folders.length?[{label:'Move to',icon:'folder',sub:places(at,f=>void store(putMap(shelf,m.id,f)))}]:[]),
      {label:'Duplicate',icon:'copy',run:async()=>{const copy=await duplicate(m);if(copy&&at)void store(putMap(shelf,copy.id,at))}},
      {sep:true},
      {label:'Delete',icon:'trash-2',danger:true,confirm:true,run:async()=>{if(await remove(m))void store(forget(shelf,m.id))}}]);
  }
  function folderMenu(e:MouseEvent,f:Folder){
    showMenu(e,[{head:f.name,icon:'folder'},
      {label:'Add map here',icon:'plus',run:()=>add(f.id)},
      {label:'New folder inside',icon:'folder-plus',run:()=>newFolder(f.id)},
      {label:'Rename',icon:'pencil',run:()=>{edit={id:f.id,value:f.name}}},
      ...(shelf.folders.length>1?[{label:'Move to',icon:'folder',sub:places(f.parent,p=>void store(putFolder(shelf,f.id,p)),f.id)}]:[]),
      {colours:['',...Object.keys(PRESETS)].map((value,i)=>({value,label:value?'Colour '+i:'No colour',colour:colorOf(value),on:f.colour===value})),pick:colour=>void store(change(shelf,f.id,{colour}))},
      {sep:true},
      {label:'Delete folder',icon:'trash-2',danger:true,hint:'Keeps its maps',run:()=>store(dropFolder(shelf,f.id))}]);
  }

  // Dragging a map or a folder. A picture from the computer is taken by the VTT, into the folder it is over.
  let drag=$state.raw<{id:string;folder:boolean}>();
  /** The folder under the pointer, empty for the top level, undefined when nothing would happen. */
  let over=$state<string>();
  const folderAt=(e:DragEvent)=>(e.target as Element).closest?.('[data-folder]')?.getAttribute('data-folder')??'';
  function hover(e:DragEvent){
    const at=folderAt(e),files=!!e.dataTransfer?.types.includes('Files');
    const fits=files||!!drag&&(drag.folder?!within(shelf.folders,at,drag.id)&&shelf.folders.find(f=>f.id===drag!.id)?.parent!==at:(shelf.where[drag.id]??'')!==at);
    over=fits?at:undefined;
    if(fits&&!files){e.preventDefault();e.dataTransfer!.dropEffect='move'}
  }
  function drop(e:DragEvent){
    if(drag&&over!==undefined){
      e.preventDefault();e.stopPropagation();
      const moved=drag.folder?putFolder(shelf,drag.id,over):putMap(shelf,drag.id,over);
      void store(over?change(moved,over,{closed:false}):moved);
    }
    drag=over=undefined;
  }
  function lift(e:DragEvent,id:string,folder:boolean){
    e.stopPropagation();
    e.dataTransfer!.effectAllowed='move';e.dataTransfer!.setData('text/plain','');
    drag={id,folder};
  }
  /** The VTT takes a dropped picture before the list hears of it, so watch the whole window for that. */
  function watch(el:HTMLElement){
    const win=el.ownerDocument.defaultView!,done=()=>{if(!drag)over=undefined};
    win.addEventListener('drop',done,true);
    return ()=>win.removeEventListener('drop',done,true);
  }
  const settle=()=>{drag=over=undefined};

  /** Up and down walk the rows, left and right close and open a folder. */
  function keys(e:KeyboardEvent){
    if(edit||!e.key.startsWith('Arrow'))return;
    const rows=[...list.querySelectorAll<HTMLButtonElement>('.row')],here=list.ownerDocument.activeElement as HTMLButtonElement,i=rows.indexOf(here);
    e.stopPropagation();
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();rows[i<0?0:Math.max(0,i+(e.key==='ArrowDown'?1:-1))]?.focus()}
    else if(here.ariaExpanded===(e.key==='ArrowLeft'?'true':'false')){e.preventDefault();here.click()}
  }
  function ready(el:HTMLInputElement){el.focus();el.select();el.scrollIntoView({block:'nearest'})}
</script>
{#snippet name(label:string)}
  <input class="edit" aria-label={label} maxlength="60" value={edit!.value} {@attach ready} oninput={e=>{if(edit)edit={...edit,value:e.currentTarget.value}}} onblur={finish}
    onkeydown={e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();finish()}else if(e.key==='Escape'){e.preventDefault();edit=undefined}}}/>
{/snippet}
{#snippet mapRow(m:BattleMap)}
  {@const inside=holds(m)}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="map" class:current={m.id===id} class:lifted={drag?.id===m.id} draggable={edit?.id!==m.id} ondragstart={e=>lift(e,m.id,false)} ondragend={settle} oncontextmenu={e=>mapMenu(e,m)}>
    {#snippet picture()}<span class="pic">{#if m.image}{#await thumb(m)}<i></i>{:then src}<img {src} alt="" draggable="false"/>{/await}{/if}</span>{/snippet}
    {#if edit?.id===m.id}{@render picture()}{@render name('Battlemap name')}
    {:else}
      <button class="row" aria-label={m.name} aria-current={m.id===id?'true':undefined} disabled={busy} onclick={()=>choose(m.id)}>
        {@render picture()}
        <span class="about"><b title={m.name}>{m.name}</b>{#if inside}<small>{inside}</small>{/if}</span>
        {#if shelf.pins.includes(m.id)}<span class="pinned" title="Pinned"><Icon name="pin" size={12}/></span>{/if}
      </button>
      <button class="more" title="Options" aria-label={'Options for '+m.name} aria-haspopup="menu" onclick={e=>mapMenu(e,m)}><Icon name="ellipsis" size={15}/></button>
    {/if}
  </div>
{/snippet}
{#snippet branch(b:Branch)}
  {@const f=b.folder}
  {@const open=!f.closed||!!find.trim()}
  <section data-folder={f.id} class:over={over===f.id} class:lifted={drag?.id===f.id} style:--tint={colorOf(f.colour)||null} class:tinted={!!f.colour}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="folder" draggable={edit?.id!==f.id} ondragstart={e=>lift(e,f.id,true)} ondragend={settle} oncontextmenu={e=>folderMenu(e,f)}>
      {#if edit?.id===f.id}<span class="sign"><Icon name="folder" size={15}/></span>{@render name('Folder name')}
      {:else}
        <button class="row" aria-expanded={open} aria-label={f.name+', '+b.count+(b.count===1?' battlemap':' battlemaps')} onclick={()=>store(change(shelf,f.id,{closed:!f.closed}))}>
          <span class="sign"><Icon name={open?'folder-open':'folder'} size={15}/></span><b>{f.name}</b><small>{b.count}</small>
        </button>
        <button class="more" title="Options" aria-label={'Options for '+f.name} aria-haspopup="menu" onclick={e=>folderMenu(e,f)}><Icon name="ellipsis" size={15}/></button>
      {/if}
    </div>
    {#if open}
      <div class="inside">
        {#each b.folders as inner (inner.folder.id)}{@render branch(inner)}{/each}
        {#each b.maps as m (m.id)}{@render mapRow(m)}{/each}
        {#if !b.folders.length&&!b.maps.length}<p class="none">Drag battlemaps here.</p>{/if}
      </div>
    {/if}
  </section>
{/snippet}
<aside aria-label="Battlemap library">
  <div class="top"><h2>Library</h2><button class="btn icon ghost" title="Close library" aria-label="Close library" onclick={()=>library.open=false}><Icon name="x" size={16}/></button></div>
  <div class="do">
    <button class="btn small primary" title="Choose pictures or videos" disabled={busy} onclick={()=>add()}><Icon name="plus" size={14}/>Add map</button>
    <button class="btn small" onclick={()=>newFolder()}><Icon name="folder-plus" size={14}/>New folder</button>
  </div>
  <div class="look">
    <label><Icon name="search" size={14}/><input type="search" placeholder="Search" aria-label="Search the library" bind:value={find}/></label>
    {#if shelf.folders.length}<button class="btn icon ghost" title={allClosed?'Open all folders':'Close all folders'} aria-label={allClosed?'Open all folders':'Close all folders'} onclick={toggleAll}><Icon name={allClosed?'chevrons-up-down':'chevrons-down-up'} size={15}/></button>{/if}
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="list" class:over={over===''} bind:this={list} ondragover={hover} ondragleave={e=>{if(!list.contains(e.relatedTarget as Node))over=undefined}} ondrop={drop} {@attach watch} onkeydown={keys}>
    {#each shown.folders as b (b.folder.id)}{@render branch(b)}{/each}
    {#each shown.maps as m (m.id)}{@render mapRow(m)}{/each}
    {#if !find.trim()}
      <div class="map" class:current={!current}><button class="row" aria-label="Default map" aria-current={!current?'true':undefined} disabled={busy} onclick={()=>choose('')}><span class="pic mat"></span><span class="about"><b>Default map</b></span></button></div>
      {#if !maps.length}<p>Add your first battlemap with <strong>Add map</strong>, or drop pictures and videos here.</p>{/if}
      <h3>Stock maps</h3>
      {#each offered as kind}
        {@const [label]=grounds[kind]}
        <div class="map"><button class="row" title={'Add a new battlemap on '+label.toLowerCase()} aria-label={'Add '+label} disabled={busy} onclick={()=>addGround(kind)}><span class="pic">{#await thumb({id:'stock',image:groundImage(kind)})}<i></i>{:then src}<img {src} alt="" draggable="false"/>{/await}</span><span class="about"><b>{label}</b></span><span class="pinned"><Icon name="plus" size={14}/></span></button></div>
      {/each}
    {:else if !shown.folders.length&&!shown.maps.length}<p>No matches.</p>{/if}
  </div>
</aside>
<style>
  aside{flex:none;display:flex;flex-direction:column;width:300px;min-height:0;border-left:1px solid var(--line-strong);background:var(--bg-raised);color:var(--ink);font:13px var(--font-ui)}
  @container table (max-width:760px){aside{position:absolute;z-index:15;inset:0 0 0 auto;max-width:100%;box-shadow:-10px 0 34px #0005}}
  .top{display:flex;align-items:center;justify-content:space-between;padding:10px 8px 6px 14px}
  h2{margin:0;font:650 20px/1 var(--font-display)}
  h3{margin:14px 0 4px;padding:10px 6px 0;border-top:1px solid var(--line);font:600 15px var(--font-display);color:var(--ink-2)}
  .do{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:2px 12px 8px}
  .do .btn{justify-content:center}
  .look{display:flex;align-items:center;gap:4px;padding:0 12px 8px}
  label{display:flex;align-items:center;gap:7px;flex:1;min-width:0;height:30px;padding:0 10px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-input);color:var(--ink-3)}
  label:focus-within{border-color:var(--accent)}
  input{flex:1;min-width:0;background:none;border:0;outline:0;font:inherit;color:var(--ink)}
  .list{flex:1;min-height:0;overflow-y:auto;padding:2px 8px 40px;border-top:1px solid var(--line)}
  .list.over{box-shadow:inset 0 0 0 2px var(--accent)}
  section{margin:4px 0;border-radius:var(--radius-sm)}
  section.over{outline:2px solid var(--accent);background:color-mix(in srgb,var(--accent) 10%,transparent)}
  .folder,.map{position:relative;display:flex;align-items:center;border-radius:var(--radius-sm)}
  .folder{background:color-mix(in srgb,var(--ink) 8%,transparent)}
  .tinted>.folder{background:color-mix(in srgb,var(--tint) 34%,transparent)}
  .folder:hover{background:color-mix(in srgb,var(--ink) 13%,transparent)}
  .tinted>.folder:hover{background:color-mix(in srgb,var(--tint) 46%,transparent)}
  .row{flex:1;min-width:0;display:flex;align-items:center;gap:9px;text-align:left;border-radius:inherit}
  .folder .row{padding:7px 32px 7px 9px}
  .folder>.sign{padding:7px 0 7px 9px}
  .sign{flex:none;display:flex;color:var(--accent)}
  .tinted>.folder .sign{color:var(--ink)}
  .folder small{margin-left:auto}
  .inside{margin-left:8px;padding:2px 0 2px 7px;border-left:2px solid color-mix(in srgb,var(--ink) 14%,transparent)}
  .tinted>.inside{border-color:color-mix(in srgb,var(--tint) 70%,transparent)}
  .map{margin:2px 0}
  .map .row{padding:4px 32px 4px 4px}
  .map:hover{background:color-mix(in srgb,var(--ink) 7%,transparent)}
  .map.current{background:color-mix(in srgb,var(--accent) 16%,transparent);box-shadow:inset 3px 0 var(--accent)}
  .map.current .row{padding-left:8px}
  .lifted{opacity:.45}
  .pic{flex:none;display:block;width:68px;height:44px;overflow:hidden;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-note)}
  .mat{background-image:linear-gradient(var(--line-strong) 1px,transparent 1px),linear-gradient(90deg,var(--line-strong) 1px,transparent 1px);background-size:11px 11px}
  img{display:block;width:100%;height:100%;object-fit:cover}
  .about{min-width:0}
  b{display:block;min-width:0;font:600 14px/1.25 var(--font-display);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  small{font:12px var(--font-ui);color:var(--ink-2)}
  .pinned{flex:none;display:flex;margin-left:auto;color:var(--accent)}
  .more{position:absolute;right:3px;top:50%;translate:0 -50%;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;color:var(--ink-2)}
  .more:hover{color:var(--accent);background:color-mix(in srgb,var(--ink) 10%,transparent)}
  .edit{margin:4px 8px;padding:4px 7px;border:1px solid var(--accent);border-radius:var(--radius-sm);background:var(--bg-input)}
  .row:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
  p{margin:0;padding:18px 14px;text-align:center;color:var(--ink-2)}
  p.none{padding:7px;text-align:left;font-size:12px;color:var(--ink-3)}
</style>
