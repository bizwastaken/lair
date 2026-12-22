<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { app } from '../store.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import Icon from '../components/Icon.svelte';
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
  import { builtIn, card, compose, fresh, lookup, noteFrom, optionsFor, originOf, seenKey, seenLimit, several, together, type Line, type Rolled } from '../tools/widgetRolls';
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
  let rollButton = $state<HTMLButtonElement>();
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
  const spot = (at:number,slot:number) => at+':'+slot;
  const isHeld = (at:number,slot:number) => tool.held.includes(spot(at,slot));
  function hold(at:number,slot:number) {
    const id=spot(at,slot);
    tool.held=tool.held.includes(id) ? tool.held.filter(h=>h!==id) : [...tool.held,id];
  }
  const shows = (hit:Rolled) => (hit.set ?? [hit]).map(h=>h.slots ?? []);
  /** Roll a button. `line` rolls one line of the result again. Held lines stay as they are. */
  async function run(b:Button, choice='', line?:{ at:number; slot:number }) {
    if (busy) return;
    const session=app.sidekick;
    const opening=session.page!=='result';
    const same=session.thing===b.id && session.choice===choice && !!session.result?.loose;
    if (!same) session.held=[];
    const previous=same && (line || session.held.length) ? $state.snapshot(session.result) as Rolled : undefined;
    if (session.thing!==b.id) session.result=undefined;
    Object.assign(session,{ thing:b.id, choice, page:'result' });
    error='';
    busy=true;
    try {
      const source=sourceOf(b);
      const seen=seenAll()[b.id] ?? [];
      const make=(again?:{ hit:Rolled; slots:number[] }) => compose(source,choice,catalog,read,roll,again);
      /** Roll some pieces of one result, trying a few times for something that is not already there. */
      const change=async(hit:Rolled,slots:number[]) => {
        let next=hit;
        for (let i=0;i<8 && slots.length && slots.some(n=>next.slots![n]===hit.slots![n]);i++) next=await make({ hit,slots });
        return next;
      };
      const count=b.tile?.count;
      let next:Rolled;
      if (previous) {
        const old=previous.set ?? [previous];
        const set:Rolled[]=[];
        for (const [at,hit] of old.entries()) {
          if (line) set.push(at===line.at ? await change(hit,[line.slot]) : hit);
          else if (hit.loose.some(n=>isHeld(at,n))) set.push(await change(hit,hit.loose.filter(n=>!isHeld(at,n))));
          else set.push(await fresh(make,[...old.map(seenKey),...seen]));
        }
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
    // Enter or Space rolls again straight after picking a button.
    if (opening) { await tick(); rollButton?.focus({ preventScroll:true }); }
  }
  /** Walk through the rolls made since the panel first opened. */
  function step(by:number) {
    const hit=tool.trail[tool.at+by];
    if (!hit) return;
    const from=madeBy(hit);
    if (from && from.id!==tool.thing) Object.assign(tool,{ thing:from.id,choice:'' });
    const now=tool.result;
    if (!now || shows(now).some((r,i)=>r.length!==shows(hit)[i]?.length)) tool.held=[];
    Object.assign(tool,{ result:hit,at:tool.at+by });
    error='';
  }
  function reopen(hit:Draw, b:Button) {
    const result={ loose:[],...hit } as Rolled;
    Object.assign(tool,{ page:'result', thing:b.id, choice:'', held:[], result, trail:[...tool.trail.slice(0,tool.at+1),result].slice(-60) });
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
  function lineMenu(e:MouseEvent,l:Line,from:Rolled,at:number) {
    const b=current;
    if (!b || getSelection()?.toString()) return;
    const loose=l.slot>=0;
    showMenu(e,[
      ...(loose ? [
        { label:'Roll this line again',icon:'rotate-ccw',run:()=>void run(b,tool.choice,{ at,slot:l.slot }) },
        { label:isHeld(at,l.slot) ? 'Let this line change' : 'Keep this line',icon:isHeld(at,l.slot) ? 'lock-open' : 'lock',run:()=>hold(at,l.slot) },
      ] : []),
      { label:'Copy this line',icon:'copy',run:()=>void copy(l.text) },
      ...(loose ? [{ label:'Edit the table behind it',icon:'pencil',run:async()=>{
        try { toolkit.tableTarget=(await originOf(sourceOf(b),from,l.slot,catalog,read)).key; showTool('Roll Tables'); }
        catch (e) { app.notify(e instanceof Error ? e.message : String(e),'error'); }
      } }] : []),
    ]);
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
{#snippet line(l:Line,from:Rolled,at:number,i:number,name=false)}
  {@const loose=l.slot>=0}
  {@const kept=loose && isHeld(at,l.slot)}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="line" class:name class:kept oncontextmenu={e=>lineMenu(e,l,from,at)}>
    {#if loose}
      <button class="text" title="Roll this line again" onclick={()=>run(current!,tool.choice,{ at,slot:l.slot })}>
        {#if l.label && !name}<small>{l.label}</small>{/if}
        {#key l.text}<span class="new" style:animation-delay={i*18+'ms'}>{plain(l.text)}</span>{/key}
      </button>
      <button class="hold" aria-pressed={kept} title={kept ? 'Kept. Click to let it change' : 'Keep this line when you roll'} aria-label={'Keep '+(l.label || 'this line')} onclick={()=>hold(at,l.slot)}><Icon name={kept ? 'lock' : 'lock-open'} size={14}/></button>
    {:else}
      <div class="text">{#if l.label && !name}<small>{l.label}</small>{/if}{#key l.text}<span class="new">{plain(l.text)}</span>{/key}</div>
    {/if}
  </div>
{/snippet}

<header>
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
    <div class="strip" role="group" aria-label="What to roll">
      {#each grid as b (b.id)}
        <button title={b.label} aria-label={'Roll '+b.label} aria-pressed={b.id===current.id} onclick={()=>run(b,b.id===current!.id ? tool.choice : '')} oncontextmenu={e=>menu(e,b)}><Icon name={b.icon} size={17}/></button>
      {/each}
    </div>
    <div class="actions">
      <button class="btn primary" title="Alt + R" bind:this={rollButton} onclick={()=>run(current!,tool.choice)}><Icon name="dices" size={16}/><span>{tool.held.length ? 'Roll the rest' : 'Roll '+current.label}</span></button>
      {#if options.length}
        <select class="input" aria-label={'Type of '+current.label} value={tool.choice} onchange={e=>run(current!,e.currentTarget.value)}>
          <option value="">Any type</option>
          {#each options as o}<option>{o}</option>{/each}
        </select>
      {/if}
      <button class="btn icon" title="Previous roll" aria-label="Previous roll" disabled={tool.at<1} onclick={()=>step(-1)}><Icon name="chevron-left" size={16}/></button>
      <button class="btn icon" title="Next roll" aria-label="Next roll" disabled={tool.at>=tool.trail.length-1} onclick={()=>step(1)}><Icon name="chevron-right" size={16}/></button>
    </div>
    <div class="show" aria-live="polite">
      {#if error}<p role="alert">{error}</p>{/if}
      {#each results as from,at}
        {@const shown=card(from)}
        <div class:one={results.length>1}>
          {#if shown.name}{@render line({ label:'Name',text:shown.name,slot:shown.slot },from,at,0,true)}{/if}
          {#each shown.lines as l,i}{@render line(l,from,at,i+1)}{/each}
        </div>
      {/each}
    </div>
    <div class="after">
      {#if tool.result}
        <button class="link" onclick={()=>copy(tool.result!.text)}><Icon name="copy" size={14}/>Copy</button>
        <button class="link" title="Put this in the note you are writing" onclick={()=>insert(tool.result!)}><Icon name="file-text" size={14}/>Insert</button>
        {#if current.tile?.note}<button class="link" title="Everything starts hidden from players" disabled={busy} onclick={()=>createNote(tool.result!,current!.tile!.note!,current!.label)}><Icon name="file-plus" size={14}/>Create note</button>{/if}
        <button class="link" title={kept ? 'Remove saved roll' : 'Save roll to this world'} aria-pressed={kept} onclick={()=>save(tool.result!)}><Icon name={kept?'check':'pin'} size={14}/>{kept ? 'Saved' : 'Save'}</button>
      {/if}
      <button class="link edit" title="Edit table" aria-label="Edit table" onclick={()=>editTable(current!)}><Icon name="pencil" size={14}/></button>
    </div>
  {:else}
    <div class="grid" style:--columns={layout.columns} role="group" aria-label="What to roll">
      {#each grid as b (b.id)}
        <button class:mine={!!b.key} onkeydown={move} onclick={()=>run(b)} oncontextmenu={e=>menu(e,b)}><Icon name={b.icon} size={18}/><span>{b.label}</span></button>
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
  header { display:flex; align-items:center; gap:4px; padding:0 8px; min-height:46px; border-bottom:1px solid var(--line); }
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
  .edit { margin-left:auto; min-width:28px; justify-content:center; }
  .link:hover { text-decoration:underline; text-underline-offset:3px; }
  .head { display:flex; align-items:center; gap:12px; margin-bottom:8px; }
  .head h3 { margin:0; font:600 20px/1.2 var(--font-display); color:var(--h1); }
  .strip { display:flex; flex-wrap:wrap; gap:2px; max-height:102px; overflow:auto; margin:-4px -4px 10px; }
  .strip button { display:grid; place-items:center; flex:0 0 calc(10% - 2px); min-width:32px; height:32px; color:var(--ink-2); border-radius:var(--radius-sm); }
  .strip button:hover { color:var(--accent); background:var(--accent-soft); }
  .strip [aria-pressed=true] { color:var(--bg-raised); background:var(--accent); }
  .strip [aria-pressed=true]:hover { color:var(--bg-raised); background:var(--accent); }
  .actions { display:flex; gap:6px; margin-bottom:10px; }
  .actions .btn { height:38px; justify-content:center; }
  .actions .btn.icon { width:34px; flex:none; padding:0; }
  .actions .primary { flex:1; min-width:0; font-weight:600; }
  .actions .primary span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .actions .primary:active { transform:translateY(1px); }
  .actions .input { flex:0 1 31%; min-width:0; height:38px; }
  .show { min-height:120px; margin:0 -8px; }
  .one + .one { margin-top:8px; padding-top:8px; border-top:1px solid var(--line-strong); }
  .line { display:flex; align-items:flex-start; border-radius:var(--radius-sm); }
  .line .text { display:flex; gap:10px; flex:1; min-width:0; padding:5px 8px; font-size:14.5px; line-height:1.4; color:var(--ink); text-align:left; }
  .line small { flex:0 0 88px; padding-top:2px; }
  .line .text span { flex:1; min-width:0; overflow-wrap:anywhere; }
  .line:has(button.text):hover { background:var(--accent-soft); }
  button.text:hover { color:var(--accent); }
  .name .text { padding:2px 8px 6px; font:600 26px/1.2 var(--font-display); color:var(--h1); }
  .one .name .text { font-size:20px; padding-bottom:2px; }
  .hold { display:grid; place-items:center; flex:none; width:32px; min-height:30px; color:var(--ink-3); opacity:0; }
  .line:hover .hold,.line:focus-within .hold,.kept .hold { opacity:1; }
  @media (hover:none) { .hold { opacity:.7; } }
  .hold:hover,.kept .hold { color:var(--accent); }
  .kept { background:var(--accent-soft); }
  div.text,.old p { user-select:text; }
  @media (prefers-reduced-motion:no-preference) {
    .new { animation:land .16s ease-out backwards; }
    @keyframes land { from { opacity:0; transform:translateY(-6px); } }
  }
  small { font:400 12px/1.4 var(--font-ui); color:var(--ink-2); }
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
