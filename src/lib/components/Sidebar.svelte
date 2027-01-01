<script lang="ts">
  import {catalogFor,tableKey,type Edits} from '../tools/tableLibrary';
  import {newestFirst} from '../sessions';
  import { untrack } from 'svelte';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import PaneButton from './PaneButton.svelte';
  import ModulesPanel from './ModulesPanel.svelte';
  import {toolkit,showTool,isOpen,toggleTool,tools,toolOn,type Tool} from '../toolkit.svelte';
  import {categoryEdits} from '../categoryEdits.svelte';
  import {compendium} from '../tools/compendium.svelte';
  import {drawer} from '../tools/reference.svelte';
  import Icon from './Icon.svelte';
  import type { PageSummary } from '../types';
  import {hinted} from '../shortcuts.svelte';
  import {isHidden,isNotepad} from '../categories';
  import {moduleForView} from '../modules/core';
  import { pageMenu, showMenu } from '../contextmenu.svelte';

  import {foldersFor,isPartyMember} from '../noteFolders';
  import { cardTypeIds } from '../seed';
  import {peopleFeed} from '../peopleFeed.svelte';
  import {findPeople,describePerson,pathTo,type PlaceFolder} from '../people';
  import {atlasFolders,atlasPath,belongsIn,type AtlasFolder} from '../atlas';
  import {initiative} from '../tools/initiative.svelte';
  let { help }:{help:()=>void} = $props();
  const canSwitch=api.backend==='sqlite';
  const viewOn=(view:string)=>app.moduleOn(moduleForView(view)?.id??'');
  initiative.sync();
  let filter = $state('');
  let collapsed = $state<Record<string, boolean>>({});

  const resources=[
    ['Assets',[
      ['Encounters','layers','Encounter Builder','encountersV1'],
      ['Shops','store','Shops','shopsV1'],
      ['Handouts','scroll-text','Handouts','handouts'],
      ['Roll Tables','list-ordered','Roll Tables','tables']
    ]],
    ['Library',[
      ['Creatures','skull','Compendium',''],
      ['Items','gem','Compendium',''],
      ['Spells','wand','Compendium',''],
      ['Rules Glossary','book-marked','Rules','']
    ]]
  ] as const;
  const handouts=$derived(app.pages.filter(p=>p.handout).map(p=>({id:p.id,name:p.title})));
  const tables=$derived(catalogFor(app.pages,app.settings[tableKey] as Edits|undefined)
    .filter(s=>s.pageId||s.folder==='Custom').map(s=>({id:s.key,name:s.name})));
  const recordsOf=(key:string)=>key==='handouts'?handouts:key==='tables'?tables:key?(app.settings[key] as {id:string;name:string}[]|undefined)??[]:[];
  // Assets lists what the DM has saved. An empty one would only repeat the Modules panel.
  const listed=(item:readonly [string,string,Tool['name'],string])=>toolOn(item[2])&&(!item[3]||item[3]==='handouts'||item[3]==='tables'||recordsOf(item[3]).length>0);
  function openResource(tool:Tool['name'],id?:string,label?:string){
    drawer.close();
    if(tool==='Compendium'&&label){
      compendium.section=label;
      showTool(tool);
      return;
    }
    if(!id){toggleTool(tools.find(t=>t.name===tool)!);return}
    if(tool==='Handouts')toolkit.handout=id;
    if(tool==='Roll Tables')toolkit.tableTarget=id;
    if(tool==='Shops')toolkit.shop=id;
    if(tool==='Encounter Builder')toolkit.encounter=id;
    showTool(tool);
  }
  // The filter also finds people by role, place or faction, so a forgotten name isn't a dead end.
  const characterType=$derived(cardTypeIds(app.types).get('character')??'character');
  const placeType=$derived(cardTypeIds(app.types).get('location')??'location');
  const feed=peopleFeed(()=>!!filter.trim()||collapsed[characterType]===false);
  const ties=$derived(new Map(filter.trim()?feed.people.map(p=>[p.page.id,describePerson(p)]):[]));
  // Every non-party character follows the same Atlas hierarchy as the directory.
  const whereabouts=$derived(filter.trim()||collapsed[characterType]!==false?[]:feed.tree);
  // Places follow what they are and what they are inside, so there is nothing to file by hand.
  const atlas=$derived(filter.trim()||collapsed[placeType]!==false?[]:atlasFolders(app.pages.filter(p=>p.type_id===placeType)));
  const LONG=30;
  // Sessions list the newest first. The notes inside one keep their usual order.
  const titleOrder=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
  const groups=$derived.by(()=>{
    const result=app.categories.flatMap(section=>section.cats.map(c=>({...c,label:c.name,section:section.id})));
    // Saved notepads have their own button above, so only a filter lists them.
    const pads=filter.trim()?app.types.filter(isNotepad):[];
    for(const type of pads)result.push({id:type.id,type,party:false,key:'notepad',builtIn:true,name:'Saved notepads',label:'Saved notepads',one:type.name,icon:type.icon,section:app.categories.at(-1)!.id});
    const splitParty=result.some(g=>g.party);
    return result.map(g=>{
      const pages=g.key==='character'&&!g.party&&filter.trim()?findPeople(feed.people,filter).map(p=>p.page):app.pages.filter(p=>p.type_id===g.type.id&&
        (filter||g.key!=='creature'||app.showStatOnly||!app.statOnly(p))&&
        (filter||g.key!=='lore'||(p.subtype!=='Roll table'&&(p.subtype!=='Handout'||!toolOn('Handouts'))))&&
        (g.key!=='character'||!splitParty||g.party===isPartyMember(p.subtype))&&
        p.title.toLowerCase().includes(filter.toLowerCase()));
      if(g.key==='session')pages.sort(filter?newestFirst:(a,b)=>titleOrder.compare(a.title,b.title));
      const ids=g.key==='session'?new Set(pages.map(p=>p.id)):null;
      const roots=ids?pages.filter(p=>!p.parent_id||!ids.has(p.parent_id)).sort(newestFirst):pages;
      return {...g,pages,roots,folders:foldersFor(g.key,g.type,pages,g.party)};
    }).filter(g=>filter?g.pages.length:!isHidden(g,app.kind,g.pages.length));
  });
  const hiddenCount=$derived(filter?0:app.categories.reduce((n,g)=>n+g.cats.length,0)-groups.length);
  // The button sits on the first heading of the list it changes.
  const firstShown=$derived(app.categories.find(c=>groups.some(g=>g.section===c.id))?.id);
  const customise=(category?:string)=>app.go({name:'sidebar',category});
  function create(g:typeof groups[number],kind:string|undefined=g.party?'Party member':undefined){
    if(g.key==='quest'&&!kind&&app.moduleOn('threads'))return app.go({name:'home',desk:'threads',start:true});
    if(g.key==='session'&&!kind)return app.openGallery(g.type.id);
    if(kind===undefined)return app.chooseNote(g.type.id);
    const t=kind&&app.templatesFor(g.type.id).find(t=>!t.custom&&t.subtype===kind);
    return t?app.createFrom(t):app.newPage(g.type.id,'',{subtype:kind});
  }
  function fold(section:typeof groups,shut:boolean){
    if(section[0])collapsed['group/'+section[0].section]=false;
    for(const g of section)collapsed[g.id]=shut;
  }
  function openGroup(g:typeof groups[number]){
    if(g.key==='quest'&&app.moduleOn('threads'))return app.go({name:'home',desk:'threads'});
    if(g.key==='notepad')return app.go({name:'notepad'});
    app.go({name:'type',id:g.type.id,subtype:g.party?'Party member':undefined});
  }
  function addAt(g:typeof groups[number],place:PlaceFolder){
    const t=app.templatesFor(g.type.id).find(t=>!t.custom&&t.subtype==='NPC');
    const props=place.page?{location:`[[${place.page.title}]]`}:{};
    void (t?app.createFrom(t,'',props):app.newPage(g.type.id,'',{subtype:'NPC',props}));
  }
  function addPlace(g:typeof groups[number],folder:AtlasFolder,top:string){
    app.chooseNote(g.type.id,{inside:folder.page?.id,only:section=>belongsIn(top,section,!!folder.page)});
  }
  function addIn(g:typeof groups[number],folder:{kinds:string[];label:string}){
    if(folder.kinds.length===1)return void create(g,folder.kinds[0]);
    app.chooseNote(g.type.id,{folder:folder.label});
  }

  // Reveal the destination once, leaving subsequent folding up to the user.
  $effect(()=>{
    const view=app.view;
    if(view.name!=='page'||!view.edit)return;
    untrack(()=>{
      for(const g of groups){
        if(g.key==='location'&&g.pages.some(p=>p.id===view.id)){
          collapsed['group/'+g.section]=false;
          collapsed[g.id]=false;
          for(const path of atlasPath(atlas,view.id))collapsed['atlas/'+path]=false;
          break;
        }
        const folder=g.folders.find(f=>f.pages.some(p=>p.id===view.id));
        if(!folder)continue;
        collapsed['group/'+g.section]=false;
        collapsed[g.id]=false;
        collapsed[g.id+'/'+folder.label]=false;
        break;
      }
    });
  });

  $effect(()=>{
    const view=app.view;
    if(view.name==='page' && view.edit && app.pageById.get(view.id)?.type_id===characterType){
      for(const path of pathTo(whereabouts,view.id))collapsed['place/'+path]=false;
    }
  });

  const sessionType=$derived(cardTypeIds(app.types).get('session'));
  const activeId = $derived(!toolkit.current && app.view.name === 'page' ? app.view.id : null);
  const activeType = $derived(!toolkit.current && app.view.name === 'type' ? app.view.id : null);
</script>

{#snippet leaf(p: PageSummary, depth: number, kind=true, note='')}
  <button class="item leaf" data-preview={p.id} class:active={activeId === p.id} style:padding-left={`${8 + depth * 14}px`} onclick={(e) => app.openPage(p.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(p.id))} title={p.title+' · Ctrl click to open beside, or drag onto a board, map or VTT'} draggable="true" ondragstart={(e) => e.dataTransfer?.setData('text/lair-page', p.title)}>
    <span class="t">{p.title}</span>
    {#if ties.has(p.id)}<span class="sub">{ties.get(p.id)}</span>
    {:else if note}<span class="sub" title={'Written on the note, but there is no place with this name'}>{note}</span>
    {:else if kind&&p.subtype&&!isPartyMember(p.subtype)&&p.type_id!==sessionType}<span class="sub">{p.subtype}</span>{/if}
  </button>
{/snippet}

{#snippet placeFolder(g: typeof groups[number], f: PlaceFolder, depth: number)}
  {@const key='place/'+f.path}
  {@const expanded=collapsed[key]===false}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="subfolder" style:padding-left={depth*11+'px'} oncontextmenu={e=>showMenu(e,[
    {head:f.label,icon:f.page?'map-pin':'folder',hint:String(f.count)},
    {label:'New NPC here',icon:'plus',run:()=>addAt(g,f)},
    ...(f.page?[{label:'Open '+f.label,icon:'book-open',run:()=>void app.openPage(f.page!.id)}]:[]),
    {label:expanded?'Close folder':'Open folder',icon:expanded?'chevron-right':'chevron-down',run:()=>void(collapsed[key]=expanded)}])}>
    <button class="folder-name" title={f.label} aria-expanded={expanded} onclick={()=>collapsed[key]=expanded}>
      <Icon name={expanded?'chevron-down':'chevron-right'} size={11}/>
      <span class="t">{f.label}</span><span class="count">{f.count}</span>
    </button>
    <button class="folder-add" title={f.page?'New NPC in '+f.label:'New NPC'} onclick={()=>addAt(g,f)}><Icon name="plus" size={13}/></button>
  </div>
  {#if expanded}
    {#each f.folders as inner (inner.path)}{@render placeFolder(g,inner,depth+1)}{/each}
    {#each f.people as p (p.page.id)}{@render leaf(p.page,depth+1,false,f.page?'':p.written)}{/each}
  {/if}
{/snippet}

{#snippet atlasFolder(g: typeof groups[number], f: AtlasFolder, depth: number, top: string)}
  {@const key='atlas/'+f.path}
  {@const expanded=collapsed[key]===false}
  {@const mixed=f.pages.some(p=>p.subtype!==f.pages[0].subtype)}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="subfolder" style:padding-left={depth*11+'px'} oncontextmenu={e=>showMenu(e,[
    {head:f.label,icon:f.page?'map-pin':'folder',hint:String(f.count)},
    {label:'New place here',icon:'plus',run:()=>addPlace(g,f,top)},
    ...(f.page?[{label:'Open '+f.label,icon:'book-open',run:()=>void app.openPage(f.page!.id)}]:[]),
    {label:expanded?'Close folder':'Open folder',icon:expanded?'chevron-right':'chevron-down',run:()=>void(collapsed[key]=expanded)}])}>
    <button class="folder-name" title={f.label} aria-expanded={expanded} onclick={()=>collapsed[key]=expanded}>
      <Icon name={expanded?'chevron-down':'chevron-right'} size={11}/><Icon name="folder" size={13}/>
      <span class="t">{f.label}</span><span class="count">{f.count}</span>
    </button>
    <button class="folder-add" title={'Add to '+f.label} onclick={()=>addPlace(g,f,top)}><Icon name="plus" size={13}/></button>
  </div>
  {#if expanded}
    {#each f.folders as inner (inner.path)}{@render atlasFolder(g,inner,depth+1,top)}{/each}
    <!-- In line with the name of the folder they are in. -->
    {#each f.pages as p (p.id)}{@render leaf(p,2+depth*11/14,mixed)}{/each}
  {/if}
{/snippet}

<!-- Only sessions list notes under each other. -->
{#snippet branch(p: PageSummary, depth: number, pages:PageSummary[])}
  {@render leaf(p, depth)}
  {#if depth < 6}
    {@const children=pages.filter(child=>child.parent_id===p.id)}
    {@const key='children/'+p.id}
    {@const foldable=children.length>0}
    {@const expanded=!foldable||collapsed[key]===false}
    {#if foldable}
      <button class="folder-name descendants" aria-expanded={expanded} style:padding-left={8+depth*14+'px'} onclick={()=>collapsed[key]=expanded}>
        <Icon name={expanded?'chevron-down':'chevron-right'} size={12}/>{children.length} subpages
      </button>
    {/if}
    {#if expanded}
      {#each children as c (c.id)}{@render branch(c, depth + 1,pages)}{/each}
    {/if}
  {/if}
{/snippet}

<aside class="sidebar">
  <div class="masthead"><button class="brand" onclick={() => app.go({name:'home'})}>
    <img src="/wayfarer-logo.png" width="34" height="34" alt=""/>Gamemaster
  </button><PaneButton id="notes" label="notes sidebar"/></div>
  <nav class="shortcuts" class:illustrated={app.paintings} aria-label="Workspace">
    {#if viewOn('table')}<button class="map-link battle" class:chosen={!toolkit.current&&app.view.name==='table'} title={hinted('VTT','view:table')} aria-label="VTT" onclick={()=>app.go({name:'table'})}>
      <Icon name="swords" size={18}/><span><b>VTT</b><small>Battlemaps and player view</small></span>
    </button>{/if}
    {#if viewOn('maps')}<button class="map-link world" aria-label="Cartography" class:chosen={!toolkit.current&&(app.view.name==='maps'||app.view.name==='map')} title={hinted('Cartography','view:maps')} onclick={()=>app.go({name:'maps'})}>
      <Icon name="map" size={18}/><span><b>Cartography</b><small>World and settlement maps</small></span>
    </button>{/if}
    <button class:chosen={!toolkit.current&&app.view.name==='home'&&app.view.desk!=='threads'} onclick={() => app.go({name:'home'})}><Icon name="layout-dashboard" size={16}/>Dashboard</button>
    {#if viewOn('notepad')}<button class:chosen={!toolkit.current&&app.view.name==='notepad'} onclick={()=>app.go({name:'notepad'})}><Icon name="feather" size={16}/>Notepad</button>{/if}
  </nav>
  <div class="find">
    <div class="filter">
      <Icon name="search" size={13}/>
      <input placeholder="Filter notes" aria-label="Filter notes by title, or people by role, place or faction" bind:value={filter} />
      {#if filter}<button title="Clear filter" onclick={() => filter=''}><Icon name="x" size={14}/></button>{/if}
    </div>
    <button title={hinted('Create a note','note:new')} aria-label="Create" onclick={() => app.quickCreate()}><Icon name="plus" size={14}/> Create</button>
  </div>
  <nav class="tree" aria-label="Notes">
  {#if app.pinned.length && !filter}
    <div class="section-label label">Pinned</div>
    {#each app.pinned as p (p.id)}
      <button class="item" data-preview={p.id} class:active={activeId === p.id} onclick={(e) => app.openPage(p.id, e)} oncontextmenu={(e) => showMenu(e, pageMenu(p.id))} title="Ctrl click to open beside, or drag onto a board, map or battle table" draggable="true" ondragstart={(e) => e.dataTransfer?.setData('text/lair-page', p.title)}>
        <Icon name="pin" size={13} />
        <span class="t">{p.title}</span>
      </button>
    {/each}
  {/if}


    {#each app.categories as {id,name:title} (id)}
      {@const heading='group/'+id}
      {@const section=groups.filter(g=>g.section===id)}
      {#if section.length}
        <div class="heading">
          <button class="division label" aria-expanded={!!filter||!collapsed[heading]} onclick={()=>collapsed[heading]=!collapsed[heading]}
            oncontextmenu={e=>showMenu(e,[
              {label:'New note',icon:'plus',run:()=>app.quickCreate()},{sep:true},
              {label:'Open every folder',icon:'chevron-down',run:()=>fold(section,false)},
              {label:'Close every folder',icon:'chevron-right',run:()=>fold(section,true)},{sep:true},
              {label:'Customise sidebar',icon:'pencil',run:()=>customise()}])}>
            <Icon name={collapsed[heading]&&!filter?'chevron-right':'chevron-down'} size={13}/><span class="t">{title}</span>
          </button>
          {#if id===firstShown&&!filter}<button class="customise" title={'Customise sidebar'+(hiddenCount?` (${hiddenCount} hidden)`:'')} aria-label="Customise sidebar" onclick={()=>customise()}><Icon name="sliders-horizontal" size={14}/></button>{/if}
        </div>
      {/if}
      {#each filter||!collapsed[heading]?section:[] as g (g.id)}
      {@const open = filter ? true : collapsed[g.id]===false}
      <div class="group">
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="group-head"
          class:active={g.key==='quest'&&app.view.name==='home'&&app.view.desk==='threads'?true:g.key==='notepad'?app.view.name==='notepad':activeType===g.type.id&&app.view.name==='type'&&g.party===(app.view.subtype==='Party member')}
          oncontextmenu={(e) =>
            showMenu(e, [
              { head: g.label, icon: g.icon, hint: g.pages.length ? String(g.pages.length) : undefined },
              { label: `New ${g.one.toLowerCase()}`, icon: 'plus', run: () => void create(g) },
              { label: `Open all ${g.label.toLowerCase()}`, icon: g.icon, run: () => openGroup(g) },
              { label: open ? 'Collapse' : 'Expand', icon: open ? 'chevron-right' : 'chevron-down', run: () => void (collapsed[g.id] = open) },
              ...(g.key==='notepad'?[]:[{ sep: true },
                { label: 'Hide from sidebar', icon: 'eye-off', run: () => void categoryEdits.hide(g,true) },
                { label: 'Rename or change icon', icon: 'pencil', run: () => customise(g.id) }]),
            ])}
        >
          <button class="caret" onclick={() => (collapsed[g.id] = open)} aria-label={(open ? "Collapse " : "Expand ")+g.label} aria-expanded={open}>
            <Icon name={open ? 'chevron-down' : 'chevron-right'} size={13} />
          </button>
          <button class="group-title" aria-label={g.label} onclick={() => openGroup(g)}>
            <span class="type-icon"><Icon name={g.icon} size={15} stroke={1.85} /></span>
            <span class="t">{g.label}</span>
            <span class="count">{g.roots.length || ''}</span>
          </button>
          <button class="add" title={`New ${g.one}`} onclick={() => create(g)}>
            <Icon name="plus" size={13} />
          </button>
        </div>
        {#if open}
          <div class="children">
            {#if filter}
              {@const some=g.key==='character'&&!g.party&&g.pages.length>LONG}
              {#each some?g.pages.slice(0,LONG):g.pages as p (p.id)}{@render leaf(p, 0)}{/each}
              {#if some}<button class="empty-folder" onclick={()=>app.go({name:'type',id:g.type.id,find:filter})}>See all {g.pages.length}</button>{/if}
            {:else if g.key==='character'&&!g.party&&g.pages.length}
              {#each whereabouts as f (f.path)}{@render placeFolder(g,f,0)}{/each}
            {:else if g.key==='session'}
              {#each g.roots as p (p.id)}{@render branch(p, 0, g.pages)}
              {:else}<button class="empty-folder" onclick={()=>create(g)}>+ New session</button>{/each}
            {:else if g.party}
              {#each g.folders[0].pages as p (p.id)}{@render leaf(p, 0)}
              {:else}<button class="empty-folder" onclick={()=>create(g)}>+ Add party member</button>{/each}
            {:else if g.key==='location'&&g.pages.length}
              {#each atlas as f (f.path)}{@render atlasFolder(g,f,0,f.label)}{/each}
            {:else}
              <!-- Only folders in use. The rest are on the category's own screen, and turn up here with their first note. -->
              {#each g.folders.filter(f=>f.pages.length) as folder}
                {@const key=g.id+'/'+folder.label}
                {@const expanded=collapsed[key]===false}
                <!-- svelte-ignore a11y_no_static_element_interactions -->
                <div class="subfolder" oncontextmenu={e=>showMenu(e,[
                  {head:folder.label,icon:'folder',hint:folder.pages.length?String(folder.pages.length):undefined},
                  {label:'New note here',icon:'plus',run:()=>addIn(g,folder)},
                  {label:'See them all as a list',icon:'list',run:()=>app.go({name:'type',id:g.type.id,folder:folder.label})},
                  {label:expanded?'Close folder':'Open folder',icon:expanded?'chevron-right':'chevron-down',run:()=>void(collapsed[key]=expanded)}])}>
                  <button class="folder-name" title={folder.kinds.filter(Boolean).join(', ') || folder.label} aria-expanded={expanded} onclick={()=>collapsed[key]=expanded}>
                    <Icon name={expanded?'chevron-down':'chevron-right'} size={11}/><Icon name="folder" size={13}/>
                    <span class="t">{folder.label}</span><span class="count">{folder.pages.length||''}</span>
                  </button>
                  <button class="folder-add" title={'Add to '+folder.label} onclick={()=>addIn(g,folder)}><Icon name="plus" size={13}/></button>
                </div>
                {#if expanded}
                  {@const mixed=folder.pages.some(p=>p.subtype!==folder.pages[0].subtype)}
                  {#each folder.pages as p (p.id)}{@render leaf(p, 1, mixed)}{/each}
                {/if}
              {:else}<button class="empty-folder" onclick={()=>create(g)}>+ New {g.one.toLowerCase()}</button>
              {/each}
            {/if}
          </div>
        {/if}
      </div>
      {/each}
    {/each}
    {#if !filter}
      {#if !groups.length}<button class="empty-folder" onclick={()=>customise()}>Customise sidebar</button>{/if}
      {#each resources.filter(([,items])=>items.some(listed)) as [heading,items]}
        <button class="division label" aria-expanded={!collapsed[heading]} onclick={()=>collapsed[heading]=!collapsed[heading]}>
          <Icon name={collapsed[heading]?'chevron-right':'chevron-down'} size={13}/>{heading}
        </button>
        {#if !collapsed[heading]}
          {#each items.filter(listed) as [label,icon,tool,key]}
            {@const records=recordsOf(key)}
            {@const expanded=collapsed['resources/'+key]===false}
            <div class="group-head" class:active={isOpen(tool)&&(tool!=='Compendium'||compendium.section===label)}>
              {#if records.length}
                <button class="caret" aria-label={(expanded?'Collapse ':'Expand ')+label} aria-expanded={expanded} onclick={()=>collapsed['resources/'+key]=expanded}><Icon name={expanded?'chevron-down':'chevron-right'} size={13}/></button>
              {:else}<span class="caret"></span>{/if}
              <button class="group-title resource" aria-label={label} onclick={()=>openResource(tool,undefined,label)}>
                <span class="type-icon"><Icon name={icon} size={15}/></span>{label}
                {#if records.length}<span class="count">{records.length}</span>{/if}
              </button>
            </div>
            {#if expanded}
              {#each records as r (r.id)}
                <button class="item leaf resource-leaf" onclick={()=>openResource(tool,r.id)}><span class="t">{r.name}</span></button>
              {/each}
            {/if}
          {/each}
        {/if}
      {/each}
    {/if}
    {#if filter&&!groups.length}<div class="no-results">No matching notes</div>{/if}
  </nav>
  <ModulesPanel pick={name=>{drawer.close();showTool(name)}}/>
  <footer>
    <button class="folder" title={app.worldPath ?? 'Campaign settings'} onclick={() => app.go({name:'settings',tab:'campaign'})}
      oncontextmenu={e=>showMenu(e,[{label:'Campaign library',icon:'book-open',disabled:!canSwitch,run:()=>app.closeWorld()},{label:'Settings',icon:'settings',run:()=>app.go({name:'settings',tab:'campaign'})}])}>
      <Icon name="folder" size={16}/><span><b>{app.settings.name || 'Campaign'}</b></span>
    </button>
    {#if canSwitch}<button title="Open the campaign library" aria-label="Campaign library" onclick={()=>app.closeWorld()}><Icon name="library" size={16}/></button>{/if}
    <button class="help" title={hinted('Keyboard shortcuts','app:shortcuts')} onclick={help}>?</button>
    <button title={hinted('Settings','app:settings')} onclick={() => app.go({ name:'settings' })}><Icon name="settings" size={16}/></button>
  </footer>
</aside>

<style>
  .sidebar {
    display:flex; flex-direction:column; min-height:0; width:100%; min-width:0;
    background:var(--nav-bg); color:var(--nav-ink); padding:0 12px;
    --ink:var(--nav-ink); --ink-2:color-mix(in srgb,var(--nav-ink) 90%,var(--nav-bg)); --ink-3:color-mix(in srgb,var(--nav-ink) 76%,var(--nav-bg)); --ink-4:var(--ink-3);
    --line:color-mix(in srgb,var(--nav-ink) 15%,transparent); --accent:var(--nav-accent);
    --lantern:var(--nav-accent); --bg-input:color-mix(in srgb,var(--nav-ink) 5%,transparent);
  }
  .masthead{display:flex;align-items:center;justify-content:space-between;container-type:inline-size}
  .masthead :global(.btn){color:var(--nav-accent)}
  @container(max-width:221px){.masthead .brand{font-size:18px;gap:4px}.brand img{width:27px;height:27px}}
  .brand { display:flex; align-items:center; gap:8px; padding:13px 4px 11px; font:650 clamp(20px,1.75vw,25px)/1 var(--font-display); letter-spacing:-.025em; }
  .shortcuts { padding-bottom:9px; container-type:inline-size; }
  .shortcuts button { display:flex; align-items:center; gap:9px; width:100%; padding:8px 9px; font-size:13.5px; font-weight:500; color:var(--ink-2); border-radius:var(--radius-sm); }
  .shortcuts .map-link + button{margin-top:6px}
  .shortcuts .map-link{
    --surface:color-mix(in srgb,var(--nav-ink) 6%,var(--nav-bg));
    position:relative;isolation:isolate;overflow:hidden;text-align:left;
    border:1px solid color-mix(in srgb,var(--nav-accent) 42%,transparent);
    background:var(--surface);
  }
  .shortcuts .map-link:is(:hover,.chosen){
    --surface:color-mix(in srgb,var(--nav-ink) 13%,var(--nav-bg));
    border-color:var(--nav-accent);
  }
  .illustrated .map-link::before{
    content:"";position:absolute;inset:0 0 0 auto;z-index:-1;pointer-events:none;
    width:min(62%,190px);background-size:cover;opacity:.85;
    box-shadow:inset 78px 0 44px -22px var(--surface);
  }
  @container(max-width:290px){
    .illustrated .map-link::before{
      box-shadow:inset 78px 0 44px -22px var(--surface),inset 0 -28px 16px -9px var(--surface);
    }
    .illustrated .map-link span{text-shadow:0 1px 2px var(--surface),0 0 4px var(--surface)}
  }
  .illustrated .battle::before{background-image:url('/art/small/empire-destruction.webp');background-position:right 49%}
  .illustrated .world::before{background-image:url('/art/small/sierra.webp');background-position:center 54%}
  .map-link :global(svg){flex:none}
  .map-link span{min-width:0;display:grid;gap:1px}
  .map-link b{font:600 16px/1.1 var(--font-display);color:var(--nav-ink)}
  .map-link small{font-size:11.5px;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .shortcuts button :global(svg), footer button :global(svg) { color:var(--nav-accent); }
  .sidebar .chosen, .shortcuts button:hover { background:color-mix(in srgb,var(--nav-ink) 10%, transparent); color:var(--nav-ink); }
  .sidebar .chosen { box-shadow:inset 2px 0 var(--nav-accent); }
  .find { display:flex; align-items:center; gap:10px; padding:0 3px 6px; }
  .find > button { display:flex; align-items:center; gap:3px; font:550 12px var(--font-ui); color:var(--nav-accent); padding:6px 0 }
  .find > button:hover { color:var(--ink) }
  .filter { flex:1; min-width:0; display:flex; align-items:center; gap:6px; padding:0 9px; height:30px; color:var(--ink-3); border:1px solid var(--line); border-radius:var(--radius-sm); background:var(--bg-input); }
  .filter input::placeholder { color:var(--ink-4); }
  .filter input {
    flex: 1;
    min-width: 0;
    background: none;
    border: 0;
    outline: none;
    font-size: 13px;
    color: var(--ink);
  }
  .section-label {
    display:flex; align-items:center; justify-content:space-between; padding:8px 6px 6px;
    font:600 10px/1.6 var(--font-ui); letter-spacing:.15em; text-transform:uppercase; color:var(--ink-2);
  }
  .division{display:flex;font-family:var(--font-ui);font-style:normal;text-transform:uppercase;align-items:center;gap:6px;color:var(--nav-accent);width:100%;padding:11px 2px 6px;letter-spacing:.12em;font-size:10px;font-weight:600}
  .heading{display:flex;align-items:center}
  .heading .division{flex:1;min-width:0}
  .heading:not(:first-child){border-top:1px solid var(--line);margin-top:8px}
  .customise{flex:none;display:grid;place-items:center;width:26px;height:26px;margin:3px 2px 0 0;border-radius:var(--radius-sm);color:var(--ink-3)}
  .customise:hover{color:var(--ink);background:color-mix(in srgb,var(--nav-ink) 10%,transparent)}
  .division:not(:first-child){border-top:1px solid var(--line);margin-top:8px}
  .tree {
    flex: 1;
    overflow-y: auto;
    margin: 0 -4px;
    padding: 0 4px 6px;
  }
  @media(max-height:940px){.tree .division{padding-block:7px 4px}.tree .division:not(:first-child),.tree .heading:not(:first-child){margin-top:4px}.tree .group-head{height:25px}}
  .group-head {
    display: flex;
    align-items: center;
    border-radius: var(--radius-sm);
    color: var(--ink-2);
  }
  .group-head:hover,
  .group-head.active {
    background: color-mix(in srgb, var(--ink) 4.5%, transparent);
    color: var(--ink);
  }
  .caret {
    display: grid;
    place-items: center;
    width: 20px;
    height: 27px;
    color: var(--ink-4);
  }
  .group-title {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 27px;
    min-width: 0;
    text-align: left;
    font-size: 13px;
    font-weight: 500;
  }

  .resource{padding-right:27px}
  .item.resource-leaf{padding-left:44px}
  .type-icon {
    display: grid;
    place-items: center;
    width: 16px;
    flex: none;
    color: var(--nav-accent);
  }
  .count {
    margin-left: auto;
    font-size: 11px;
    color: var(--ink-3);
  }
  .add {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    margin-right: 3px;
    border-radius:var(--radius-sm);
    color: var(--ink-4);
    opacity: 0;
  }
  .group-head:hover .add, .group-head:focus-within .add, .subfolder:hover .folder-add, .subfolder:focus-within .folder-add {
    opacity: 1;
  }
  .add:hover {
    color: var(--ink);
    background: color-mix(in srgb, var(--ink) 7%, transparent);
  }
  .subfolder,.folder-name{display:flex;align-items:center;min-width:0}
  .folder-name{flex:1;gap:6px;min-height:25px;font:500 12px var(--font-ui);color:var(--ink-2);text-align:left}
  .descendants{color:var(--nav-accent)}
  .descendants:hover{text-decoration:underline}
  .folder-name :global(svg){color:var(--nav-accent);flex:none}
  .folder-add{opacity:0;display:grid;place-items:center;width:23px;height:24px;color:var(--ink-3)}
  .subfolder:hover,.folder-add:hover{background:color-mix(in srgb,var(--nav-ink) 7%,transparent)}
  .empty-folder{color:var(--nav-accent);padding:3px 0 6px 24px;font-size:12px}
  .children {
    margin: 1px 0 3px 10px;
    padding-left: 8px;
    border-left: 1px solid var(--line);
  }
  .item {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    height: 25px;
    padding: 0 8px;
    border-radius: var(--radius-sm);
    color: var(--ink-2);
    font-size: 13px;
    text-align: left;
  }
  .item:hover {
    background: color-mix(in srgb, var(--ink) 4.5%, transparent);
    color: var(--ink);
  }
  .item.active {
    background: color-mix(in srgb, var(--accent) 10%, transparent);
    color: var(--ink);
    box-shadow: inset 2px 0 0 var(--lantern);
  }
  .t {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .sub {
    margin-left: auto;
    font-size: 10.5px;
    max-width:42%;overflow:hidden;text-overflow:ellipsis;flex:none;
    color: var(--ink-3);
    white-space: nowrap;
  }
  footer button { display:flex; align-items:center; justify-content:center; }
  .no-results { color:var(--ink-3); font-size:13px; padding:10px; }
  footer { display:flex; border-top:1px solid var(--line); }
  footer { align-items:center; padding:8px 3px; gap:5px; }
  footer button { color:var(--ink-2); width:25px; height:32px; }
  footer button:hover { color:var(--nav-accent); }
  .folder { flex:1; min-width:0; gap:9px; justify-content:flex-start; text-align:left; }
  .folder :global(svg) { flex:none; }
  .folder span { min-width:0; }
  .folder b { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12px; }
</style>
