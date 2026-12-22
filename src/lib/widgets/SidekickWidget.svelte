<script lang="ts">
  import { app } from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import SidekickMascot from '../components/SidekickMascot.svelte';
  import Sidekick from '../tools/Sidekick.svelte';
  import RulesWidget from './RulesWidget.svelte';
  import { library } from '../tools/library.svelte';
  import { drawer } from '../tools/reference.svelte';
  import { showTool } from '../toolkit.svelte';
  import { catalogFor,tableKey,type Edits } from '../tools/tableLibrary';
  import { roll } from '../tools/dice';
  import type { Draw } from '../tools/rollTables';
  import { read } from '../tools/readTable';
  import { compose,currentTone,groups,halves,noteFrom,optionsFor,surprise,tiles,toneTemplate,tonesFor,type Line,type Tile } from '../tools/widgetRolls';
  import { cardTypeIds } from '../seed';
  import { fmtIso } from '../calendar';
  import { planNote,sessionTitle } from '../sessionPlan';

  let { close }: { close:()=>void } = $props();
  const topics = ['Cover','Grappling','Prone','Concentration','Exhaustion','Opportunity Attack','Difficult Terrain','Surprised'];
  const tastes:Record<string,string> = {
    Classic:'Inns, ruins and old bargains', Horror:'Wrong sounds, wrong doors', Mystery:'Clues that nearly fit', Intrigue:'Masks, favours and lies',
    Survival:'Weather, hunger and distance', War:'Orders, sieges and loyalty', Whimsy:'Polite geese and odd rules', Mythic:'Oaths, omens and gods',
  };
  const subpages:Record<string,string> = { tables:'Roll tables', history:'History', rules:'Rules' };
  // The panel unmounts when it closes, so its place lives with the rest of Sidekick's session state.
  const tool = $derived(app.sidekick);
  let busy = $state(false);
  let error = $state('');
  let viewingSaved = $state(false);
  let query = $state('');
  let everything = $state(false);
  library.load();
  const named = (name:string) => tiles.find(t => t.name===name);
  const title = (t?:Tile) => t?.label ?? t?.name ?? '';
  const matches = (a:Draw,b:Draw) => a.name===b.name && a.source===b.source && a.text===b.text;
  const catalog = $derived(catalogFor(app.pages,app.settings[tableKey] as Edits));
  const saved = $derived((app.settings.sidekickSaved as Draw[] | undefined) ?? []);
  const tile = $derived(named(tool.thing) ?? tiles[0]);
  const options = $derived(optionsFor(catalog,tile.name));
  const tones = $derived(tonesFor(catalog));
  const tone = $derived(currentTone(app.settings.sidekickTone,app.settings.genre,tones));
  const toneWord = $derived(tone===surprise ? 'any' : tone==='Whimsy' ? 'whimsical' : tone.toLowerCase());
  const article = $derived(tone===surprise ? '' : /^[aeiou]/.test(toneWord) ? 'an' : 'a');
  const toned = $derived(!!tile.tone || !!catalog.find(s => s.folder==='Generators' && s.name===tile.name)?.body?.includes('Tones/'));
  const shown = $derived(tool.result && halves(tile,tool.result));
  const kept = $derived(!!tool.result && saved.some(r => matches(tool.result!,r)));
  const earlier = $derived(tool.history.filter(h => named(h.source) && !(tool.result && matches(h,tool.result))).slice(0,3));
  const found = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return groups.map(g => ({ name:g.name, tiles:g.tiles.filter(t => q ? (title(t)+' '+t.name+' '+t.say+' '+g.name).toLowerCase().includes(q) : everything || !t.more || t===tile) }))
      .filter(g => g.tiles.length);
  });
  const rules = $derived(library.rules.filter(r => topics.includes(r.name)));
  const notes = $derived((app.pinned.length ? app.pinned : app.recent).slice(0,5));

  function open(page:typeof tool.page) { tool.page=tool.page===page ? 'card' : page; query=''; error=''; }
  function save(hit:Draw) {
    const next = saved.some(r=>matches(hit,r)) ? saved.filter(r=>!matches(hit,r)) : [hit,...saved];
    void app.setSetting('sidekickSaved',$state.snapshot(next));
  }
  async function copy(hit:Draw) {
    try { await navigator.clipboard.writeText(hit.text.replace(/\*\*/g,'')); app.notify('Copied roll.'); }
    catch { app.notify('Select the result to copy it manually.', 'error'); }
  }
  function startOver() { Object.assign(tool,{ page:'card', result:undefined, undo:[], choice:'' }); error=''; }
  /** Bring an earlier card back as it was. */
  function reopen(hit:Draw) {
    Object.assign(tool,{ page:'card', thing:hit.source, choice:'', undo:[], result:{ loose:[],...hit } });
    error='';
  }
  async function pickTone(name:string) {
    void app.setSetting('sidekickTone',name);
    if (tool.result && toned) await run(tile,undefined,name);
    else tool.page='card';
  }
  function addTone() {
    if (!tool.tableDraft) tool.tableDraft={key:'',name:'Tone: ',body:toneTemplate};
    showTool('Roll Tables');
  }
  async function run(t:Tile, again?:string, mood=tone) {
    if (busy) return;
    const session = app.sidekick;
    const previous = session.result;
    if (session.thing!==t.name) { session.choice=''; session.result=undefined; }
    session.thing=t.name;
    session.page='card';
    query='';
    error='';
    busy=true;
    try {
      const hit=await compose(t,mood,session.choice,catalog,read,roll,again && previous ? {hit:previous,label:again} : undefined);
      if (app.sidekick!==session) return;
      session.result=hit;
      session.undo=again && previous ? [...session.undo,previous].slice(-30) : [];
      // Swapping one line refines the same roll, so it keeps one place in the history.
      const rest=again && previous ? session.history.filter(r=>!matches(r,previous)) : session.history;
      session.history=[hit,...rest].slice(0,30);
    } catch (e) {
      error=e instanceof Error ? e.message : String(e);
      if (!again) session.result=undefined;
    } finally { busy=false; }
  }
  function undo() {
    const back=tool.undo.at(-1);
    if (!back || !tool.result) return;
    const current=tool.result;
    tool.history=[back,...tool.history.filter(r=>!matches(r,current))];
    tool.result=back;
    tool.undo=tool.undo.slice(0,-1);
  }
  async function createNote(hit:Draw, [type,subtype]:[string,string]) {
    if (busy) return;
    busy=true;
    try {
      const id=cardTypeIds(app.types).get(type) ?? type;
      const note=noteFrom(hit);
      if (type==='session' && !subtype) {
        const count=app.pages.filter(p=>p.type_id===id && p.subtype!=='Scene').length;
        const plan=planNote({title:'',day:fmtIso(app.today),body:note.body},sessionTitle(count,app.pageByTitle),[]);
        await app.newPage(id,plan.title,plan);
        return;
      }
      const name=note.title || title(named(hit.source)) || hit.source;
      let unique=name;
      for (let n=2; app.pageByTitle.has(unique.toLowerCase()); n++) unique=name+' '+n;
      await app.newPage(id,unique,{subtype,body:note.body});
    } catch { app.notify('Could not create the note. Check your campaign folder.','error'); }
    finally { busy=false; }
  }
  function shortcut(e:KeyboardEvent) {
    if (e.defaultPrevented || e.repeat || !e.altKey || e.ctrlKey || e.metaKey || e.code!=='KeyR' ||
      tool.page!=='card' || app.paletteOpen || app.gallery || app.playerView || document.querySelector('dialog[open]') ||
      (e.target as Element)?.closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    void run(tile);
  }
  const focus = (node:HTMLInputElement) => node.focus();
</script>

<svelte:window onkeydown={shortcut} />
{#snippet line(l:Line)}
  {@const text=l.text.replace(/\*\*/g,'')}
  {#if tool.result?.loose.includes(l.label)}
    <button class="line" title="Swap this line" disabled={busy} onclick={()=>run(tile,l.label)}>
      <span>{#if l.heading}<small>{l.heading}</small>{/if}{text}</span><Icon name="rotate-ccw" size={15}/>
    </button>
  {:else}
    <div class="line"><span>{#if l.heading}<small>{l.heading}</small>{/if}{text}</span></div>
  {/if}
{/snippet}

<header>
  <span class="mascot"><SidekickMascot/></span>
  <h2>What do you need?</h2>
  {#if tool.result && !subpages[tool.page]}<button class="link" onclick={startOver}>Start over</button>{/if}
  <button class="btn icon ghost" title="Close Sidekick (Esc)" aria-label="Close Sidekick" onclick={close}><Icon name="x" size={16}/></button>
</header>
<div class="body" class:dark={app.style.theme==='dark'} class:light={app.style.theme==='light'}>
  {#if subpages[tool.page]}
    <div class="subhead"><button class="link" onclick={()=>tool.page='card'}><Icon name="chevron-left" size={16}/>Back</button><h3>{subpages[tool.page]}</h3></div>
    <div class="sub">
      {#if tool.page==='tables'}
        <Sidekick compact floating/>
      {:else if tool.page==='history'}
        <div class="pair">
          <button aria-pressed={!viewingSaved} onclick={()=>viewingSaved=false}>Recent</button>
          <button aria-pressed={viewingSaved} onclick={()=>viewingSaved=true}>Saved ({saved.length})</button>
        </div>
        {#each viewingSaved ? saved : tool.history as hit}
          {@const source=named(hit.source)}
          {@const pinned=saved.some(r=>matches(hit,r))}
          <div class="old">
            <div class="bar">
              <small>{title(source)||hit.source}{hit.name===hit.source || hit.name==='List' ? '' : ' · '+hit.name}</small>
              {#if source}<button title="Open this card" onclick={()=>reopen($state.snapshot(hit))}><Icon name="maximize" size={14}/></button>{/if}
              {#if source?.note}<button title="Create a note from this" disabled={busy} onclick={()=>createNote(hit,source.note!)}><Icon name="file-plus" size={14}/></button>{/if}
              <button title={pinned ? 'Remove saved roll' : 'Save roll to this world'} aria-pressed={pinned} onclick={()=>save(hit)}><Icon name={pinned?'check':'pin'} size={14}/></button>
              <button title="Copy result" onclick={()=>copy(hit)}><Icon name="copy" size={14}/></button>
            </div>
            <p>{hit.text.replace(/\*\*/g,'')}</p>
          </div>
        {:else}<p class="muted">{viewingSaved ? 'Pin a result to save it here.' : 'No rolls yet.'}</p>{/each}
      {:else}
        {#if rules.length}
          <div class="pair">{#each rules as rule}<button onclick={()=>drawer.showRule(rule.name,rule.category,rule.url)}>{rule.name}</button>{/each}</div>
        {/if}
        <div class="rulebook"><RulesWidget /></div>
        {#if notes.length}
          <details>
            <summary>{app.pinned.length ? 'Pinned notes' : 'Recent notes'}</summary>
            {#each notes as note}
              <button class="note" data-preview={note.id} onclick={e=>app.openPage(note.id,e)}><Icon name="file-text" size={14}/>{note.title}</button>
            {/each}
          </details>
        {/if}
      {/if}
    </div>
  {:else}
    <div class="sentence">
      <span>Give me</span>
      <button class="blank" aria-expanded={tool.page==='thing'} onclick={()=>open('thing')}>{tile.say} <i>▾</i></button>
      {#if toned}
        <span>from {article}</span>
        <button class="blank" aria-expanded={tool.page==='tone'} onclick={()=>open('tone')}>{toneWord} <i>▾</i></button><span>story.</span>
      {/if}
    </div>

    {#if tool.page==='thing'}
      <div class="picker">
        <input class="input" type="search" aria-label="Find anything" placeholder="Type to find anything: fight, tavern, clue…" bind:value={query} use:focus
          onkeydown={e=>{ if (e.key==='Enter' && query.trim() && found[0]) { e.preventDefault(); void run(found[0].tiles[0]); } }}/>
        {#each found as g (g.name)}
          <div class="words"><small>{g.name}</small>
            <div>{#each g.tiles as t (t.name)}<button class="word" aria-pressed={t===tile} onclick={()=>run(t)}>{title(t)}</button>{/each}</div>
          </div>
        {:else}<p class="muted">Nothing by that name. <button class="link" onclick={()=>open('tables')}>Look in all tables</button></p>{/each}
        {#if !query.trim()}<button class="link" onclick={()=>everything=!everything}>{everything ? 'Show fewer' : 'Show everything'}</button>{/if}
      </div>
    {:else if tool.page==='tone'}
      <div class="picker">
        {#each [...tones.map(t=>t.name),surprise] as name}
          <button class="mood" aria-pressed={name===tone} onclick={()=>pickTone(name)}>
            <b>{name}</b><span>{name===surprise ? 'A different tone each time' : tastes[name] ?? 'From your roll tables'}</span>
          </button>
        {/each}
        <button class="link" onclick={addTone}>Add your own tone</button>
      </div>
    {:else}
      {#if options.length}
        <select class="input option" aria-label="Narrow it down" disabled={busy} bind:value={tool.choice} onchange={()=>run(tile)}>
          <option value="">Any {tile.name==='NPC' ? 'ancestry' : tile.name==='Weather' ? 'season' : 'type'}</option>
          {#each options as item}<option>{item}</option>{/each}
        </select>
      {/if}
      <div aria-live="polite">
        {#if error}<p role="alert">{error}</p>{/if}
        {#if shown}
          {#if shown.name || shown.aloud.length}
            <section class="aloud">
              {#if shown.name}
                {#if tool.result?.loose.includes('Name')}<button class="name" title="Swap the name" disabled={busy} onclick={()=>run(tile,'Name')}>{shown.name}</button>
                {:else}<div class="name">{shown.name}</div>{/if}
              {/if}
              {#if shown.aloud.length}<h3>Tell the table</h3>{#each shown.aloud as l}{@render line(l)}{/each}{/if}
            </section>
          {/if}
          {#if shown.secret.length}
            <section class="secret"><h3>Only you know</h3>{#each shown.secret as l}{@render line(l)}{/each}</section>
          {/if}
        {/if}
      </div>
      <div class="actions">
        <button class="btn primary" title="Alt + R" disabled={busy} onclick={()=>run(tile)}>{tool.result ? 'Draw another' : 'Draw it'}</button>
        {#if tool.result}
          {#if tile.note}<button class="btn" title="Create a note, with everything hidden from players" disabled={busy} onclick={()=>createNote(tool.result!,tile.note!)}>Keep as note</button>
          {:else}<button class="btn" title={kept ? 'Remove from saved rolls' : 'Save to History'} aria-pressed={kept} onclick={()=>save(tool.result!)}>{kept ? 'Saved' : 'Save'}</button>{/if}
          <button class="btn" title="Undo the last swap" disabled={busy || !tool.undo.length} onclick={undo}>Undo</button>
        {/if}
      </div>
      {#if tool.result}
        <div class="next"><small>What happens next?</small>
          <div>{#each tile.next as [text,name]}<button disabled={busy} onclick={()=>run(named(name)!)}>{text}</button>{/each}</div>
        </div>
      {/if}
      {#if earlier.length}
        <div class="earlier"><small>Earlier tonight</small>
          {#each earlier as hit}
            <button onclick={()=>reopen($state.snapshot(hit))}><b>{title(named(hit.source))}</b><span>{hit.parts?.Name ?? Object.values(hit.parts ?? {})[0] ?? hit.text}</span></button>
          {/each}
        </div>
      {/if}
    {/if}
    <footer>
      <button class="link" onclick={()=>open('rules')}>Rules</button>
      <button class="link" onclick={()=>open('tables')}>All tables</button>
      <button class="link" onclick={()=>{viewingSaved=false;open('history')}}>History</button>
    </footer>
  {/if}
</div>

<style>
  header { display:flex; align-items:center; gap:10px; padding:0 8px 0 14px; min-height:48px; }
  .mascot { width:68px; height:68px; margin-top:-30px; flex:none; pointer-events:none; }
  header h2 { flex:1; margin:0; font:400 13px/1.3 var(--font-ui); color:var(--ink-2); }
  .body { --pad:18px; --page:var(--bg-input); --hidden:color-mix(in srgb,var(--accent) 28%,#120a06); --on-hidden:#f8ecd6;
    overflow:auto; overscroll-behavior:contain; font-size:14px; border-radius:inherit; }
  .body.light { --page:var(--bg-note); }
  .body.dark { --hidden:color-mix(in srgb,var(--bg-app) 65%,#000); --on-hidden:var(--ink); }
  small { font:400 13px/1.4 var(--font-ui); color:var(--ink-2); }
  .link { display:inline-flex; align-items:center; gap:3px; min-height:32px; font-size:13px; font-weight:500; color:var(--accent); }
  .link:hover { text-decoration:underline; text-underline-offset:3px; }
  .sentence { display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 8px; padding:4px var(--pad) 16px; font:500 25px/1.25 var(--font-display); color:var(--ink); }
  .sentence .blank { font:inherit; font-weight:600; color:var(--accent); border-bottom:2px solid currentColor; padding:0 2px 3px; text-align:left; }
  .blank i { font-style:normal; font-size:.7em; }
  .blank:hover { background:var(--accent-soft); }
  .picker { display:grid; gap:12px; justify-items:start; padding:14px var(--pad); border-top:1px solid var(--line); }
  .picker .input { width:100%; height:38px; }
  .words { display:grid; grid-template-columns:80px minmax(0,1fr); gap:8px; align-items:baseline; }
  .words div { display:flex; flex-wrap:wrap; column-gap:16px; }
  .word { min-height:36px; font:400 19px/1.2 var(--font-display); color:var(--ink); }
  .word:hover,.word[aria-pressed=true],.mood[aria-pressed=true] b { color:var(--accent); text-decoration:underline; text-underline-offset:5px; }
  .picker:has(.mood) { gap:0; padding-top:4px; }
  .mood { display:grid; grid-template-columns:112px 1fr; gap:10px; align-items:center; width:100%; min-height:42px; text-align:left; border-bottom:1px solid var(--line); }
  .mood b { font:400 19px/1.2 var(--font-display); color:var(--ink); overflow-wrap:anywhere; }
  .mood span { font-size:13px; color:var(--ink-2); }
  .mood:hover b { color:var(--accent); }
  .picker .mood + .link { margin-top:8px; }
  .option { display:block; width:calc(100% - var(--pad)*2); margin:0 var(--pad) 14px; }
  section { padding:12px var(--pad) 10px; }
  section h3 { margin:0; font:500 13px/1.5 var(--font-ui); }
  .aloud { background:var(--page); border-top:1px solid var(--line); }
  .aloud h3 { color:var(--accent); }
  .secret { background:var(--hidden); color:var(--on-hidden); }
  .secret h3 { color:color-mix(in srgb,var(--accent) 38%,#fff0d0); }
  .name { display:block; padding:2px 0 6px; font:600 27px/1.2 var(--font-display); color:var(--h1); text-align:left; overflow-wrap:anywhere; }
  .line { display:flex; justify-content:space-between; gap:12px; width:100%; padding:6px 0; font:400 19px/1.35 var(--font-display); color:inherit; text-align:left; }
  .secret .line { font-size:17px; }
  .line span { min-width:0; overflow-wrap:anywhere; }
  .line small { display:block; font-weight:600; color:inherit; opacity:.8; }
  .line :global(svg) { flex:none; margin-top:5px; opacity:.6; }
  button.line:hover :global(svg),button.line:focus-visible :global(svg) { opacity:1; }
  button.line:hover span,button.name:hover { text-decoration:underline dotted; text-underline-offset:4px; text-decoration-thickness:1px; }
  .actions { display:flex; gap:8px; padding:14px var(--pad); }
  .actions .btn { height:42px; font-size:14px; justify-content:center; }
  .actions .primary { flex:1; font-weight:600; }
  .next { padding:0 var(--pad) 16px; }
  .next div { display:flex; flex-wrap:wrap; gap:8px; margin-top:7px; }
  .next button { min-height:38px; padding:0 14px; font-size:13px; font-weight:500; color:var(--ink); background:var(--page); border:1px solid var(--line-strong); border-radius:20px; }
  .next button:hover { color:var(--accent); border-color:var(--accent); }
  .earlier { padding:11px var(--pad) 8px; border-top:1px solid var(--line); }
  .earlier button { display:grid; grid-template-columns:76px minmax(0,1fr); gap:8px; width:100%; min-height:34px; align-items:center; text-align:left; color:var(--ink); }
  .earlier b { font-weight:400; color:var(--accent); }
  .earlier span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .earlier button:hover span { text-decoration:underline; text-underline-offset:3px; }
  footer { display:flex; gap:20px; padding:5px var(--pad) 7px; border-top:1px solid var(--line); }
  .subhead { display:flex; align-items:center; gap:12px; padding:0 var(--pad) 8px; }
  .subhead h3 { margin:0; font:600 20px/1.2 var(--font-display); color:var(--h1); }
  .sub { padding:0 var(--pad) 14px; }
  .pair { display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:8px; }
  .pair button { min-height:36px; border:1px solid var(--line-strong); border-radius:var(--radius-sm); background:var(--bg-input); color:var(--ink); font-size:13px; }
  .pair button:hover,.pair button[aria-pressed=true] { color:var(--accent); border-color:var(--accent); }
  .old { padding:6px 0 10px; border-top:1px solid var(--line); }
  .old p { margin:2px 0 0; line-height:1.5; white-space:pre-line; overflow-wrap:anywhere; user-select:text; }
  .bar { display:flex; align-items:center; }
  .bar small { flex:1; }
  .bar button { display:grid; place-items:center; width:30px; height:30px; color:var(--accent); }
  .rulebook { height:340px; }
  summary { cursor:pointer; padding:8px 0; font-size:13px; color:var(--ink-2); }
  .note { display:flex; align-items:center; gap:6px; width:100%; padding:7px; text-align:left; }
  p[role=alert] { margin:0; padding:0 var(--pad) 12px; color:var(--danger); }
</style>
