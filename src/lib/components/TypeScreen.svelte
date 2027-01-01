<script lang="ts">
  // All pages of one type, as a card gallery or a sortable table (like Obsidian Bases).
  import { app } from '../store.svelte';
  import PartyOverview from './PartyOverview.svelte';
  import {peopleFeed} from '../peopleFeed.svelte';
  import CollectionCards from './CollectionCards.svelte';
  import NoteTable from './NoteTable.svelte';
  import Painting, { galleries } from './Painting.svelte';
  import Icon from './Icon.svelte';

  import {cardTypeIds} from '../seed';
  import {newestFirst} from '../sessions';
  import {foldersFor,characterGroup,isPartyMember} from '../noteFolders';
  import AtlasFolders from './AtlasFolders.svelte';
  import {untrack} from 'svelte';
  let { id, initial, folder, find }: { id: string; initial?:string; folder?:string; find?:string } = $props();

  const type = $derived(app.typeById.get(id));
  const kind = $derived([...cardTypeIds(app.types)].find(([,typeId])=>typeId===id)?.[0] ?? id);
  const atlas = $derived(kind==='location');
  const sessions = $derived(kind==='session');
  const people = $derived(kind==='character');
  const party = $derived(people && isPartyMember(initial ?? ''));
  const collection = $derived(party ? 'party.' + id : id);
  const viewKey = $derived('noteView.' + collection + (atlas && folder ? '.folder' : ''));
  type ViewMode='folders'|'cards'|'table'|'overview';
  // Non-Atlas views are per visit. The Atlas keeps its folder and gallery preferences.
  let current=$state<ViewMode>('cards');
  function show(view: ViewMode) {
    if (mode === view) return;
    keepSearch('', people ? '' : folder ?? '');
    if(!atlas){current=view;return}
    app.setSetting(viewKey, view).catch(() => app.notify('Could not save this view.', 'error'));
  }
  // Kept on the view, so Back returns to the same search.
  function keepSearch(find: string, folder: string) {
    if (app.view.name === 'type') { app.view.find = find; app.view.folder = folder; }
  }
  let sub = $state(untrack(()=>initial??''));
  const entries = $derived(app.pages.filter(p => p.type_id === id &&
    (kind!=='creature'||app.showStatOnly||!app.statOnly(p)) &&
    (kind!=='lore'||(p.subtype!=='Roll table'&&(p.subtype!=='Handout'||!app.moduleOn('handouts')))) && !(sessions && p.subtype==='Scene' && p.parent_id && app.pageById.has(p.parent_id)) && (!people || party === isPartyMember(p.subtype))));
  const group = (s:string) => people && !party ? characterGroup(s) : s;
  const title = $derived(app.categoryName(id,party));
  const plural = $derived(people && party || sessions ? title : type?.plural ?? title);
  const folders = $derived(type && !party && !sessions ? foldersFor(kind,type,entries) : []);
  const shelf = $derived(folders.map(g=>({label:g.label,kinds:g.kinds,count:g.pages.length})));
  const opened = $derived(!people && folder ? folders.find(g=>g.label===folder) : undefined);
  const matches = (s:string, value:string) => group(s).toLowerCase()===value.toLowerCase();
  const options = $derived.by(()=>{
    const choices = opened ? [opened] : folders;
    return choices.map(g=>({
      label:g.label,
      types:g.kinds.filter(Boolean).map(name=>({name,count:g.pages.filter(p=>matches(p.subtype,name)).length}))
        .filter(t=>t.count || opened || t.name===sub)
    })).filter(g=>g.types.length);
  });
  const selected = $derived(options.flatMap(g=>g.types).find(t=>t.name.toLowerCase()===sub.toLowerCase())?.name ?? sub);
  function selectKind(value:string) {
    sub = value;
    if (app.view.name === 'type') app.view.subtype = sub || undefined;
  }
  const mode=$derived(!atlas ? current : app.settings[viewKey]==='table' ? 'table' :
    !opened && app.settings[viewKey]!=='cards' ? 'folders' : 'cards');
  const preset = $derived(sub ? app.templatesFor(id).find((t) => t.subtype?.toLowerCase() === sub.toLowerCase() && !t.custom) : undefined);
  const scope = $derived(opened?.pages ?? entries);
  const pages = $derived(sessions ? [...entries].sort(newestFirst) : party || !sub ? scope : scope.filter(p=>matches(p.subtype,sub)));
  const groups = $derived.by(()=>{
    // A roster and a chronological session log each stay in one section.
    if (party || sessions) return [{label:title,kinds:[''],pages}];
    if (sub) return [{label:sub,kinds:[sub],pages}];
    return opened ? [opened] : folders.filter(g=>g.pages.length);
  });
  const directory=peopleFeed(()=>people && !party);
  const cast=$derived.by(()=>{
    if(!people || party)return;
    const ids=new Set(pages.map(p=>p.id));
    return directory.people.filter(person=>ids.has(person.page.id));
  });
  const browsing = $derived(mode==='cards' || mode==='table');
  function search(value:string) { keepSearch(value,folder??''); }
</script>

{#if type}
  <div class="type-screen fade-in" class:parchment={app.paintings}>
    <header class:page-banner={app.paintings} class:lap={app.paintings && !browsing}>
        {#if app.paintings}<Painting scope={'collection.'+collection} painting={party ? 'return' : galleries[id] || 'departure'} />{/if}
      <div class="heading">
      <span class="ticon" style:color={type.color}><Icon name={type.icon} size={22} stroke={1.5} /></span>
      <h1 class:painted-title={app.paintings}>{title}</h1>
      <span class="count">{pages.length}</span>
      </div>
      <div class="tools">
        {#if kind==='creature'&&app.pages.some(p=>p.type_id===id&&app.statOnly(p))}
          <button class="btn" aria-pressed={app.showStatOnly} onclick={()=>app.showStatOnly=!app.showStatOnly}>
            {app.showStatOnly?'Show lore only':'Include statblock-only notes'}
          </button>
        {/if}
        {#if browsing}
          {#if atlas && !opened}
            <select class="input" aria-label="Location folder" value="" onchange={e=>app.go({name:'type',id,folder:e.currentTarget.value})}>
              <option value="">All folders ({entries.length})</option>
              {#each shelf as g (g.label)}<option value={g.label}>{g.label} ({g.count})</option>{/each}
            </select>
          {:else if !sessions && !party && (sub || options.length && (!opened || opened.kinds.length>1))}
            <select class="input" aria-label={type.name+' type'} value={selected} onchange={e=>selectKind(e.currentTarget.value)}>
              <option value="">All {(opened?.label??plural).toLowerCase()} ({scope.length})</option>
              {#each options as g}
                {#if g.types.length>1}
                  <optgroup label={g.label}>
                    {#each g.types as t}<option value={t.name}>{t.name} ({t.count})</option>{/each}
                  </optgroup>
                {:else}
                  <option value={g.types[0].name}>{g.types[0].name} ({g.types[0].count})</option>
                {/if}
              {/each}
              {#if sub && !options.some(g=>g.types.some(t=>t.name===selected))}<option value={sub}>{sub} (0)</option>{/if}
            </select>
          {/if}
          {#if mode==='cards' && scope.length}
            <label class="lookup">
              <Icon name="search" size={15}/>
              <input type="search" placeholder={'Search '+plural.toLowerCase()+'…'} aria-label={'Search '+plural.toLowerCase()} value={find??''} oninput={e=>search(e.currentTarget.value)}/>
            </label>
          {/if}
        {/if}
        <div class="seg">
          {#if atlas&&!opened}<button aria-pressed={mode === 'folders'} class:on={mode === 'folders'} onclick={() => show('folders')}>Folders</button>{/if}
          {#if party}<button aria-pressed={mode === 'overview'} class:on={mode === 'overview'} onclick={() => show('overview')}>Overview</button>{/if}
          <button aria-pressed={mode === 'cards'} class:on={mode === 'cards'} onclick={() => show('cards')}>Cards</button>
          <button aria-pressed={mode === 'table'} class:on={mode === 'table'} onclick={() => show('table')}>Table</button>
        </div>
        {#if !party&&!sessions}<button class="btn" onclick={() => app.openGallery(type.id)}><Icon name="layers" size={14} /> Templates</button>{/if}
        <button class="btn primary" onclick={() => sessions ? app.openGallery(type.id) : !sub ? opened?.kinds.length === 1 ? app.newPage(type.id, '', { subtype: opened.kinds[0] }) : app.chooseNote(type.id, opened ? { folder: opened.label } : undefined) : preset ? app.createFrom(preset) : app.newPage(type.id, '', { subtype: sub })}>
          <Icon name="plus" size={14} /> {party ? 'Add ' + (app.categoryById.get('_party')?.one ?? 'Party member').toLowerCase() : 'New ' + (sub || type.name)}
        </button>
      </div>
      {#if opened}
        <nav class="subs inside" aria-label="Folder">
          <button class="btn" onclick={() => app.go({ name: 'type', id })}><Icon name="arrow-left" size={14} /> {title}</button>
          <h2>{opened.label}</h2>
        </nav>
      {/if}
    </header>
    <div class="collection" class:browsing>
    <div class:slab={app.paintings && mode !== 'cards'}>
    {#if party && mode === 'overview'}
      <PartyOverview members={pages}/>
    {:else if mode === 'folders'}
      <AtlasFolders folders={shelf} open={folder=>app.go({name:'type',id,folder})}/>
    {:else if !pages.length}
      <div class="empty glass">
        <p>No {party ? 'party members' : sub || opened?.label.toLowerCase() || type.plural.toLowerCase()} yet.</p>
      </div>
    {:else if mode === 'cards'}
      {#key sub}
        <CollectionCards {type} {groups} {cast} places={cast?directory.places:[]} pictures={kind!=='lore'} query={find??''} clear={()=>search('')}/>
      {/key}
    {:else}
      <NoteTable {type} {pages} {cast} {party} {collection} />
    {/if}
    </div>
    </div>
  </div>
{/if}

<style>
  .type-screen {
    container-type:inline-size;
    max-width: 1180px;
    margin: 0 auto;
    padding: 56px 40px 60px;
  }
  .type-screen.parchment { padding:0 0 65px; max-width:none; }
  .heading { display:flex; align-items:center; gap:12px; }
  .type-screen{--side:max(clamp(14px,2.4cqw,40px),calc(50cqw - 620px))}
  .parchment .collection{padding:0 var(--side)}
  .slab{padding:16px 20px 20px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--paper-shadow)}
  .parchment .empty{margin-top:0}
  .parchment .heading { width:100%; }
  .parchment h1 { position:relative; overflow-wrap:anywhere; }
  .parchment .ticon, .parchment .count { display:none; }
  .parchment .tools { width:100%; margin:0; flex-wrap:wrap; }
  .parchment .tools .primary { order:-1; height:34px; padding:0 14px; }
  .parchment .tools .seg { margin-left:auto; background:var(--bg-input); }
  .parchment .seg button.on { color:var(--accent-ink); background:var(--accent); }
  .parchment .empty { border:1px solid var(--line-strong); box-shadow:var(--paper-shadow); background:var(--bg-raised); }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }
  h1 {
    margin: 0;
    font-size: 44px;
    font-weight: 500;
  }
  .count {
    font-size: 14px;
    color: var(--ink-3);
    margin-top: 10px;
  }
  .tools {
    margin-left: auto;
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap:wrap;
    min-width:0;
  }
  .seg {
    display: flex;
    padding: 3px;
    border-radius: var(--radius);
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid var(--line);
  }
  .seg button {
    padding: 4px 12px;
    border-radius: var(--radius);
    font-size: 12.5px;
    color: var(--ink-3);
  }
  .seg button.on {
    background: color-mix(in srgb, var(--ink) 8%, transparent);
    color: var(--ink);
  }
  .collection.browsing { margin-top:22px; }
  .tools select { width:auto; max-width:min(100%,240px); font-size:13px; }
  .lookup { display:flex; align-items:center; gap:9px; padding:0 10px; border:1px solid var(--line-strong);
    background:var(--bg-input); color:var(--ink-2); border-radius:var(--radius); flex:1 1 180px; max-width:320px; min-width:0; }
  .lookup:focus-within { border-color:var(--accent); }
  .lookup input { width:100%; min-width:0; height:32px; color:var(--ink); background:transparent; border:0; outline:none; font-size:13px; }
  .subs {
    flex-basis: 100%;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 18px 0 4px;
  }
  .parchment .subs { margin:0; }
  .inside { align-items:center; }
  .inside h2 { margin:0 10px 0 6px; font:600 22px/1.2 var(--font-display); color:var(--ink); }
  .empty {
    margin-top: 24px;
    padding: 30px;
    text-align: center;
    color: var(--ink-3);
  }
  @container(max-width:640px){
    header,.tools{flex-wrap:wrap}
    .parchment .tools .seg{margin-left:0}
    .heading h1{font-size:32px}
  }
</style>
