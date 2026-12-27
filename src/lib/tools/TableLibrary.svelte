<script lang="ts">
  import {app} from '../store.svelte';
  import {isOpen,toolkit} from '../toolkit.svelte';
  import Icon from '../components/Icon.svelte';
  import {catalogFor,tableKey,type Edits} from './tableLibrary';
  import TableEditor from './TableEditor.svelte';
  import {shortLinks} from './tableRows';
  import {deleteTable,nameProblem,saveTable} from './saveTable';
  import {layoutKey,readLayout,tableId,builtInId} from './sidekickLayout';
  import {builtIn} from './widgetRolls';
  import {generate,type Source,type Table,type Draw} from './rollTables';
  import {read} from './readTable';
  import {roll} from './dice';

  const tool=$derived(app.sidekick);
  const edits=$derived((app.settings[tableKey] as Edits)??{});
  const catalog=$derived(catalogFor(app.pages,edits));
  let query=$state(''),filter=$state('All'),error=$state(''),busy=$state(false),reset=$state(false);
  let tables=$state.raw<Table[]>([]),hit=$state<Draw>(),revision=$state(0);
  const draft=$derived(tool.tableDraft);
  const pins=$derived((app.settings.pinnedTables as string[])??[]);
  let selectedKey=$state(''),group=$state('');
  const folder=(s:Source)=>s.pageId?'Campaign':s.folder.replaceAll('/',' › ');
  const category=(s:Source)=>s.pageId||s.folder==='Custom'?'Campaign':s.folder.split('/')[0];
  const groups=$derived([...new Set(catalog.map(category))].sort());
  const visible=$derived(catalog.filter(s=>(filter==='All'||(filter==='Pinned'?pins.includes(s.key):filter==='Edited'?s.edited:category(s)==='Campaign'))&&
    (!group||category(s)===group)&&(s.folder+' '+s.name).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>folder(a).localeCompare(folder(b))||a.name.localeCompare(b.name)));
  const selected=$derived(draft?catalog.find(s=>s.key===draft.key):visible.find(s=>s.key===selectedKey)??visible[0]);
  const references=$derived([...new Set(tables.flatMap(t=>t.rows.flatMap(r=>[...r.text.matchAll(/\x60table:\s*([^\x60]+)\x60/gi)].map(m=>m[1].split('#')[0].trim()))))]);
  function target(name:string){
    return catalog.find(s=>s.folder+'/'+s.name===name||s.name===name);
  }
  function focus(s:Source){
    filter='All';group=''; query='';selectedKey=s.key;
  }
  function edit(s:Source,row?:number){
    if(s.pageId)app.openPage(s.pageId);
    else tool.tableDraft={key:s.key,name:s.name,body:s.body??'',row};
  }
  /** Go from the table being edited to one it rolls on, keeping any changes. */
  async function follow(s:Source){
    const was=catalog.find(t=>t.key===draft?.key);
    if(!draft||(was?was.body!==draft.body:draft.name.trim()||draft.body.trim()!=='-')){await apply();if(tool.tableDraft)return}
    tool.tableDraft=null;focus(s);edit(s);
  }
  $effect(()=>{
    if (!toolkit.tableTarget) return;
    const target = catalog.find(s=>s.key===toolkit.tableTarget),editing=toolkit.tableEdit;
    toolkit.tableTarget=toolkit.tableEdit=undefined;
    if(target&&!draft){focus(target);if(editing)edit(target)}
  });
  $effect(()=>{
    const s=selected;
    void revision;
    let current=true;
    error='';hit=undefined;tables=[];reset=false;
    if(s)read(s).then(list=>{if(current)tables=list}).catch(e=>{if(current)error=String(e)});
    return ()=>{current=false};
  });
  async function test(t:Table){
    const s=selected;
    if(!s||busy||draft)return;
    busy=true;error='';
    try{
      const result=await generate(s,t,catalog,read,roll);
      if(selected===s){hit=result;tool.history=[result,...tool.history].slice(0,30)}
    }catch(e){error=String(e)}finally{busy=false}
  }
  function shortcut(e:KeyboardEvent){
    if(isOpen('Roll Tables')&&!toolkit.sidekick&&!e.defaultPrevented&&e.altKey&&e.code==='KeyR'&&!e.repeat&&!draft&&tables[0]&&!app.paletteOpen&&!document.querySelector('dialog[open]')){
      e.preventDefault();void test(tables[0]);
    }
  }
  async function apply(restore=false){
    if(busy)return;
    const session=tool, name=draft?.name.trim()??selected?.name??'';
    const path=selected?selected.key.slice(5):'Custom/'+name;
    const problem=selected?'':nameProblem(name,catalog);
    if(problem){error=problem;return}
    if(!restore&&!draft)return;
    if(!restore&&selected&&draft!.body===selected.body){tool.tableDraft=null;error='';return}
    busy=true;
    const saved=await saveTable(path,restore?null:draft!.body);
    busy=false;
    if(session!==app.sidekick)return;
    if('error' in saved){error=saved.error;return}
    session.tableDraft=null;session.locked={};session.previous=undefined;focus(saved.source);revision++;
  }
  async function drop(){
    if(busy||!selected)return;
    const s=selected,session=tool;
    busy=true;
    const problem=await deleteTable(s);
    busy=false;
    if(session!==app.sidekick)return;
    if(problem){error=problem;reset=false;return}
    if(layout.tiles.some(t=>t.id===tableId(s)))void app.setSetting(layoutKey,{...layout,tiles:layout.tiles.filter(t=>t.id!==tableId(s))});
    app.notify('Deleted '+s.name+'.');
  }
  const layout=$derived(readLayout(app.settings[layoutKey]));
  /** The Sidekick button for a table: a bundled recipe uses its own button. */
  const buttonId=(s:Source)=>s.folder==='Generators'&&builtIn(s.name)?builtInId(s.name):tableId(s);
  const onSidekick=$derived(!!selected&&layout.tiles.some(t=>t.id===buttonId(selected!)));
  function toggleSidekick(){
    const id=buttonId(selected!),was=onSidekick;
    void app.setSetting(layoutKey,{...layout,tiles:was?layout.tiles.filter(t=>t.id!==id):[...layout.tiles,{id}]});
    app.notify(selected!.name+(was?' is off Sidekick.':' is on Sidekick.'));
  }
</script>

<svelte:window onkeydown={shortcut}/>
<div class="library">
  <aside inert={!!draft}>
    <div class="search">
      <input class="input" type="search" placeholder="Find a table or folder" aria-label="Find a roll table" bind:value={query}/>
      <button class="btn icon" title="New table" onclick={()=>tool.tableDraft={key:'',name:'',body:'- '}}><Icon name="plus"/></button>
    </div>
    <select class="input" aria-label="Table folder" bind:value={group} onchange={()=>filter='All'}>
      <option value="">All folders</option>
      {#each groups as g}<option value={g}>{g}</option>{/each}
    </select>
    <nav>{#each ['All','Campaign','Pinned','Edited'] as f}
      <button aria-pressed={filter===f} onclick={()=>{filter=f;group=''}}>{f}</button>
    {/each}</nav>
    <div class="list">
      {#each visible as s,i (s.key)}
        {#if !i||folder(visible[i-1])!==folder(s)}<div class="label">{folder(s)}</div>{/if}
        <button class="source" aria-pressed={s===selected} onclick={()=>selectedKey=s.key}>
          {s.name}{#if s.edited}<Icon name="pencil" size={12}/>{:else if pins.includes(s.key)}<Icon name="pin" size={12}/>{/if}
        </button>
      {:else}<p>No matching tables.</p>{/each}
    </div>
  </aside>
  <section>
    {#if draft}
      {#if draft.key}<h3>{draft.name}</h3>{:else}<input class="input" aria-label="Table name" placeholder="Table name" bind:value={draft.name}/>{/if}
      {#key draft.key}
        <TableEditor bind:body={draft.body} source={selected} row={draft.row} {catalog} {busy} {error} save={()=>apply()} cancel={()=>{tool.tableDraft=null;error=''}} open={follow}/>
      {/key}
    {:else if selected}
      <div class="line">
        <h3>{selected.name}</h3>
        <button class="btn icon" title={pins.includes(selected.key)?'Unpin table':'Pin table'} aria-pressed={pins.includes(selected.key)}
          onclick={()=>app.setSetting('pinnedTables',pins.includes(selected!.key)?pins.filter(k=>k!==selected!.key):[...pins,selected!.key])}><Icon name="pin" size={14}/></button>
        <button class="btn" aria-pressed={onSidekick} onclick={toggleSidekick}><Icon name={onSidekick?'check':'plus'} size={14}/>{onSidekick?'On Sidekick':'Add to Sidekick'}</button>
        {#if selected.pageId}
          <button class="btn" onclick={()=>app.openPage(selected!.pageId!)}>Open source</button>
        {:else}
          {#if selected.edited&&selected.original}
            <button class="btn" onclick={()=>reset=!reset}>Restore</button>
          {:else if selected.edited}
            <button class="btn" onclick={()=>reset=!reset}>Delete</button>
          {/if}
          <button class="btn" disabled={busy} onclick={()=>edit(selected!)}><Icon name="pencil" size={14}/>Edit</button>
        {/if}
      </div>
      {#if reset&&!selected.original}
        <div class="line"><small>Delete this table for good?</small><button class="btn" onclick={()=>reset=false}>Cancel</button><button class="btn primary" disabled={busy} onclick={drop}>Delete table</button></div>
      {:else if reset}
        <div class="line"><small>Replace your edits with the current default?</small><button class="btn" onclick={()=>reset=false}>Cancel</button><button class="btn primary" disabled={busy} onclick={()=>apply(true)}>Restore default</button></div>
      {/if}
      {#if hit}<div class="hit">{#if hit.die!=='d1'}<b>{hit.die} · {hit.total}</b>{/if} {hit.text.replace(/\*\*/g,'')}</div>{/if}
      <div class="rows" data-preview-table={selected.key}>
        {#if references.length}
          <div class="links"><span class="label">Uses</span>
            {#each references as name}
              {@const link=target(name)}
              {#if link}<button title={name} onclick={()=>focus(link)}>{link.name}</button>{/if}
            {/each}
          </div>
        {/if}
        {#each tables as t,ti}
          <div class="line roll"><strong>{t.name==='List'?'Results':t.name}</strong>
            <button class="btn primary small" disabled={busy||!!t.error} onclick={()=>test(t)}><Icon name="dices" size={14}/>{t.die==='d1'?'Generate':'Roll '+t.die}</button>
          </div>
          {#if t.error}<p role="alert">{t.error}</p>{/if}
          {#each t.rows as r,ri}
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <div class="row" title={selected.pageId?undefined:'Double-click to edit'} ondblclick={()=>edit(selected!,tables.slice(0,ti).reduce((n,x)=>n+x.rows.length,0)+ri)}><b>{r.low}{r.low!==r.high?'–'+r.high:''}</b><span>{shortLinks(r.text)}</span></div>
          {/each}
        {/each}
      </div>
    {:else}<p>Use + to create a roll table or choose a different filter.</p>{/if}
    {#if error&&!draft}<p role="alert">{error}</p>{/if}
  </section>
</div>
<style>
  .library{display:grid;grid-template-columns:clamp(260px,26%,360px) minmax(0,1fr);height:100%;min-height:0;font:14px/1.5 var(--font-ui);color:var(--ink)}
  aside,section{display:flex;flex-direction:column;min-height:0;gap:10px;padding:3px 16px 0 0}
  aside{border-right:1px solid var(--line-strong)}
  section{padding:3px 0 0 20px;overflow:auto}
  .line,.search,nav,.links,.source{display:flex;align-items:center;gap:8px}
  .line,.links{flex-wrap:wrap}
  .line>:first-child,.search input{flex:1;min-width:0}
  .source{width:100%;padding:6px 9px;text-align:left;color:var(--ink);justify-content:space-between;border-left:2px solid transparent}
  button[aria-pressed=true],.source:hover{background:var(--bg-embed);color:var(--accent);border-color:var(--accent)}
  nav{gap:0;justify-content:space-between}
  nav button,.links button{font-size:12px;color:var(--accent);padding:5px}
  .links button{text-decoration:underline;text-underline-offset:3px}
  .list,.rows{overflow:auto;min-height:0;flex:1;overscroll-behavior:contain}
  .list .label{padding:12px 8px 4px;color:var(--ink-2)}
  h3{font:600 26px var(--font-display);color:var(--h1);margin:0;overflow-wrap:anywhere}
  .roll{position:sticky;top:0;padding:7px 10px;background:color-mix(in srgb,var(--bg-raised) 91%,var(--binding))}
  .row{display:grid;grid-template-columns:62px 1fr;gap:10px;padding:8px 10px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
  .row b,.hit b{font-weight:550;color:var(--accent);font-variant-numeric:tabular-nums}
  .hit{padding:10px;border-left:3px solid var(--accent);background:var(--bg-note);max-height:120px;overflow:auto;user-select:text}
  .hit b{margin-right:8px}
  small{color:var(--ink-2);font-size:13px}
  p[role=alert]{color:var(--danger);margin:0}
  @container(max-width:740px){.library{grid-template-columns:1fr;grid-template-rows:minmax(152px,35%) minmax(180px,1fr)}aside{border:0;padding:0}section{padding:12px 0 0}}
</style>
