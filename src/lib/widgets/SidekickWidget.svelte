<script lang="ts">
  import { app } from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import Sidekick from '../tools/Sidekick.svelte';
  import RulesWidget from './RulesWidget.svelte';
  import { library } from '../tools/library.svelte';
  import { drawer } from '../tools/reference.svelte';
  import { showTool } from '../toolkit.svelte';
  import { catalogFor,tableKey,type Edits } from '../tools/tableLibrary';
  import { roll } from '../tools/dice';
  import type { Draw } from '../tools/rollTables';
  import { read } from '../tools/readTable';
  import { compose,currentTone,extras,moments,noteFrom,optionsFor,surprise,tiles,toneTemplate,tonesFor,type Tile } from '../tools/widgetRolls';
  import { cardTypeIds } from '../seed';
  import { fmtIso } from '../calendar';
  import { planNote,sessionTitle } from '../sessionPlan';

  let { floating = false }: { floating?:boolean } = $props();
  const topics = ['Cover','Grappling','Prone','Concentration','Exhaustion','Opportunity Attack','Difficult Terrain','Surprised'];
  // The panel unmounts when it closes, so its place lives with the rest of Sidekick's session state.
  const tool = $derived(app.sidekick);
  let busy = $state(false);
  let error = $state('');
  let viewingSaved = $state(false);
  library.load();
  const catalog = $derived(catalogFor(app.pages,app.settings[tableKey] as Edits));
  const saved = $derived((app.settings.sidekickSaved as Draw[] | undefined) ?? []);
  const moment = $derived(moments.find(m => m.name===tool.tab));
  const tile = $derived(tiles.find(t => t.name===tool.last));
  const options = $derived(tile ? optionsFor(catalog,tile.name) : []);
  const tones = $derived(tonesFor(catalog));
  const tone = $derived(currentTone(app.settings.sidekickTone,app.settings.genre,tones));
  const toned = $derived(!!tile?.tone || !!catalog.find(s => s.folder==='Generators' && s.name===tile?.name)?.body?.includes('Tones/'));
  const rules = $derived(library.rules.filter(r => topics.includes(r.name)));
  const notes = $derived((app.pinned.length ? app.pinned : app.recent).slice(0,5));
  const title = (t?:Tile) => t?.label ?? t?.name ?? '';
  const matches = (a:Draw,b:Draw) => a.name===b.name && a.source===b.source && a.text===b.text;
  function save(hit:Draw) {
    const next = saved.some(r=>matches(hit,r)) ? saved.filter(r=>!matches(hit,r)) : [hit,...saved];
    void app.setSetting('sidekickSaved',$state.snapshot(next));
  }
  async function copy(hit:Draw) {
    try { await navigator.clipboard.writeText(hit.text.replace(/\*\*/g,'')); app.notify('Copied roll.'); }
    catch { app.notify('Select the result to copy it manually.', 'error'); }
  }
  function menu() { tool.page='grid'; error=''; }
  function switchTab(name:string) { tool.tab=name; menu(); }
  function pickTone(e:Event & {currentTarget:HTMLSelectElement}) {
    const value=e.currentTarget.value;
    if (value!=='+') { void app.setSetting('sidekickTone',value); return; }
    e.currentTarget.value=tone;
    if (!tool.tableDraft) tool.tableDraft={key:'',name:'Tone: ',body:toneTemplate};
    showTool('Roll Tables');
  }
  async function run(t:Tile, again?:string) {
    if (busy) return;
    const session = app.sidekick;
    const previous = session.result;
    if (session.last!==t.name) session.choice='';
    session.last=t.name;
    session.page='result';
    error='';
    busy=true;
    try {
      const hit=await compose(t,tone,session.choice,catalog,read,roll,again && previous ? {hit:previous,label:again} : undefined);
      if (app.sidekick!==session) return;
      session.result=hit;
      // Swapping one line refines the same roll, so it keeps one place in the history.
      const rest=again && previous ? session.history.filter(r=>!matches(r,previous)) : session.history;
      session.history=[hit,...rest].slice(0,30);
    } catch (e) {
      error=e instanceof Error ? e.message : String(e);
      if (!again) session.result=undefined;
    } finally { busy=false; }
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
      const name=note.title || hit.source;
      let unique=name;
      for (let n=2; app.pageByTitle.has(unique.toLowerCase()); n++) unique=name+' '+n;
      await app.newPage(id,unique,{subtype,body:note.body});
    } catch { app.notify('Could not create the note. Check your campaign folder.','error'); }
    finally { busy=false; }
  }
  function shortcut(e:KeyboardEvent) {
    if ((!floating && (app.view.name!=='home'||app.view.board)) || e.defaultPrevented || e.repeat || !e.altKey || e.ctrlKey || e.metaKey || e.code!=='KeyR' ||
      !tile || !moment || tool.page!=='result' || app.paletteOpen || app.gallery || app.playerView || document.querySelector('dialog[open]') ||
      (e.target as Element)?.closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    void run(tile);
  }
  function move(e:KeyboardEvent) {
    const grid=(e.currentTarget as HTMLElement).parentElement!;
    const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const delta:Record<string,number>={ArrowUp:-columns,ArrowDown:columns,ArrowLeft:-1,ArrowRight:1};
    if (!delta[e.key]) return;
    const buttons=Array.from(grid.querySelectorAll('button'));
    const at=buttons.indexOf(e.currentTarget as HTMLButtonElement);
    e.preventDefault();
    buttons[at+delta[e.key]]?.focus();
  }
</script>

<svelte:window onkeydown={shortcut} />
{#snippet card(hit:Draw, loose:string[] = [])}
  {@const kept=saved.some(r=>matches(hit,r))}
  {@const source=tiles.find(t=>t.name===hit.source)}
  {@const lines=Object.entries(hit.parts??{}).filter(([label])=>label!=='Name')}
  {@const plain=hit.parts ? hit.text.split('\n').filter(line=>!/^[A-Za-z][A-Za-z ]*: /.test(line)).join('\n') : hit.text}
  <div class="result">
    <div class="line">
      <small>{title(source)||hit.source}{hit.name===hit.source || hit.name==='List' ? '' : ' · '+hit.name}{hit.die && hit.die!=='d1' && !hit.parts ? ' · '+hit.die+' → '+hit.total : ''}</small>
      {#if source?.note}<button title="Create a note from this" disabled={busy} onclick={()=>createNote(hit,source.note!)}><Icon name="file-plus" size={14}/></button>{/if}
      <button title={kept ? 'Remove saved roll' : 'Save roll to this world'} aria-pressed={kept} onclick={()=>save(hit)}><Icon name={kept?'check':'pin'} size={14}/></button>
      <button title="Copy result" onclick={()=>copy(hit)}><Icon name="copy" size={14}/></button>
    </div>
    {#if hit.parts?.Name}
      <div class="name"><strong>{hit.parts.Name}</strong>{@render swap('Name',loose)}</div>
    {/if}
    {#if plain}<div class="text">{plain.replace(/\*\*/g,'')}</div>{/if}
    {#if lines.length}
      <dl>
        {#each lines as [label,value] (label)}
          <div><dt>{label}</dt><dd>{value.replace(/\*\*/g,'')}</dd>{@render swap(label,loose)}</div>
        {/each}
      </dl>
    {/if}
  </div>
{/snippet}
{#snippet swap(label:string, loose:string[])}
  {#if tile && loose.includes(label)}
    <button class="swap" title={'Reroll '+label.toLowerCase()} aria-label={'Reroll '+label.toLowerCase()} disabled={busy} onclick={()=>run(tile,label)}><Icon name="rotate-ccw" size={13}/></button>
  {/if}
{/snippet}
{#snippet tonePicker()}
  <label class="tone"><span>Tone</span>
    <select class="input" value={tone} onchange={pickTone}>
      {#each tones as t}<option>{t.name}</option>{/each}
      <option>{surprise}</option>
      <option value="+">Add your own…</option>
    </select>
  </label>
{/snippet}

<div class="widget">
  <nav aria-label="Sidekick tabs">
    {#each [...moments,{name:'Rules',icon:'scale'}] as m}
      <button aria-pressed={m.name===tool.tab} onclick={()=>switchTab(m.name)}><Icon name={m.icon} size={15}/>{m.name}</button>
    {/each}
  </nav>
  {#if !moment}
    {#if rules.length}
      <div class="refs">
        {#each rules as rule}
          <button onclick={()=>drawer.showRule(rule.name,rule.category,rule.url)}>{rule.name}</button>
        {/each}
      </div>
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
  {:else if tool.page==='grid'}
    {@render tonePicker()}
    <button class="lead" onclick={()=>run(moment.lead)}>
      <Icon name={moment.lead.icon} size={19}/><span><b>{title(moment.lead)}</b><small>{moment.lead.hint}</small></span>
    </button>
    {#each moment.groups as group}
      <div class="label">{group.label}</div>
      <div class="tiles">
        {#each group.tiles as t (t.name)}
          <button onkeydown={move} onclick={()=>run(t)}><Icon name={t.icon} size={17}/>{title(t)}</button>
        {/each}
      </div>
    {/each}
    <div class="extras">
      <button onclick={()=>{tool.mode='Tables'; tool.page='tables'}}>All tables</button>
      <button onclick={()=>{viewingSaved=false;tool.page='history'}}>History</button>
      {#each extras as t}<button onclick={()=>run(t)}>{title(t)==='Wild Magic Surge' ? 'Wild magic' : title(t)}</button>{/each}
    </div>
  {:else}
    <div class="subhead">
      <button onclick={menu} title={'Back to '+moment.name}><Icon name="chevron-left"/>Back</button>
      <strong>{tool.page==='tables' ? 'Roll tables' : tool.page==='history' ? 'History' : title(tile)}</strong>
    </div>
    {#if tool.page==='tables'}
      <Sidekick compact embedded={!floating} {floating}/>
    {:else if tool.page==='history'}
      <div class="pair">
        <button aria-pressed={!viewingSaved} onclick={()=>viewingSaved=false}>Recent</button>
        <button aria-pressed={viewingSaved} onclick={()=>viewingSaved=true}>Saved ({saved.length})</button>
      </div>
      {#each viewingSaved ? saved : tool.history as hit}
        {@render card(hit)}
      {:else}<p class="muted">{viewingSaved ? 'Pin a result to save it here.' : 'No rolls yet.'}</p>{/each}
    {:else if tile}
      {#if toned}{@render tonePicker()}{/if}
      {#if options.length}
        <select class="input" aria-label="Roll options" disabled={busy} bind:value={tool.choice} onchange={()=>run(tile)}>
          <option value="">Any {tile.name==='NPC' ? 'ancestry' : tile.name==='Weather' ? 'season' : 'type'}</option>
          {#each options as item}<option>{item}</option>{/each}
        </select>
      {/if}
      <div aria-live="polite">
        {#if error}<p role="alert">{error}</p>{/if}
        {#if tool.result}{@render card(tool.result,tool.result.loose)}{/if}
      </div>
      <button class="btn primary action" title="Alt + R" disabled={busy} onclick={()=>run(tile)}><Icon name="dices"/>{tool.result?.parts ? 'Reroll all' : 'Reroll'}</button>
    {/if}
  {/if}
</div>

<style>
  .widget { font-size:13px; color:var(--ink); container-type:inline-size; }
  nav,.pair,.tiles,.refs { display:grid; gap:6px; margin-bottom:6px; }
  nav { grid-template-columns:repeat(4,1fr); border-bottom:1px solid var(--line-strong); margin-bottom:9px; }
  .widget button { display:flex; justify-content:center; align-items:center; gap:6px; min-width:0; font-weight:550; }
  nav button { height:37px; border-bottom:2px solid transparent; color:var(--ink-2); }
  nav button[aria-pressed=true] { color:var(--accent); border-color:currentColor; }
  button:not(.primary) :global(svg) { color:var(--accent); flex:none; }
  .tiles { grid-template-columns:repeat(3,minmax(0,1fr)); }
  .pair,.refs { grid-template-columns:1fr 1fr; }
  .pair button,.tiles button,.refs button { border:1px solid var(--line); border-radius:var(--radius-sm); background:var(--bg-input); height:36px; color:var(--ink); }
  .tiles button { height:51px; flex-direction:column; font-size:12px; gap:4px; }
  .pair button { background:var(--bg-embed); border-color:var(--line-strong); }
  .tone { display:flex; align-items:center; gap:10px; margin-bottom:9px; color:var(--ink-2); font-size:12px; }
  .widget .tone .input { margin:0; flex:1; }
  .widget .lead { width:100%; justify-content:flex-start; gap:12px; padding:11px 13px; text-align:left; border:1px solid var(--accent); border-radius:var(--radius-sm); background:var(--accent-soft); }
  .lead span { display:grid; gap:1px; min-width:0; }
  .lead b { font:600 17px/1.3 var(--font-display); color:var(--h1); }
  .lead small { font-size:12px; font-weight:400; color:var(--ink-2); }
  :global(.manuscript) .widget { --tile-hover:color-mix(in srgb,var(--brass) 36%,var(--bg-raised)); }
  :global(.manuscript) .widget nav button:hover { border-color:transparent; }
  :global(.manuscript) .widget nav button[aria-pressed=true] { border-color:currentColor; }
  .widget button:not(.primary):hover,.pair button[aria-pressed=true] { color:var(--accent); border-color:var(--accent); background:var(--tile-hover,var(--bg-embed)); }
  .input,.action { width:100%; margin-bottom:6px; }
  .extras { display:flex; justify-content:space-between; margin-top:9px; border-top:1px solid var(--line); padding-top:4px; }
  .extras button { height:29px; padding:0 5px; color:var(--ink-2); font-size:12px; }
  .subhead,.line { display:flex; align-items:center; gap:8px; }
  .subhead { margin:0 0 10px; }
  .subhead button { height:28px; color:var(--accent); padding-right:9px; border-right:1px solid var(--line); }
  .subhead strong { font:600 18px var(--font-display); padding-top:3px; }
  .result { border:1px solid var(--line); border-left:3px solid var(--accent); padding:8px 11px 12px; background:var(--bg-input); margin-top:8px; }
  .line small { flex:1; font-size:12px; color:var(--ink-2); }
  .line button { height:27px; width:26px; }
  .text { line-height:1.55; white-space:pre-line; overflow-wrap:anywhere; user-select:text; font-size:14px; }
  .action { margin-top:9px; }
  .name { display:flex; align-items:center; gap:8px; }
  .name strong { flex:1; font:600 21px/1.3 var(--font-display); color:var(--h1); user-select:text; overflow-wrap:anywhere; }
  dl { margin:4px 0 0; }
  dl div { display:grid; grid-template-columns:78px minmax(0,1fr) 24px; gap:8px; padding:7px 0; border-top:1px solid var(--line); align-items:baseline; }
  dl div:first-child { border-top:0; }
  dt { font-size:12px; color:var(--accent); }
  dd { margin:0; font-size:14px; line-height:1.45; user-select:text; overflow-wrap:anywhere; }
  .widget .swap { width:24px; height:22px; flex:none; opacity:.55; }
  .widget .swap:hover,.widget .swap:focus-visible { opacity:1; }
  .rulebook { height:340px; }
  summary { cursor:pointer; padding:8px 0; font-size:12px; color:var(--ink-2); }
  .label { margin:11px 0 6px; }
  .widget .note { justify-content:flex-start; width:100%; text-align:left; padding:7px; }
  p[role=alert] { color:var(--danger); }
  @container(max-width:290px) {
    .tiles { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .widget button { font-size:11px; gap:3px; }
    nav button :global(svg) { display:none; }
  }
</style>
