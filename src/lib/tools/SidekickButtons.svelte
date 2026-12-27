<script lang="ts">
  import { app } from '../store.svelte';
  import { toolkit } from '../toolkit.svelte';
  import Icon from '../components/Icon.svelte';
  import SidekickIconPicker from '../components/SidekickIconPicker.svelte';
  import SidekickGrid from '../widgets/SidekickGrid.svelte';
  import DmScreen from './DmScreen.svelte';
  import screens from './dmScreen.json';
  import { catalogFor, tableKey, type Edits } from './tableLibrary';
  import TableEditor from './TableEditor.svelte';
  import { nameProblem, saveTable } from './saveTable';
  import { read } from './readTable';
  import { roll } from './dice';
  import type { Source } from './rollTables';
  import { asTable, card, compose, tiles } from './widgetRolls';
  import { builtInId, button, buttonIcons, buttons, defaultLayout, layoutKey, moveTile, readLayout, tableFor, tableId, type Button, type Layout, type Placed } from './sidekickLayout';

  const filters = ['On Sidekick','Not added','All'] as const;
  const catalog = $derived(catalogFor(app.pages,app.settings[tableKey] as Edits));
  const layout = $derived(readLayout(app.settings[layoutKey]));
  const placed = $derived(buttons(layout,catalog));
  let query = $state(''), filter = $state<typeof filters[number]>('On Sidekick'), view = $state<'button'|'new'|'panel'|'screen'>('button'), picked = $state('');
  let name = $state(''), body = $state(''), icon = $state('dices'), error = $state(''), busy = $state(false), reset = $state(false);
  let sample = $state.raw<{ id:string; name:string; lines:string[] }>();

  const configuring = $derived(view==='panel'||view==='screen');
  let searchTopics=$state(''),previous=$state<string[]>();
  const topics=$derived(screens.map(g=>({
    ...g,items:g.items.filter(it=>[g.name,it.title,it.short].join(' ').toLowerCase().includes(searchTopics.trim().toLowerCase()))
  })).filter(g=>g.items.length));
  const shown=(title:string)=>!layout.screenOff.includes(title);
  function showTopics(names:string[],enabled:boolean){
    previous=layout.screenOff;
    const off=new Set(previous);
    for(const name of names)if(enabled)off.delete(name);else off.add(name);
    void set({screenOff:[...off]});
  }

  const mine = (s:Source) => !!s.pageId || s.folder==='Custom';
  const folder = (s:Source) => mine(s) ? 'Your tables' : s.folder.replaceAll('/',' › ');
  const on = (id:string) => layout.tiles.some(t=>t.id===id);
  /** Everything that can be a button: the DM's tables, the ready-made buttons, then the bundled tables. */
  const entries = $derived.by(() => {
    const all=(id:string,group:string) => { const b=button(layout.tiles.find(t=>t.id===id) ?? { id },catalog); return b ? [{ b,group }] : []; };
    const tables=catalog.filter(s=>s.folder!=='Generators').sort((a,b)=>folder(a).localeCompare(folder(b)) || a.name.localeCompare(b.name));
    return [...tables.filter(mine).flatMap(s=>all(tableId(s),folder(s))), ...tiles.flatMap(t=>all(builtInId(t.name),'Ready to use')),
      ...tables.filter(s=>!mine(s)).flatMap(s=>all(tableId(s),folder(s)))];
  });
  const visible = $derived.by(() => {
    const q=query.trim().toLowerCase();
    const from=filter==='On Sidekick' ? placed.map(b=>({ b,group:'' })) : filter==='All' ? entries : entries.filter(e=>!on(e.b.id));
    return from.filter(e=>(e.b.label+' '+(e.b.tile?.name ?? '')+' '+e.group).toLowerCase().includes(q));
  });
  const current = $derived(entries.find(e=>e.b.id===picked)?.b ?? placed[0] ?? entries[0]?.b);
  const saved = $derived(layout.tiles.find(t=>t.id===current?.id));
  const place = $derived(placed.findIndex(b=>b.id===current?.id));
  const own = $derived(current ? current.tile?.name ?? catalog.find(s=>tableId(s)===current!.id)?.name ?? '' : '');
  const folders = $derived.by(() => {
    const groups:Record<string,Source[]>={};
    for (const s of [...catalog].sort((a,b)=>a.name.localeCompare(b.name))) (groups[s.folder==='Generators' ? 'Ready to use' : folder(s)] ??= []).push(s);
    return Object.entries(groups);
  });

  $effect(() => {
    if (!toolkit.sidekickButton) return;
    choose(toolkit.sidekickButton);
    toolkit.sidekickButton=undefined;
  });

  const set = (change:Partial<Layout>) => app.setSetting(layoutKey,$state.snapshot({ ...layout,...change }));
  const editing = $derived(app.sidekick.buttonTable), edited = $derived(editing ? catalog.find(s=>s.key===editing!.key) : undefined);
  function choose(id:string) { picked=id; view='button'; error=''; }
  function add(id:string) { picked=id; void set({ tiles:[...layout.tiles,{ id }] }); }
  function remove(id:string) { picked=id; void set({ tiles:layout.tiles.filter(t=>t.id!==id) }); }
  /** Change one button. An empty value goes back to its default. */
  function change(id:string,next:Partial<Placed>) {
    void set({ tiles:layout.tiles.map(t=>t.id===id ? Object.fromEntries(Object.entries({ ...t,...next }).filter(([,v])=>v)) as unknown as Placed : t) });
  }
  function swapTable(id:string,table:string) {
    change(id,{ table });
    // What it last rolled came from the old table.
    if (app.sidekick.thing===id) Object.assign(app.sidekick,{ choice:'',result:undefined });
  }
  function step(by:number) {
    const to=placed[place+by];
    if (current && to) void set({ tiles:moveTile(layout.tiles,current.id,to.id) });
  }
  async function test(b:Button) {
    if (busy) return;
    busy=true; error='';
    try {
      const shown=card(await compose(tableFor(b,catalog),'',catalog,read,roll));
      sample={ id:b.id,name:shown.name,lines:shown.lines.map(l=>(l.label ? l.label+': ' : '')+l.text.replace(/\*\*/g,'')) };
    } catch (e) { error=e instanceof Error ? e.message : String(e); }
    finally { busy=false; }
  }
  function editTable(b:Button) {
    error='';
    try { open(tableFor(b,catalog)); }
    catch (e) { error=e instanceof Error ? e.message : String(e); }
  }
  function open(s:Source) {
    if (s.pageId) { app.sidekick.buttonTable=null; app.openPage(s.pageId); }
    else app.sidekick.buttonTable={ key:s.key,body:s.body ?? '' };
  }
  async function saveEdit(next?:Source) {
    if (busy || !editing || !edited) return;
    const session=app.sidekick;
    if (editing.body!==edited.body) {
      busy=true; error='';
      const done=await saveTable(edited.key.slice(5),editing.body);
      busy=false;
      if (session!==app.sidekick) return;
      if ('error' in done) { error=done.error; return; }
    }
    error=''; sample=undefined;
    if (next) open(next); else session.buttonTable=null;
  }
  async function create(e:SubmitEvent) {
    e.preventDefault();
    if (busy) return;
    const title=name.trim(), rows=asTable(body);
    error=nameProblem(title,catalog) || (rows ? '' : 'Write at least one result.');
    if (error) return;
    busy=true;
    const made=await saveTable('Custom/'+title,rows);
    busy=false;
    if ('error' in made) { error=made.error; return; }
    const id=tableId(made.source);
    void set({ tiles:[...layout.tiles,{ id,...(icon!=='dices' ? { icon } : {}) }] });
    name=''; body=''; icon='dices'; filter='On Sidekick'; query='';
    choose(id);
  }
</script>

{#snippet iconGrid(chosen:string,pick:(name:string)=>void)}
  <div class="icons" role="group" aria-label="Icon">
    {#each buttonIcons as id}<button type="button" title={id.replaceAll('-',' ')} aria-label={id.replaceAll('-',' ')} aria-pressed={id===chosen} onclick={()=>pick(id)}><Icon name={id} size={18}/></button>{/each}
  </div>
{/snippet}

<div class="editor">
<div class="modes" inert={!!edited} role="group" aria-label="Customise Sidekick">
  <button aria-pressed={!configuring} onclick={()=>view='button'}>Roll buttons</button>
  <button aria-pressed={view==='panel'} onclick={()=>view='panel'}>Appearance</button>
  <button aria-pressed={view==='screen'} onclick={()=>view='screen'}>DM Screen</button>
</div>
<div class="page" class:configuring>
  {#if !configuring}
  <aside inert={!!edited}>
    <div class="search">
      <input class="input" type="search" placeholder="Find a button or table" aria-label="Find a button or table" bind:value={query}/>
      <button class="btn icon" title="New button" aria-label="New button" onclick={()=>{ view='new'; error=''; }}><Icon name="plus"/></button>
    </div>
    <nav>{#each filters as f}<button aria-pressed={filter===f} onclick={()=>filter=f}>{f}{f==='On Sidekick' ? ` (${placed.length})` : ''}</button>{/each}</nav>
    <div class="list">
      {#each visible as { b,group },i (b.id)}
        {#if group && group!==visible[i-1]?.group}<div class="label">{group}</div>{/if}
        <button class="source" aria-pressed={view==='button' && b.id===current?.id} onclick={()=>choose(b.id)}>
          <Icon name={b.icon} size={16}/><span>{b.label}</span>{#if filter==='All' && on(b.id)}<Icon name="check" size={13}/>{/if}
        </button>
      {:else}
        <p>{query.trim() ? 'No matches.' : filter==='On Sidekick' ? 'Sidekick has no buttons yet.' : 'Everything is on Sidekick.'}
          {#if filter!=='All'}<button class="link" onclick={()=>filter='All'}>Search all tables</button>{/if}</p>
      {/each}
    </div>
  </aside>
  {/if}

  <section class="edit">
    {#if editing && edited}
      <h3>{edited.name}</h3>
      {#key editing.key}
        <TableEditor bind:body={editing.body} source={edited} {catalog} {busy} {error} save={()=>saveEdit()} cancel={()=>{ app.sidekick.buttonTable=null; error=''; }} open={saveEdit}/>
      {/key}
    {:else if view==='new'}
      <form onsubmit={create}>
        <h3>New button</h3>
        <label>Name<input class="input" placeholder="Such as Harbour gossip" maxlength="40" bind:value={name}/></label>
        <label>Results<textarea class="input" rows="7" placeholder="One result on each line" bind:value={body}></textarea></label>
        <div class="field">Icon{@render iconGrid(icon,id=>icon=id)}</div>
        {#if error}<p role="alert">{error}</p>{/if}
        <div class="line"><button class="btn primary" disabled={busy}>Add to Sidekick</button><button type="button" class="btn" onclick={()=>{ view='button'; error=''; }}>Cancel</button></div>
        <small>This also makes a roll table, so you can edit the results later.</small>
      </form>
    {:else if view==='panel'}
      <h3>Appearance</h3>
      <div class="settings">
        <label>Buttons per row
          <select class="input" value={layout.columns} onchange={e=>set({ columns:Number(e.currentTarget.value) as Layout['columns'] })}><option value={3}>3</option><option value={4}>4</option><option value={5}>5</option></select></label>
        <label>Icon position
          <select class="input" value={layout.icons} onchange={e=>set({ icons:e.currentTarget.value as Layout['icons'] })}><option value="above">Above the name</option><option value="beside">Beside the name</option><option value="off">Hidden</option></select></label>
        <label>Default tab
          <select class="input" value={layout.open} onchange={e=>set({ open:e.currentTarget.value as Layout['open'] })}><option value="last">Last used tab</option><option value="roll">Roll</option><option value="screen">DM Screen</option></select></label>
        <label>Panel width
          <select class="input" value={layout.wide ? 'wide' : 'normal'} onchange={e=>set({ wide:e.currentTarget.value==='wide' })}><option value="normal">Standard</option><option value="wide">Wide</option></select></label>
      </div>
      <h4>Sidekick icon</h4>
      <SidekickIconPicker/>

      {#if reset}
        <div class="line"><span>Restore the default buttons and panel settings? Your roll tables and mascot will stay the same.</span><button class="btn" onclick={()=>reset=false}>Cancel</button>
          <button class="btn primary" onclick={()=>{ reset=false; previous=undefined; picked=''; void set(defaultLayout()); }}>Reset</button></div>
      {:else}<button class="btn small reset" onclick={()=>reset=true}><Icon name="rotate-ccw" size={14}/>Reset Sidekick</button>{/if}
    {:else if view==='screen'}
      <div class="line title">
        <h3>DM Screen</h3>
        {#if previous}<button class="link" onclick={()=>{void set({screenOff:previous});previous=undefined}}>Undo</button>{/if}
      </div>
      <input class="input" type="search" placeholder="Find a topic" aria-label="Find a topic" bind:value={searchTopics}/>
      {#each topics as g (g.name)}
        {@const count=g.items.filter(it=>shown(it.title)).length}
        {@const all=count===g.items.length}
        <div class="topics">
          <div class="line">
            <h4>{g.name}</h4><small>{count} / {g.items.length}</small>
            <button class="link" onclick={()=>showTopics(g.items.map(it=>it.title),!all)}>{all?'Hide':'Show'} {searchTopics.trim()?'matches':'all'}</button>
          </div>
          <div class="checks">
            {#each g.items as it (it.title)}
              <label title={it.short}><input type="checkbox" checked={shown(it.title)} onchange={e=>showTopics([it.title],e.currentTarget.checked)}/>{it.title}</label>
            {/each}
          </div>
        </div>
      {:else}
        <p>No matching topics. <button class="link" onclick={()=>searchTopics=''}>Clear search</button></p>
      {/each}
    {:else if current}
      <div class="line title">
        <Icon name={current.icon} size={26}/><h3>{current.label}</h3>
        {#if saved}<button class="btn" onclick={()=>remove(current!.id)}><Icon name="eye-off" size={14}/>Remove</button>
        {:else}<button class="btn primary" onclick={()=>add(current!.id)}><Icon name="plus" size={14}/>Add to Sidekick</button>{/if}
      </div>
      {#if saved}
        {#key current.id}
          <label>Name<input class="input" maxlength="40" value={current.label} placeholder={own} onchange={e=>change(current!.id,{ label:e.currentTarget.value.trim() })}/></label>
        {/key}
        <label>Roll table
          <select class="input" value={saved.table && current.key===saved.table ? saved.table : ''} onchange={e=>swapTable(current!.id,e.currentTarget.value)}>
            <option value="">Its own table ({own})</option>
            {#each folders as [group,list]}<optgroup label={group}>{#each list as s (s.key)}<option value={s.key}>{s.name}</option>{/each}</optgroup>{/each}
          </select></label>
      {:else}<p>Add it first to rename it or change its icon.</p>{/if}
      <div class="line">
        <button class="btn" disabled={busy} onclick={()=>test(current!)}><Icon name="dices" size={14}/>Test roll</button>
        <button class="btn" onclick={()=>editTable(current!)}><Icon name="pencil" size={14}/>Edit table</button>
        {#if saved}<span class="order"><button class="btn icon" title="Move earlier" aria-label="Move earlier" disabled={place<1} onclick={()=>step(-1)}><Icon name="arrow-up" size={15}/></button>
          <button class="btn icon" title="Move later" aria-label="Move later" disabled={place===placed.length-1} onclick={()=>step(1)}><Icon name="arrow-down" size={15}/></button></span>{/if}
      </div>
      {#if error}<p role="alert">{error}</p>{/if}
      {#if sample?.id===current.id}<div class="sample" aria-live="polite">{#if sample.name}<b>{sample.name}</b>{/if}{#each sample.lines as l}<div>{l}</div>{/each}</div>{/if}
      {#if saved}
        <div class="field"><div class="line"><span>Icon</span>{#if saved.icon}<button class="link" onclick={()=>change(current!.id,{ icon:'' })}>Restore default icon</button>{/if}</div>
          {@render iconGrid(current.icon,id=>change(current!.id,{ icon:id }))}</div>
      {/if}
    {/if}
  </section>

  <section class="preview" inert={!!edited}>
    {#if view==='screen'}
      <h4>DM Screen preview</h4>
      <div class="panel">
        {#if screens.some(g=>g.items.some(it=>shown(it.title)))}
          <DmScreen preview off={layout.screenOff} columns={layout.columns}/>
        {:else}<p>Choose a topic to show it here.</p>{/if}
      </div>
    {:else}
    <h4>Your Sidekick</h4>
    <small>Drag to reorder. Click a button to change it.</small>
    <div class="panel" class:wide={layout.wide}>
      <SidekickGrid buttons={placed} {layout} chosen={view==='button' ? current?.id ?? '' : ''} label="Your buttons" pick={b=>choose(b.id)}
        reorder={(id,onto)=>void set({ tiles:moveTile(layout.tiles,id,onto) })}/>
    </div>
    {/if}
  </section>
</div>
</div>

<style>
  .editor{height:100%;display:grid;grid-template-rows:auto minmax(0,1fr)}
  .modes{display:flex;gap:16px;flex-wrap:wrap;border-bottom:1px solid var(--line);margin-bottom:16px}
  .modes button{font:500 14px var(--font-ui);padding:6px 2px 10px;color:var(--ink-2);border-bottom:2px solid transparent}
  .modes button:is(:hover,[aria-pressed=true]){border-color:var(--accent);color:var(--accent)}
  .page.configuring{grid-template-columns:minmax(0,1fr) minmax(300px,384px);grid-template-rows:minmax(0,1fr)}
  .configuring .edit{padding-left:0;grid-column:1;grid-row:1;overflow:auto}
  .configuring .preview{grid-column:2;grid-row:1;overflow:auto}
  .reset{align-self:flex-start;margin-top:10px}
  .topics .line{padding-bottom:6px;border-bottom:1px solid var(--line);margin-bottom:6px}
  .topics h4{margin:0;flex:1}
  .page { display:grid; grid-template-columns:clamp(230px,24%,320px) minmax(0,1fr) minmax(300px,384px); height:100%; min-height:0; font:14px/1.5 var(--font-ui); color:var(--ink); }
  aside { display:flex; flex-direction:column; min-height:0; gap:10px; padding:3px 16px 0 0; border-right:1px solid var(--line-strong); }
  section { min-height:0; overflow:auto; overscroll-behavior:contain; }
  .edit { display:flex; flex-direction:column; gap:14px; padding:3px 24px 16px; }
  .edit > :global(*) { flex:none; }
  .edit > :global(.table-editor) { flex:1 1 0; min-height:320px; }
  [inert] { opacity:.55; }
  form { display:grid; gap:14px; }
  .search,.line,nav,.source { display:flex; align-items:center; gap:8px; }
  .search input { flex:1; min-width:0; }
  .line { flex-wrap:wrap; }
  .title :global(svg) { color:var(--accent); }
  .title h3,.line > span:first-child { flex:1; min-width:0; }
  .order { display:flex; gap:6px; margin-left:auto; }
  nav { gap:0; justify-content:space-between; }
  nav button { padding:5px; font-size:12px; color:var(--accent); }
  .list { flex:1; min-height:0; overflow:auto; overscroll-behavior:contain; }
  .list .label { padding:12px 8px 4px; color:var(--ink-2); }
  .source { width:100%; padding:6px 9px; text-align:left; color:var(--ink); border-left:2px solid transparent; }
  .source span { flex:1; min-width:0; overflow-wrap:anywhere; }
  .source :global(svg) { flex:none; color:var(--accent); }
  nav [aria-pressed=true],.source[aria-pressed=true],.source:hover { background:var(--bg-embed); color:var(--accent); border-color:var(--accent); }
  h3 { margin:0; font:600 26px/1.25 var(--font-display); color:var(--h1); overflow-wrap:anywhere; }
  h4 { margin:8px 0 0; font:600 17px/1.3 var(--font-display); color:var(--h2); }
  label,.field { display:grid; gap:5px; font-weight:550; font-size:13px; }
  label .input { width:100%; font-weight:400; }
  textarea { padding:9px 11px; line-height:1.55; resize:vertical; }
  .icons { display:grid; grid-template-columns:repeat(auto-fill,minmax(36px,1fr)); gap:4px; }
  .icons button { display:grid; place-items:center; height:36px; color:var(--ink-2); border:1px solid transparent; border-radius:var(--radius-sm); }
  .icons button:hover { color:var(--accent); background:var(--accent-soft); }
  .icons [aria-pressed=true] { color:var(--accent); background:var(--accent-soft); border-color:var(--accent); }
  .settings { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; }
  .checks { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(200px,100%),1fr));gap:3px 8px; }
  .checks label { display:flex; align-items:center; gap:7px; min-height:34px; font-weight:400; padding:4px 7px;cursor:pointer }
  .checks label:hover{background:var(--accent-soft)}
  .checks input{margin:0;accent-color:var(--accent)}
  .sample { padding:12px 14px; border-left:3px solid var(--accent); background:var(--bg-raised); user-select:text; }
  .sample b { display:block; font:600 20px/1.3 var(--font-display); color:var(--h1); }
  .preview { padding:3px 2px 16px 20px; border-left:1px solid var(--line-strong); }
  .preview h4 { margin:0; }
  .panel { margin-top:10px; padding:14px; background:var(--bg-raised); border:1px solid var(--line-strong); border-radius:max(var(--radius),6px); }
  small { color:var(--ink-2); font-size:13px; }
  p { margin:0; color:var(--ink-2); }
  .link { font-size:13px; font-weight:500; color:var(--accent); }
  .link:hover { text-decoration:underline; text-underline-offset:3px; }
  p[role=alert] { color:var(--danger); }
  @container(max-width:1020px) {
    .page { grid-template-columns:clamp(210px,32%,290px) minmax(0,1fr); grid-template-rows:auto minmax(0,1fr); overflow:auto; height:auto; min-height:100%; }
    aside { grid-row:1/3; max-height:calc(100dvh - 170px); position:sticky; top:0; }
    .preview { order:-1; grid-column:2; border:0; padding:3px 0 16px 20px; overflow:visible; }
    .panel { max-width:384px; }
    .panel.wide { max-width:532px; }
    .edit { grid-column:2; padding-left:20px; overflow:visible; }
    .edit > :global(.table-editor) { flex:none; max-height:75dvh; }
  }
  @container(max-width:1020px){
    .editor{height:auto;display:block}
    .configuring .preview{position:sticky;top:0;max-height:calc(100dvh - 170px)}
    .page.configuring{height:auto}
    .page:not(.configuring) .preview{order:initial}
  }
  @container(max-width:750px){
    .page.configuring{display:flex;flex-direction:column}
    .configuring .preview{order:initial;position:static;padding:10px 0}
    .configuring .edit{padding-right:0}
  }
  @container(max-width:600px) {
    .page { grid-template-columns:minmax(0,1fr); grid-template-rows:none; }
    aside { grid-row:auto; position:static; max-height:300px; padding:0 0 12px; border-right:0; border-bottom:1px solid var(--line-strong); }
    .preview,.edit { grid-column:1; padding-inline:0; }
  }
</style>
