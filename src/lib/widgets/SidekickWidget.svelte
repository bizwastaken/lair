<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../store.svelte';
  import { showMenu } from '../contextmenu.svelte';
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
  import { behind, builtIn, card, compose, fresh, lookup, noteFrom, optionsFor, seenKey, seenLimit, several, together, type Line, type Rolled } from '../tools/widgetRolls';
  import { builtInId, button, buttons, layoutKey, readLayout, tableId, type Button } from '../tools/sidekickLayout';
  import { cardTypeIds } from '../seed';
  import { fmtIso } from '../calendar';
  import { planNote, sessionTitle } from '../sessionPlan';

  let { close }: { close:()=>void } = $props();
  const tabs = [['roll','Roll'],['screen','DM Screen'],['rules','Rules']] as const;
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
    if (b && tool.page==='roll') void (async()=>{
      try { const list=optionsFor(await read(sourceOf(b)) as Table[]); if (live) options=list; } catch { /* Rolling reports it. */ }
    })();
    return () => { live=false; };
  });

  function go(page:typeof tool.page) { tool.page=page; tool.topic=''; error=''; }
  const seenAll = () => (app.settings.sidekickSeenV1 as Record<string,string[]> | undefined) ?? {};
  /** Roll a button. `line` rolls one line of the result again and leaves the rest. */
  async function run(b:Button, choice='', line?:{ at:number; slot:number }) {
    if (busy) return;
    const session=app.sidekick;
    const previous=line && session.result?.loose ? $state.snapshot(session.result) as Rolled : undefined;
    if (session.thing!==b.id) session.result=undefined;
    Object.assign(session,{ thing:b.id, choice, page:'roll' });
    error='';
    busy=true;
    try {
      const source=sourceOf(b);
      const seen=seenAll()[b.id] ?? [];
      const make=(again?:{ hit:Rolled; slots:number[] }) => compose(source,choice,catalog,read,roll,again);
      /** Roll one piece, trying a few times for something that is not already there. */
      const change=async(hit:Rolled,slot:number) => {
        let next=hit;
        for (let i=0;i<8 && next.slots![slot]===hit.slots![slot];i++) next=await make({ hit,slots:[slot] });
        return next;
      };
      const count=b.tile?.count;
      let next:Rolled;
      if (previous && line) {
        const set:Rolled[]=[];
        for (const [at,hit] of (previous.set ?? [previous]).entries()) set.push(at===line.at ? await change(hit,line.slot) : hit);
        next=previous.set ? together(set) : set[0];
      }
      else next=count ? await several(count,make,seen) : await fresh(make,seen);
      const hit={ ...next,tile:b.id };
      if (app.sidekick!==session) return;
      const now=session.result;
      session.result=hit;
      session.trail=[...session.trail.slice(0,session.at+1),hit].slice(-60);
      session.at=session.trail.length-1;
      // Swapping one line refines the same roll, so it keeps one place in the history.
      const rest=line && now ? session.history.filter(r=>!matches(r,now)) : session.history;
      session.history=[hit,...rest].slice(0,30);
      const keys=(hit.set ?? [hit]).map(seenKey);
      void app.setSetting('sidekickSeenV1',{ ...seenAll(),[b.id]:[...keys,...seen.filter(k=>!keys.includes(k))].slice(0,seenLimit) });
    } catch (e) {
      error=e instanceof Error ? e.message : String(e);
      if (!line) session.result=undefined;
    } finally { busy=false; }
  }
  /** Bring back the roll before this one. */
  function back() {
    const hit=tool.trail[tool.at-1];
    if (!hit) return;
    const from=madeBy(hit);
    if (from && from.id!==tool.thing) Object.assign(tool,{ thing:from.id,choice:'' });
    Object.assign(tool,{ result:hit,at:tool.at-1 });
    error='';
  }
  function reopen(hit:Draw, b:Button) {
    const result={ loose:[],...hit } as Rolled;
    Object.assign(tool,{ page:'roll', thing:b.id, choice:'', result, trail:[...tool.trail.slice(0,tool.at+1),result].slice(-60) });
    tool.at=tool.trail.length-1;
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
  async function lineMenu(e:MouseEvent,l:Line,from:Rolled,at:number) {
    const b=current;
    if (!b || getSelection()?.toString()) return;
    e.preventDefault();
    let lists:Source[]=[];
    if (l.slot>=0) try { lists=await behind(sourceOf(b),from,l.slot,catalog,read); } catch { /* The table is gone, so only copying is left. */ }
    showMenu(e,[
      ...(l.slot>=0 ? [{ label:'Change only this',icon:'rotate-ccw',run:()=>void run(b,tool.choice,{ at,slot:l.slot }) }] : []),
      { label:'Copy this',icon:'copy',run:()=>void copy(l.text) },
      ...lists.map(s=>({ label:'Edit '+s.name,icon:'pencil',run:()=>{ toolkit.tableTarget=s.key; showTool('Roll Tables'); } })),
    ]);
  }
  function takeOff(b:Button) {
    void app.setSetting(layoutKey,$state.snapshot({ ...layout,tiles:layout.tiles.filter(t=>t.id!==b.id) }));
    app.notify(b.label+' is off Sidekick. Customise brings it back.');
  }
  function menu(e:MouseEvent,b:Button) {
    showMenu(e,[
      { head:b.label,icon:'feather' },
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
      tool.page!=='roll' || app.paletteOpen || app.gallery || app.playerView || document.querySelector('dialog[open]') ||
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
{#snippet line(l:Line,from:Rolled,at:number,kind:string)}
  {@const text=(l.label && kind!=='name' ? l.label+': ' : '')+plain(l.text)}
  {#if l.slot>=0}
    <button class={kind} title="Click to change only this" onclick={()=>run(current!,tool.choice,{ at,slot:l.slot })} oncontextmenu={e=>lineMenu(e,l,from,at)}>{#key text}<span class="new">{text}</span>{/key}</button>
  {:else}<p class={kind}>{text}</p>{/if}
{/snippet}

<header>
  <nav aria-label="Sidekick">
    {#each tabs as [id,label]}
      <button aria-pressed={tool.page===id || (id==='roll' && !!subpages[tool.page])} onclick={()=>go(id)}>{label}</button>
    {/each}
  </nav>
  <button class="close" title="Close Sidekick (Esc)" aria-label="Close Sidekick" onclick={close}>Close</button>
</header>
<div class="body">
  {#if tool.page==='screen'}
    <DmScreen off={layout.screenOff} columns={layout.columns}/>
  {:else if tool.page==='rules'}
    <div class="rulebook"><RulesWidget/></div>
  {:else if subpages[tool.page]}
    <div class="head"><button class="link" onclick={()=>go('roll')}>Back</button><h3>{subpages[tool.page]}</h3></div>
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
          <p>{plain(hit.text.replace(/^Name: /gm,''))}</p>
          <div class="links">
            <small>{from?.label ?? hit.source}</small>
            {#if from}<button class="link" onclick={()=>reopen($state.snapshot(hit),from)}>Open</button>{/if}
            <button class="link" onclick={()=>copy(hit.text)}>Copy</button>
            <button class="link" aria-pressed={pinned} onclick={()=>save(hit)}>{pinned ? 'Unsave' : 'Save'}</button>
          </div>
        </div>
      {:else}<p class="muted">{viewingSaved ? 'Choose Save on a result to keep it here.' : 'No rolls yet.'}</p>{/each}
    {/if}
  {:else}
    <div class="grid" style:--columns={layout.columns} role="group" aria-label="What to roll">
      {#each grid as b (b.id)}
        <button aria-pressed={b.id===tool.thing && !!tool.result} onkeydown={move} onclick={()=>run(b,b.id===tool.thing ? tool.choice : '')} oncontextmenu={e=>menu(e,b)}>{b.label}</button>
      {:else}<p class="muted">No buttons yet. Choose Customise to add some.</p>{/each}
    </div>
    {#if current && (tool.result || error)}
      <div class="show" aria-live="polite">
        {#if error}<p role="alert">{error}</p>{/if}
        {#each results as from,at}
          {@const shown=card(from)}
          <div class="one" class:many={results.length>1}>
            {#if shown.name}{@render line({ label:'Name',text:shown.name,slot:shown.slot },from,at,'name')}{/if}
            {#each shown.lines as l,i}{@render line(l,from,at,shown.name || i ? 'text' : 'lead')}{/each}
          </div>
        {/each}
      </div>
      <div class="again">
        <button class="btn primary" title="Alt + R" onclick={()=>run(current!,tool.choice)}>Roll again</button>
        {#if options.length}
          <select class="input" aria-label={'Type of '+current.label} value={tool.choice} onchange={e=>run(current!,e.currentTarget.value)}>
            <option value="">Any type</option>
            {#each options as o}<option>{o}</option>{/each}
          </select>
        {/if}
      </div>
      <div class="links">
        <button class="link" disabled={tool.at<1} onclick={back}>Back</button>
        {#if tool.result}
          <button class="link" onclick={()=>copy(tool.result!.text)}>Copy</button>
          <button class="link" title="Put this in the note you are writing" onclick={()=>insert(tool.result!)}>Insert</button>
          {#if current.tile?.note}<button class="link" title="Everything starts hidden from players" disabled={busy} onclick={()=>createNote(tool.result!,current!.tile!.note!,current!.label)}>Create note</button>{/if}
          <button class="link" title={kept ? 'Remove saved roll' : 'Save roll to this world'} aria-pressed={kept} onclick={()=>save(tool.result!)}>{kept ? 'Saved' : 'Save'}</button>
        {/if}
      </div>
    {/if}
    <footer>
      <button onclick={()=>{ viewingSaved=false; go('history'); }}>History</button>
      <button onclick={()=>go('tables')}>All tables</button>
      <button onclick={()=>go('customise')}>Customise</button>
    </footer>
  {/if}
</div>

<style>
  header { display:flex; align-items:center; gap:4px; padding:0 12px; min-height:44px; border-bottom:1px solid var(--line); }
  nav { display:flex; flex:1; min-width:0; gap:6px; align-self:stretch; }
  nav button { padding:0 8px; font-size:14px; white-space:nowrap; color:var(--ink-2); border-bottom:2px solid transparent; margin-bottom:-1px; }
  nav button:hover,nav [aria-pressed=true],.close:hover { color:var(--accent); }
  nav [aria-pressed=true] { border-color:var(--accent); font-weight:600; }
  .close { min-height:32px; padding:0 4px; font-size:13px; color:var(--ink-2); }
  .body { overflow:auto; overscroll-behavior:contain; padding:14px 16px; font-size:14px; border-radius:inherit; }
  .grid { display:grid; grid-template-columns:repeat(var(--columns),minmax(0,1fr)); gap:6px; }
  .grid button { min-height:36px; padding:6px 4px; font-size:13.5px; line-height:1.2; overflow-wrap:anywhere; color:var(--ink); background:var(--bg-input); border:1px solid var(--line); border-radius:var(--radius-sm); }
  .grid button:hover { color:var(--accent); border-color:var(--accent); }
  .grid [aria-pressed=true] { color:var(--accent); background:var(--accent-soft); border-color:var(--accent); font-weight:600; }
  .grid p { grid-column:1/-1; }
  .show { min-height:92px; margin:16px 0 12px; }
  .one button,.one p { display:block; width:100%; margin:0; text-align:left; overflow-wrap:anywhere; user-select:text; }
  .one button:hover { color:var(--accent); }
  .one .name { font:600 27px/1.2 var(--font-display); color:var(--h1); }
  .one .lead { font:600 20px/1.3 var(--font-display); color:var(--h1); }
  .one .text { margin-top:5px; font-size:15.5px; line-height:1.45; color:var(--ink); }
  .many + .many { margin-top:12px; padding-top:12px; border-top:1px solid var(--line); }
  .many .name { font-size:19px; }
  .many .text { margin-top:2px; font-size:14.5px; }
  .new { display:block; }
  @media (prefers-reduced-motion:no-preference) {
    .new { animation:land .14s ease-out; }
    @keyframes land { from { opacity:0; transform:translateY(-4px); } }
  }
  .again { display:flex; gap:8px; }
  .again > * { flex:1; min-width:0; height:38px; justify-content:center; }
  .links { display:flex; flex-wrap:wrap; align-items:center; gap:0 16px; margin-top:6px; }
  .link { min-height:32px; font-size:13px; font-weight:500; color:var(--accent); }
  .link:hover { text-decoration:underline; text-underline-offset:3px; }
  .link:disabled { opacity:.45; text-decoration:none; }
  footer { display:flex; gap:16px; margin-top:12px; padding-top:6px; border-top:1px solid var(--line); }
  footer button { min-height:30px; font-size:13px; color:var(--ink-2); }
  footer button:hover { color:var(--accent); }
  .head { display:flex; align-items:center; gap:12px; margin-bottom:8px; }
  .head h3 { margin:0; font:600 20px/1.2 var(--font-display); color:var(--h1); }
  small { flex:1; font:400 12px/1.4 var(--font-ui); color:var(--ink-2); }
  .pair { display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:8px; }
  .pair button { min-height:36px; border:1px solid var(--line-strong); border-radius:var(--radius-sm); background:var(--bg-input); color:var(--ink); font-size:13px; }
  .pair button:hover,.pair button[aria-pressed=true] { color:var(--accent); border-color:var(--accent); }
  .old { padding:10px 0 4px; border-top:1px solid var(--line); }
  .old p { margin:0; line-height:1.5; white-space:pre-line; overflow-wrap:anywhere; user-select:text; }
  .old .links { margin-top:0; }
  .rulebook { height:min(520px,65vh); }
  .muted { color:var(--ink-2); }
  p[role=alert] { margin:0 0 10px; color:var(--danger); }
</style>
