<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../store.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import Icon from '../components/Icon.svelte';
  import SidekickMascot from '../components/SidekickMascot.svelte';
  import Sidekick from '../tools/Sidekick.svelte';
  import DmScreen from '../tools/DmScreen.svelte';
  import RulesWidget from './RulesWidget.svelte';
  import SidekickCustomise from './SidekickCustomise.svelte';
  import { showTool, toolkit } from '../toolkit.svelte';
  import { insertAtCursor } from '../editor/insertPoint';
  import { catalogFor, tableKey, type Edits } from '../tools/tableLibrary';
  import { roll } from '../tools/dice';
  import type { Draw, Source, Table } from '../tools/rollTables';
  import { read } from '../tools/readTable';
  import { builtIn, card, compose, fresh, lookup, noteFrom, optionsFor, seenKey, seenLimit, several, together, type Line, type Rolled } from '../tools/widgetRolls';
  import { builtInId, button, buttons, layoutKey, readLayout, tableId, type Button } from '../tools/sidekickLayout';
  import { cardTypeIds } from '../seed';
  import { fmtIso } from '../calendar';
  import { planNote, sessionTitle } from '../sessionPlan';

  let { close }: { close:()=>void } = $props();
  const tabs = [['roll','Roll','dices'],['screen','DM Screen','book-open'],['rules','Rules','scale']] as const;
  const subpages:Record<string,string> = { tables:'All tables', history:'History', customise:'Customise' };
  // The panel unmounts when it closes, so its place lives with the rest of Sidekick's session state.
  const tool = $derived(app.sidekick);
  const catalog = $derived(catalogFor(app.pages,app.settings[tableKey] as Edits));
  const layout = $derived(readLayout(app.settings[layoutKey]));
  const grid = $derived(buttons(layout,catalog));
  const saved = $derived((app.settings.sidekickSaved as Draw[] | undefined) ?? []);
  let busy = $state(false);
  let error = $state('');
  let viewingSaved = $state(false);
  let options = $state.raw<string[]>([]);
  const matches = (a:Draw,b:Draw) => a.name===b.name && a.source===b.source && a.text===b.text;
  const plain = (s:string) => s.replace(/\*\*/g,'');
  const find = (id:string):Button|undefined => grid.find(b=>b.id===id) ?? (id ? button({ id },catalog) : undefined);
  /** Rolls saved before buttons had ids are matched by the table they came from. */
  const madeBy = (hit:Draw) => find((hit as Draw & { tile?:string }).tile ?? (builtIn(hit.source) ? builtInId(hit.source) : ''));
  const current = $derived(find(tool.thing));
  const results = $derived<Rolled[]>(tool.result ? tool.result.set ?? [tool.result] : []);
  const kept = $derived(!!tool.result && saved.some(r=>matches(tool.result!,r)));

  untrack(() => {
    if (!app.sidekick.page) app.sidekick.page = layout.open==='screen' ? 'screen' : 'roll';
    else if (layout.open!=='last' && !app.sidekick.again) { app.sidekick.page=layout.open; app.sidekick.topic=''; }
  });
  $effect(() => {
    if (!tool.again) return;
    tool.again=0;
    untrack(() => { const b=find(tool.thing) ?? grid[0]; if (b) void run(b,tool.choice); });
  });

  const sourceOf = (b:Button):Source => {
    const source = b.key ? catalog.find(s=>s.key===b.key) : lookup(catalog,b.tile!.name);
    if (!source) throw new Error('The table for '+b.label+' is missing.');
    return source;
  };
  // The list beside a result: ancestries, shop types, or the headings in one of the DM's own tables.
  $effect(() => {
    const b=current;
    let live=true;
    options=[];
    if (b && tool.page==='result') void (async()=>{
      try { const list=optionsFor(await read(sourceOf(b)) as Table[]); if (live) options=list; } catch { /* Rolling reports it. */ }
    })();
    return () => { live=false; };
  });

  function go(page:typeof tool.page) { tool.page=page; tool.topic=''; error=''; }
  const seenAll = () => (app.settings.sidekickSeenV1 as Record<string,string[]> | undefined) ?? {};
  async function run(b:Button, choice='', again?:string, at=0) {
    if (busy) return;
    const session=app.sidekick;
    const previous=again ? session.result : undefined;
    if (session.thing!==b.id) session.result=undefined;
    Object.assign(session,{ thing:b.id, choice, page:'result' });
    error='';
    busy=true;
    try {
      const source=sourceOf(b);
      const seen=seenAll()[b.id] ?? [];
      const old=previous && (previous.set?.[at] ?? previous);
      const make=() => compose(source,choice,catalog,read,roll,again && old ? { hit:old,label:again } : undefined);
      let next:Rolled;
      if (previous?.set) { const line=await make(); next=together(previous.set.map((h,i)=>i===at ? line : h)); }
      else if (previous) next=await make();
      else next=b.tile?.count ? await several(b.tile.count,make,seen) : await fresh(make,seen);
      const hit={ ...next,tile:b.id };
      if (app.sidekick!==session) return;
      session.result=hit;
      session.undo=previous ? [...session.undo,previous].slice(-30) : [];
      // Swapping one line refines the same roll, so it keeps one place in the history.
      const rest=previous ? session.history.filter(r=>!matches(r,previous)) : session.history;
      session.history=[hit,...rest].slice(0,30);
      const keys=(hit.set ?? [hit]).map(seenKey);
      void app.setSetting('sidekickSeenV1',{ ...seenAll(),[b.id]:[...keys,...seen.filter(k=>!keys.includes(k))].slice(0,seenLimit) });
    } catch (e) {
      error=e instanceof Error ? e.message : String(e);
      if (!again) session.result=undefined;
    } finally { busy=false; }
  }
  function undo() {
    const back=tool.undo.at(-1);
    if (!back || !tool.result) return;
    const now=tool.result;
    tool.history=[back,...tool.history.filter(r=>!matches(r,now))];
    tool.result=back;
    tool.undo=tool.undo.slice(0,-1);
  }
  function reopen(hit:Draw, b:Button) {
    Object.assign(tool,{ page:'result', thing:b.id, choice:'', undo:[], result:{ loose:[],...hit } });
    error='';
  }
  function save(hit:Draw) {
    const next=saved.some(r=>matches(hit,r)) ? saved.filter(r=>!matches(hit,r)) : [hit,...saved];
    void app.setSetting('sidekickSaved',$state.snapshot(next));
  }
  async function copy(text:string) {
    try { await navigator.clipboard.writeText(plain(text)); app.notify('Copied.'); }
    catch { app.notify('Select the result to copy it manually.','error'); }
  }
  function insert(hit:Draw) {
    if (!insertAtCursor(plain(hit.text))) app.notify('Click in an unlocked note first, then press Insert.');
  }
  function editTable(b:Button) {
    try { toolkit.tableTarget=sourceOf(b).key; showTool('Roll Tables'); }
    catch (e) { app.notify(e instanceof Error ? e.message : String(e),'error'); }
  }
  function takeOff(b:Button) {
    void app.setSetting(layoutKey,$state.snapshot({ ...layout,tiles:layout.tiles.filter(t=>t.id!==b.id) }));
    app.notify(b.label+' is off Sidekick. Customise brings it back.');
  }
  function menu(e:MouseEvent,b:Button) {
    showMenu(e,[
      { label:'Roll '+b.label,icon:'dices',run:()=>void run(b) },
      { label:'Edit its table',icon:'pencil',run:()=>editTable(b) },
      { label:'Take off Sidekick',icon:'eye-off',run:()=>takeOff(b) },
      { label:'Customise Sidekick',icon:'sliders-horizontal',run:()=>go('customise') },
    ]);
  }
  async function createNote(hit:Draw,[type,subtype]:[string,string],label:string) {
    if (busy) return;
    busy=true;
    try {
      const id=cardTypeIds(app.types).get(type) ?? type;
      const note=noteFrom(hit);
      if (type==='session' && !subtype) {
        const count=app.pages.filter(p=>p.type_id===id && p.subtype!=='Scene').length;
        const plan=planNote({ title:'',day:fmtIso(app.today),body:note.body },sessionTitle(count,app.pageByTitle),[]);
        await app.newPage(id,plan.title,plan);
        return;
      }
      const name=note.title || label;
      let unique=name;
      for (let n=2; app.pageByTitle.has(unique.toLowerCase()); n++) unique=name+' '+n;
      await app.newPage(id,unique,{ subtype,body:note.body });
    } catch { app.notify('Could not create the note. Check your campaign folder.','error'); }
    finally { busy=false; }
  }
  function shortcut(e:KeyboardEvent) {
    if (e.defaultPrevented || e.repeat || !e.altKey || e.ctrlKey || e.metaKey || e.code!=='KeyR' || !current ||
      !['roll','result'].includes(tool.page) || app.paletteOpen || app.gallery || app.playerView || document.querySelector('dialog[open]') ||
      (e.target as Element)?.closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    void run(current,tool.choice);
  }
  /** Arrow keys move around the grid. */
  function move(e:KeyboardEvent) {
    const by:Record<string,number>={ ArrowUp:-layout.columns,ArrowDown:layout.columns,ArrowLeft:-1,ArrowRight:1 };
    if (!by[e.key] || e.altKey || e.ctrlKey || e.metaKey) return;
    const all=[...(e.currentTarget as HTMLElement).parentElement!.children] as HTMLElement[];
    e.preventDefault();
    all[all.indexOf(e.currentTarget as HTMLElement)+by[e.key]]?.focus();
  }
</script>

<svelte:window onkeydown={shortcut} />
{#snippet line(l:Line,from:Rolled,at:number)}
  {#if from.loose.includes(l.label)}
    <button class="line" title="Roll this line again" disabled={busy} onclick={()=>run(current!,tool.choice,l.label,at)}>
      <span>{#if l.heading}<small>{l.heading}</small>{/if}{plain(l.text)}</span><Icon name="rotate-ccw" size={14}/>
    </button>
  {:else}
    <div class="line"><span>{#if l.heading}<small>{l.heading}</small>{/if}{plain(l.text)}</span></div>
  {/if}
{/snippet}

<header>
  <span class="mascot"><SidekickMascot/></span>
  <nav aria-label="Sidekick">
    {#each tabs as [id,label,icon]}
      <button aria-pressed={tool.page===id || (id==='roll' && (tool.page==='result' || !!subpages[tool.page]))} onclick={()=>go(id)}><Icon name={icon} size={15}/>{label}</button>
    {/each}
  </nav>
  <button class="btn icon ghost" title="Customise Sidekick" aria-label="Customise Sidekick" aria-pressed={tool.page==='customise'} onclick={()=>go(tool.page==='customise' ? 'roll' : 'customise')}><Icon name="sliders-horizontal" size={16}/></button>
  <button class="btn icon ghost" title="Close Sidekick (Esc)" aria-label="Close Sidekick" onclick={close}><Icon name="x" size={16}/></button>
</header>
<div class="body">
  {#if tool.page==='screen'}
    <DmScreen off={layout.screenOff} columns={layout.columns}/>
  {:else if tool.page==='rules'}
    <div class="rulebook"><RulesWidget/></div>
  {:else if subpages[tool.page]}
    <div class="head"><button class="link" onclick={()=>go('roll')}><Icon name="chevron-left" size={16}/>Roll</button><h3>{subpages[tool.page]}</h3></div>
    {#if tool.page==='customise'}
      <SidekickCustomise {layout} {catalog}/>
    {:else if tool.page==='tables'}
      <Sidekick compact floating/>
    {:else}
      <div class="pair">
        <button aria-pressed={!viewingSaved} onclick={()=>viewingSaved=false}>Recent</button>
        <button aria-pressed={viewingSaved} onclick={()=>viewingSaved=true}>Saved ({saved.length})</button>
      </div>
      {#each viewingSaved ? saved : tool.history as hit}
        {@const from=madeBy(hit)}
        {@const pinned=saved.some(r=>matches(hit,r))}
        <div class="old">
          <div class="bar">
            <small>{from?.label ?? hit.source}{hit.name===hit.source || hit.name==='List' ? '' : ' · '+hit.name}</small>
            {#if from}<button title="Open this result" onclick={()=>reopen($state.snapshot(hit),from)}><Icon name="maximize" size={14}/></button>{/if}
            <button title={pinned ? 'Remove saved roll' : 'Save roll to this world'} aria-pressed={pinned} onclick={()=>save(hit)}><Icon name={pinned?'check':'pin'} size={14}/></button>
            <button title="Copy result" onclick={()=>copy(hit.text)}><Icon name="copy" size={14}/></button>
          </div>
          <p>{plain(hit.text)}</p>
        </div>
      {:else}<p class="muted">{viewingSaved ? 'Pin a result to save it here.' : 'No rolls yet.'}</p>{/each}
    {/if}
  {:else if tool.page==='result' && current}
    <div class="head">
      <button class="link" onclick={()=>go('roll')}><Icon name="chevron-left" size={16}/>{current.label}</button>
      {#if options.length}
        <select class="input" aria-label={'Type of '+current.label} disabled={busy} value={tool.choice} onchange={e=>run(current!,e.currentTarget.value)}>
          <option value="">Any</option>
          {#each options as o}<option>{o}</option>{/each}
        </select>
      {/if}
    </div>
    <div class="show" aria-live="polite">
      {#if error}<p role="alert">{error}</p>{/if}
      {#each results as from,at}
        {@const shown=card(from)}
        <div class:one={results.length>1}>
        {#if shown.name}
          {#if from.loose.includes('Name')}<button class="name" title="Roll the name again" disabled={busy} onclick={()=>run(current!,tool.choice,'Name',at)}>{plain(shown.name)}</button>
          {:else}<div class="name">{plain(shown.name)}</div>{/if}
        {/if}
        {#each shown.lines as l}{@render line(l,from,at)}{/each}
        </div>
      {/each}
    </div>
    <div class="actions">
      <button class="btn primary" title="Alt + R" disabled={busy} onclick={()=>run(current!,tool.choice)}><Icon name="dices" size={16}/>Roll</button>
      {#if tool.result}
        <button class="btn" onclick={()=>copy(tool.result!.text)}><Icon name="copy" size={15}/>Copy</button>
        <button class="btn" title="Put this in the note you are writing" onclick={()=>insert(tool.result!)}><Icon name="file-text" size={15}/>Insert</button>
        <button class="btn icon" title={kept ? 'Remove saved roll' : 'Save roll to this world'} aria-label="Save roll" aria-pressed={kept} onclick={()=>save(tool.result!)}><Icon name={kept?'check':'pin'} size={15}/></button>
      {/if}
    </div>
    <div class="after">
      {#if tool.result && current.tile?.note}<button class="link" title="Everything starts hidden from players" disabled={busy} onclick={()=>createNote(tool.result!,current!.tile!.note!,current!.label)}><Icon name="file-plus" size={15}/>Create note</button>{/if}
      {#if tool.undo.length}<button class="link" disabled={busy} onclick={undo}><Icon name="undo-2" size={15}/>Undo</button>{/if}
      <button class="link" onclick={()=>editTable(current!)}><Icon name="pencil" size={14}/>Edit table</button>
    </div>
  {:else}
    <div class="grid" style:--columns={layout.columns} role="group" aria-label="What to roll">
      {#each grid as b (b.id)}
        <button class:mine={!!b.key} disabled={busy} onkeydown={move} onclick={()=>run(b)} oncontextmenu={e=>menu(e,b)}><Icon name={b.icon} size={18}/><span>{b.label}</span></button>
      {:else}<p class="muted">No buttons yet. Choose Customise to add some.</p>{/each}
    </div>
    <footer>
      <button class="link" onclick={()=>go('tables')}><Icon name="list-ordered" size={15}/>All tables</button>
      <button class="link" onclick={()=>{ viewingSaved=false; go('history'); }}><Icon name="history" size={15}/>History</button>
      <button class="link" onclick={()=>go('customise')}><Icon name="plus" size={15}/>Add your own</button>
    </footer>
  {/if}
</div>

<style>
  header { display:flex; align-items:center; gap:4px; padding:0 8px 0 10px; min-height:50px; border-bottom:1px solid var(--line); }
  .mascot { width:60px; height:60px; margin-top:-26px; flex:none; pointer-events:none; }
  nav { display:flex; flex:1; min-width:0; align-self:stretch; }
  nav button { display:flex; align-items:center; justify-content:center; gap:5px; flex:auto; padding:0 6px; font-size:13px; white-space:nowrap; color:var(--ink-2); border-bottom:2px solid transparent; margin-bottom:-1px; }
  nav button:hover,nav [aria-pressed=true] { color:var(--accent); }
  nav [aria-pressed=true] { border-color:var(--accent); font-weight:600; }
  .body { overflow:auto; overscroll-behavior:contain; padding:14px 16px; font-size:14px; border-radius:inherit; }
  .grid { display:grid; grid-template-columns:repeat(var(--columns),minmax(0,1fr)); gap:7px; }
  .grid button { display:grid; justify-items:center; align-content:center; gap:6px; min-height:64px; padding:8px 3px; font-size:13px; line-height:1.2; color:var(--ink); background:var(--bg-input); border:1px solid var(--line); border-radius:var(--radius-sm); }
  .grid button :global(svg) { color:var(--accent); }
  .grid button:hover { color:var(--accent); border-color:var(--accent); }
  .grid span { max-width:100%; overflow-wrap:anywhere; text-align:center; }
  .grid .mine { border-color:var(--line-strong); background:var(--accent-soft); }
  .grid p { grid-column:1/-1; }
  footer,.after { display:flex; flex-wrap:wrap; justify-content:space-between; gap:4px 14px; margin-top:12px; }
  .after { justify-content:flex-start; margin-top:8px; }
  .link { display:inline-flex; align-items:center; gap:5px; min-height:32px; font-size:13px; font-weight:500; color:var(--accent); }
  .link:hover { text-decoration:underline; text-underline-offset:3px; }
  .head { display:flex; align-items:center; gap:12px; margin-bottom:8px; }
  .head h3 { margin:0; font:600 20px/1.2 var(--font-display); color:var(--h1); }
  .head .input { margin-left:auto; width:auto; max-width:60%; }
  .show { min-height:110px; }
  .name { display:block; padding:4px 0 8px; font:600 28px/1.2 var(--font-display); color:var(--h1); text-align:left; overflow-wrap:anywhere; }
  .one + .one { margin-top:10px; padding-top:10px; border-top:1px solid var(--line-strong); }
  .one .name { font-size:21px; padding-bottom:2px; }
  .line { display:flex; justify-content:space-between; gap:12px; width:100%; padding:5px 0; font-size:15px; line-height:1.45; color:var(--ink); text-align:left; }
  .line span { min-width:0; overflow-wrap:anywhere; }
  div.line,div.name,.old p { user-select:text; }
  .line small { display:block; }
  .line :global(svg) { flex:none; margin-top:4px; color:var(--ink-3); }
  button.line:hover,button.line:hover :global(svg),button.name:hover { color:var(--accent); }
  small { font:400 12px/1.4 var(--font-ui); color:var(--ink-2); }
  .actions { display:flex; gap:7px; margin-top:12px; }
  .actions .btn { height:40px; justify-content:center; }
  .actions .btn.icon { width:40px; flex:none; }
  .actions .primary { flex:1; font-weight:600; }
  .pair { display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:8px; }
  .pair button { min-height:36px; border:1px solid var(--line-strong); border-radius:var(--radius-sm); background:var(--bg-input); color:var(--ink); font-size:13px; }
  .pair button:hover,.pair button[aria-pressed=true] { color:var(--accent); border-color:var(--accent); }
  .old { padding:6px 0 10px; border-top:1px solid var(--line); }
  .old p { margin:2px 0 0; line-height:1.5; white-space:pre-line; overflow-wrap:anywhere; }
  .bar { display:flex; align-items:center; }
  .bar small { flex:1; }
  .bar button { display:grid; place-items:center; width:30px; height:30px; color:var(--accent); }
  .rulebook { height:min(520px,65vh); }
  .muted { color:var(--ink-2); }
  p[role=alert] { margin:0 0 10px; color:var(--danger); }
</style>
