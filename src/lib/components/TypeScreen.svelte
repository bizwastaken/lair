<script lang="ts">
  // All pages of one type, as a card gallery or a sortable table (like Obsidian Bases).
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import { app } from '../store.svelte';
  import PartyOverview from './PartyOverview.svelte';
  import PeopleList from './PeopleList.svelte';
  import LoreCards from './LoreCards.svelte';
  import NoteTable from './NoteTable.svelte';
  import Painting, { galleries } from './Painting.svelte';
  import Icon from './Icon.svelte';

  import {cardTypeIds} from '../seed';
  import {newestFirst} from '../sessions';
  import {foldersFor,characterGroup,isPartyMember,noteKinds} from '../noteFolders';
  import AtlasFolders from './AtlasFolders.svelte';
  import {untrack} from 'svelte';
  let { id, initial, folder, find }: { id: string; initial?:string; folder?:string; find?:string } = $props();

  const type = $derived(app.typeById.get(id));
  const atlas=$derived(cardTypeIds(app.types).get('location')===id);
  const lore = $derived(cardTypeIds(app.types).get('lore') === id);
  const sessions = $derived(cardTypeIds(app.types).get('session') === id);
  const people = $derived(cardTypeIds(app.types).get('character') === id);
  const party = $derived(people && isPartyMember(initial ?? ''));
  const collection = $derived(party ? 'party.' + id : id);
  const viewKey = $derived('noteView.' + collection + (atlas && folder ? '.folder' : ''));
  function show(view: 'folders' | 'cards' | 'table' | 'overview' | 'people') {
    if (view !== 'people' && !atlas) keepSearch('', '');
    if (mode !== view) app.setSetting(viewKey, view).catch(() => app.notify('Could not save this view.', 'error'));
  }
  // Kept on the view, so Back returns to the same search.
  function keepSearch(find: string, folder: string) {
    if (app.view.name === 'type') { app.view.find = find; app.view.folder = folder; }
  }
  let sub = $state(untrack(()=>initial??''));
  const entries = $derived(app.pages.filter(p => p.type_id === id && !(sessions && p.subtype==='Scene' && p.parent_id && app.pageById.has(p.parent_id)) && (!people || party === isPartyMember(p.subtype))));
  const group = (s:string) => people && !party ? characterGroup(s) : s;
  const kinds = $derived.by(() => {
    if (!type || party || sessions) return [];
    const options = noteKinds(type, people ? 'character' : id);
    return [...new Set([...options, ...entries.map(p => group(p.subtype))])]
      .filter(s => s && (!people || !isPartyMember(s)));
  });
  const loreGroups = $derived(lore && type ? foldersFor('lore', type, entries).filter(g => g.pages.length) : []);
  const selectedLore = $derived(loreGroups.find(g=>inKinds(g.kinds,sub))?.kinds[0] ?? sub);
  function selectLore(value:string) {
    sub = value;
    if (app.view.name === 'type') app.view.subtype = sub || undefined;
  }
  const kindGroups=$derived(!type||party?[]:atlas?foldersFor('location',type,entries):people?foldersFor('character',{...type,subtypes:[]},entries):[]);
  // The Atlas opens on the same folders as the sidebar, empty ones included.
  const inKinds=(kinds:string[],s:string)=>kinds.some(k=>k.toLowerCase()===s.toLowerCase());
  const shelf=$derived(atlas?kindGroups.map(g=>({label:g.label,kinds:g.kinds,count:entries.filter(p=>inKinds(g.kinds,p.subtype)).length})):[]);
  const opened=$derived(atlas&&folder?shelf.find(g=>g.label===folder):undefined);
  const mode = $derived((app.settings[viewKey] === 'table' && (atlas || (!folder && !find))) || (sessions && app.settings[viewKey] !== 'cards') ? 'table' :
    atlas && !opened && app.settings[viewKey] !== 'cards' ? 'folders' :
    party && app.settings[viewKey] !== 'cards' ? 'overview' :
    people && !party && (folder || find || app.settings[viewKey] !== 'cards') ? 'people' : 'cards');
  let was=untrack(()=>folder);
  $effect(()=>{if(folder!==was){was=folder;if(atlas)sub=''}});
  const preset = $derived(sub ? app.templatesFor(id).find((t) => t.subtype?.toLowerCase() === sub.toLowerCase() && !t.custom) : undefined);
  const order = $derived(sessions ? [...entries].sort(newestFirst) : entries);
  const pages = $derived(order.filter(p => party || sessions || !sub || group(p.subtype).toLowerCase() === sub.toLowerCase()).filter(p => !opened || inKinds(opened.kinds, p.subtype)));
</script>

{#if type}
  <div class="type-screen fade-in" class:parchment={app.paintings}>
    <header class:page-banner={app.paintings} class:lap={app.paintings && !lore}>
        {#if app.paintings}<Painting scope={'collection.'+collection} painting={party ? 'return' : galleries[id] || 'departure'} />{/if}
      <div class="heading">
      <span class="ticon" style:color={type.color}><Icon name={type.icon} size={22} stroke={1.5} /></span>
      <h1 class:painted-title={app.paintings}>{party || sessions || atlas ? app.categoryName(id, party) : type.plural}</h1>
      <span class="count">{pages.length}</span>
      </div>
      <div class="tools" class:lore>
        {#if lore && entries.length}
          <select class="input" aria-label="Lore type" value={selectedLore} onchange={e=>selectLore(e.currentTarget.value)}>
            <option value="">All lore ({entries.length})</option>
            {#each loreGroups as g}
              {#if g.kinds[0]}<option value={g.kinds[0]}>{g.label} ({g.pages.length})</option>{/if}
            {/each}
            {#if sub && !loreGroups.some(g=>inKinds(g.kinds,sub))}<option value={sub}>{sub} (0)</option>{/if}
          </select>
          {#if mode==='cards'}
            <label class="lookup">
              <Icon name="search" size={15}/>
              <input type="search" placeholder="Search lore…" aria-label="Search lore" value={find??''} oninput={e=>keepSearch(e.currentTarget.value,'')}/>
            </label>
          {/if}
        {/if}
        <div class="seg">
          {#if atlas&&!opened}<button aria-pressed={mode === 'folders'} class:on={mode === 'folders'} onclick={() => show('folders')}>Folders</button>{/if}
          {#if party}<button aria-pressed={mode === 'overview'} class:on={mode === 'overview'} onclick={() => show('overview')}>Overview</button>{/if}
          {#if people && !party}<button aria-pressed={mode === 'people'} class:on={mode === 'people'} onclick={() => show('people')}>List</button>{/if}
          <button aria-pressed={mode === 'cards'} class:on={mode === 'cards'} onclick={() => show('cards')}>Cards</button>
          <button aria-pressed={mode === 'table'} class:on={mode === 'table'} onclick={() => show('table')}>Table</button>
        </div>
        {#if !party&&!sessions}<button class="btn" onclick={() => app.openGallery(type.id)}><Icon name="layers" size={14} /> Templates</button>{/if}
        <button class="btn primary" onclick={() => sessions ? app.openGallery(type.id) : !sub ? opened?.kinds.length === 1 ? app.newPage(type.id, '', { subtype: opened.kinds[0] }) : app.chooseNote(type.id, opened ? { folder: opened.label } : undefined) : preset ? app.createFrom(preset) : app.newPage(type.id, '', { subtype: sub })}>
          <Icon name="plus" size={14} /> {party ? 'Add ' + (app.categoryById.get('_party')?.one ?? 'Party member').toLowerCase() : 'New ' + (sub || type.name)}
        </button>
      </div>
    {#if mode === 'people'}
      <!-- The list has its own search and filters. -->
    {:else if opened}
      <nav class="subs inside" aria-label="Folder">
        <button class="btn" onclick={() => app.go({ name: 'type', id })}><Icon name="arrow-left" size={14} /> Atlas</button>
        <h2>{opened.label}</h2>
        {#if opened.kinds.length > 1}
          <button class="chip" class:on={!sub} onclick={() => (sub = '')}>All</button>
          {#each opened.kinds as s}<button class="chip" class:on={sub === s} onclick={() => (sub = s)}>{s}</button>{/each}
        {/if}
      </nav>
    {:else if atlas && mode !== 'folders'}
      <div class="subs">
        <select class="input" aria-label="Location folder" value="" onchange={e=>app.go({name:'type',id,folder:e.currentTarget.value})}>
          <option value="">All folders</option>
          {#each shelf as g (g.label)}<option value={g.label}>{g.label} ({g.count})</option>{/each}
        </select>
      </div>
    {:else if people && !party && type}
      <div class="subs">
        <select class="input" aria-label="Filter characters" bind:value={sub}>
          <option value="">All characters</option>
          {#each kindGroups as group}
            {#if group.kinds[0]}<optgroup label={group.label}>{#each group.kinds as name}<option value={name}>{name}</option>{/each}</optgroup>{/if}
          {/each}
        </select>
      </div>
    {:else if !lore && !atlas && kinds.length}
      <div class="subs">
        <button class="chip" class:on={!sub} onclick={() => (sub = '')}>All</button>
        {#each kinds as s}
          <button class="chip" class:on={sub === s} onclick={() => (sub = s)}>{s}</button>
        {/each}
      </div>
    {/if}
    </header>
    <div class="collection" class:lore>
    <!-- Cards reach up into the banner one by one. Anything else does it as one card. -->
    <div class:slab={app.paintings && mode !== 'cards'}>
    {#if party && mode === 'overview'}
      <PartyOverview members={pages}/>
    {:else if mode === 'people'}
      <PeopleList {find} {folder} onchange={keepSearch}/>
    {:else if mode === 'folders'}
      <AtlasFolders folders={shelf} open={folder=>app.go({name:'type',id,folder})}/>
    {:else if !pages.length}
      <div class="empty glass">
        <p>No {party ? 'party members' : sub || opened?.label.toLowerCase() || type.plural.toLowerCase()} yet.</p>
      </div>
    {:else if lore && mode === 'cards'}
      {#key sub}
        <LoreCards {type} groups={sub ? loreGroups.filter(g=>inKinds(g.kinds,sub)) : loreGroups} query={find??''} clear={()=>keepSearch('','')}/>
      {/key}
    {:else if mode === 'cards'}
      <div class="cards">
        {#each pages as p (p.id)}
          <button class="card" onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
            <div class="art" class:missing={!p.banner} style:background-image={p.banner ? `url("${app.asset(p.banner)}")` : undefined} style:--c={type.color}>
              {#if !p.banner && app.paintings}
                <div class="crest"><Icon name={type.icon} size={38} stroke={1.25}/></div>
              {:else if !p.banner}<Icon name={type.icon} size={28} stroke={1.2} />{/if}
            </div>
            <div class="body">
              <div class="title">{p.title}</div>
              {#if p.subtype && !party && !sessions}<div class="sub">{p.subtype}</div>{/if}
              {#if p.summary}<div class="summary">{p.summary}</div>{/if}
            </div>
          </button>
        {/each}
      </div>
    {:else}
      <NoteTable {type} {pages} {party} {collection} />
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
  .parchment .cards { grid-template-columns:repeat(auto-fill,minmax(210px,1fr)); gap:22px; margin-top:0; }
  .parchment .card, .parchment .empty { border:1px solid var(--line-strong); box-shadow:var(--paper-shadow); background:var(--bg-raised); }
  .parchment .card { display:flex; flex-direction:column; align-items:stretch; min-width:0; }
  .parchment .art { aspect-ratio:1; height:auto; width:100%; border-bottom:1px solid var(--line-strong); }
  .parchment .art.missing { background:var(--bg-input) url('/art/empire-arcadia.jpg') center/cover; }
  .parchment .card:nth-child(3n+2) .art.missing { background-image:url('/art/pine-forest.jpg'); }
  .parchment .card:nth-child(3n+3) .art.missing { background-image:url('/art/twilight.jpg'); }
  .crest { display:grid; place-items:center; border:3px double var(--brass); border-radius:50%; width:72px; height:72px; background:color-mix(in srgb,var(--binding) 84%,transparent); color:var(--on-art); }
  .parchment .title { font-size:20px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .parchment .sub { color:var(--accent); font-style:normal; }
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
  .collection.lore { margin-top:22px; }
  .tools.lore { flex-wrap:wrap; min-width:0; }
  .tools.lore select { width:auto; max-width:min(100%,240px); font-size:13px; }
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
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 14px;
    margin-top: 22px;
  }
  .card {
    text-align: left;
    border-radius: var(--radius);
    overflow: hidden;
    border: 1px solid var(--line);
    background: color-mix(in srgb, var(--bg-app) 55%, transparent);
    backdrop-filter: var(--blur);
    transition: transform 0.14s ease-out;
  }
  .card:hover {
    transform: translateY(-3px);
    border-color: var(--line-strong);
    box-shadow: var(--shadow);
  }
  .art {
    height: 120px;
    display: grid;
    place-items: center;
    background-size: cover;
    background-position: center;
    background-color: color-mix(in srgb, var(--c) 14%, transparent);
    color: color-mix(in srgb, var(--c) 75%, white);
  }
  .body {
    padding: 11px 13px 13px;
  }
  .title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 600;
  }
  .sub {
    font-size: 13px;
    color: var(--ink-3);
    font-style: italic;
  }
  .summary {
    margin-top: 6px;
    font-size: 12.5px;
    color: var(--ink-2);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  @container(max-width:640px){
    header,.tools{flex-wrap:wrap}
    .parchment .tools .seg{margin-left:0}
    .heading h1{font-size:32px}
  }
</style>
