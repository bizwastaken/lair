<script lang="ts">
  import { app } from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import Sidekick from '../tools/Sidekick.svelte';
  import RulesWidget from './RulesWidget.svelte';
  import { library } from '../tools/library.svelte';
  import { drawer } from '../tools/reference.svelte';
  import { catalogFor,tableKey,type Edits } from '../tools/tableLibrary';
  import { roll } from '../tools/dice';
  import { choices, generate, quickRoll, type Draw } from '../tools/rollTables';
  import { read } from '../tools/readTable';
  import { lookup, tiles } from '../tools/widgetRolls';

  let { floating = false }: { floating?:boolean } = $props();
  const tabs = [['Reference','book-marked'],['Generators','sparkles'],['Rules','scale']] as const;
  const topics = ['Cover','Grappling','Prone','Concentration','Exhaustion','Opportunity Attack','Difficult Terrain','Surprised'];
  let tab = $state<string>('Generators');
  let page = $state<'grid'|'result'|'tables'|'history'>('grid');
  let last = $state('');
  let option = $state('');
  let busy = $state(false);
  let error = $state('');
  let result = $state<Draw>();
  let viewingSaved = $state(false);
  library.load();
  const catalog = $derived(catalogFor(app.pages,app.settings[tableKey] as Edits));
  const saved = $derived((app.settings.sidekickSaved as Draw[] | undefined) ?? []);
  const options = $derived(last==='NPC' || last==='Encounter' || last==='Weather' ? choices(last,catalog) : []);
  const rules = $derived(library.rules.filter(r => topics.includes(r.name)));
  const matches = (a:Draw,b:Draw) => a.name===b.name && a.source===b.source && a.text===b.text;
  function save(hit:Draw) {
    const next = saved.some(r=>matches(hit,r)) ? saved.filter(r=>!matches(hit,r)) : [hit,...saved];
    void app.setSetting('sidekickSaved',$state.snapshot(next));
  }
  async function copy(hit:Draw) {
    try { await navigator.clipboard.writeText(hit.text); app.notify('Copied roll.'); }
    catch { app.notify('Select the result to copy it manually.', 'error'); }
  }
  function menu() { page='grid'; error=''; }
  function switchTab(name:string) {
    tab=name;
    if (name==='Generators') menu();
  }
  async function produce(name:string):Promise<Draw>{
    const source=lookup(catalog,name);
    if(!source)throw new Error('Missing generator: '+name);
    if(!source.pageId && (name==='NPC'||name==='Encounter'||name==='Weather')){
      return quickRoll(name,option,catalog,read,roll);
    }
    const [table]=await read(source);
    if(!table)throw new Error('Empty table: '+name);
    return generate(source,table,catalog,read,roll);
  }
  async function run(name:string, repeat=false) {
    if (busy) return;
    const session = app.sidekick;
    if (!repeat) option='';
    last=name;
    error='';
    busy=true;
    result=undefined;
    page='result';
    try {
      const hit=await produce(name);
      if (app.sidekick!==session) return;
      result=hit;
      session.history=[hit,...session.history].slice(0,30);
    } catch (e) { error=e instanceof Error ? e.message : String(e); }
    finally { busy=false; }
  }
  function shortcut(e:KeyboardEvent) {
    if ((!floating && (app.view.name!=='home'||app.view.board)) || e.defaultPrevented || e.repeat || !e.altKey || e.ctrlKey || e.metaKey || e.code!=='KeyR' ||
      tab!=='Generators' || page!=='result' || app.paletteOpen || app.gallery || app.playerView || document.querySelector('dialog[open]') ||
      (e.target as Element)?.closest?.('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    void run(last,true);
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
{#snippet card(hit:Draw)}
  {@const kept=saved.some(r=>matches(hit,r))}
  <div class="result">
    <div class="line">
      <small>{hit.source}{hit.name===hit.source || hit.name==='List' ? '' : ' · '+hit.name}{hit.die && hit.die!=='d1' ? ' · '+hit.die+' → '+hit.total : ''}</small>
      <button title={kept ? 'Remove saved roll' : 'Save roll to this world'} aria-pressed={kept} onclick={()=>save(hit)}><Icon name={kept?'check':'pin'} size={14}/></button>
      <button title="Copy result" onclick={()=>copy(hit)}><Icon name="copy" size={14}/></button>
    </div>
    <div class="text">{hit.text.replace(/\*\*/g,'')}</div>
  </div>
{/snippet}

<div class="widget">
  <nav aria-label="Sidekick tabs">
    {#each tabs as [name,icon]}
      <button aria-pressed={name===tab} onclick={()=>switchTab(name)}><Icon name={icon} size={15}/>{name}</button>
    {/each}
  </nav>
  {#if tab==='Rules'}
    <div class="rulebook"><RulesWidget /></div>
  {:else if tab==='Reference'}
    {#if rules.length}
      <div class="label">Quick reference</div>
      <div class="refs">
        {#each rules as rule}
          <button onclick={()=>drawer.showRule(rule.name,rule.category,rule.url)}>{rule.name}</button>
        {/each}
      </div>
    {/if}
    <div class="label">{app.pinned.length ? 'Pinned notes' : 'Recent notes'}</div>
    {#each (app.pinned.length ? app.pinned : app.recent).slice(0,5) as note}
      <button class="note" data-preview={note.id} onclick={e=>app.openPage(note.id,e)}><Icon name="file-text" size={14}/>{note.title}</button>
    {:else}
      <button class="note" onclick={()=>app.openGallery()}>Create a note</button>
    {/each}
  {:else if page==='grid'}
    <div class="pair">
      <button onclick={()=>run('Locations')}><Icon name="map-pin"/>Locations</button>
      <button onclick={()=>run('Explore')}><Icon name="compass"/>Explore</button>
    </div>
    <div class="tiles">
      {#each tiles as [name,icon],i}
        <button class:special={i>=12} onkeydown={move} onclick={()=>run(name)}><Icon name={icon} size={17}/>{name}</button>
      {/each}
    </div>
    <button class="surge" onclick={()=>run('Wild Magic Surge')}><Icon name="sparkles"/>Wild Magic Surge</button>
    <div class="extras">
      <button onclick={()=>run('Weather')}><Icon name="wind" size={14}/>Weather</button>
      <button onclick={()=>{app.sidekick.mode='Tables'; page='tables'}}><Icon name="list-ordered" size={14}/>Tables</button>
      <button onclick={()=>{viewingSaved=false;page='history'}}><Icon name="history" size={14}/>History</button>
    </div>
  {:else}
    <div class="subhead">
      <button onclick={menu} title="Back to generators"><Icon name="chevron-left"/>Back</button>
      <strong>{page==='tables' ? 'Roll tables' : page==='history' ? 'History' : last}</strong>
    </div>
    {#if page==='tables'}
      <Sidekick compact embedded={!floating} {floating}/>
    {:else if page==='history'}
      <div class="pair">
        <button aria-pressed={!viewingSaved} onclick={()=>viewingSaved=false}>Recent</button>
        <button aria-pressed={viewingSaved} onclick={()=>viewingSaved=true}>Saved ({saved.length})</button>
      </div>
      {#each viewingSaved ? saved : app.sidekick.history as hit}
        {@render card(hit)}
      {:else}<p class="muted">{viewingSaved ? 'Pin a result to save it here.' : 'No rolls yet.'}</p>{/each}
    {:else}
      {#if page==='result'}
        {#if options.length}
          <select class="input" aria-label="Roll options" disabled={busy} bind:value={option} onchange={()=>run(last,true)}>
            <option value="">Any {last==='NPC' ? 'ancestry' : last==='Weather' ? 'season' : 'encounter'}</option>
            {#each options as item}<option>{item}</option>{/each}
          </select>
        {/if}
        <button class="btn primary action" disabled={busy} onclick={()=>run(last,true)}><Icon name="dices"/>Reroll {last}</button>
      {/if}
      <div aria-live="polite">
        {#if error}<p role="alert">{error}</p>{:else if result}{@render card(result)}{:else if busy}Loading…{/if}
      </div>
    {/if}
  {/if}
</div>

<style>
  .widget { font-size:13px; color:var(--ink); container-type:inline-size; }
  nav,.pair,.tiles,.refs,.extras { display:grid; gap:6px; margin-bottom:6px; }
  nav { grid-template-columns:1.2fr 1.3fr .85fr; border-bottom:1px solid var(--line-strong); margin-bottom:9px; }
  .widget button { display:flex; justify-content:center; align-items:center; gap:6px; min-width:0; font-weight:550; }
  nav button { height:37px; border-bottom:2px solid transparent; color:var(--ink-2); }
  nav button[aria-pressed=true] { color:var(--accent); border-color:currentColor; }
  button:not(.primary) :global(svg) { color:var(--accent); flex:none; }
  .tiles { grid-template-columns:repeat(4,minmax(0,1fr)); }
  .pair,.refs { grid-template-columns:1fr 1fr; }
  .pair button,.tiles button,.refs button,.surge { border:1px solid var(--line); border-radius:var(--radius-sm); background:var(--bg-input); height:36px; color:var(--ink); }
  .tiles button { height:51px; flex-direction:column; font-size:12px; gap:4px; }
  .tiles button.special,.pair button,.surge { background:var(--bg-embed); border-color:var(--line-strong); }
  :global(.manuscript) .widget { --tile-hover:color-mix(in srgb,var(--brass) 36%,var(--bg-raised)); }
  :global(.manuscript) .widget nav button:hover { border-color:transparent; }
  :global(.manuscript) .widget nav button[aria-pressed=true] { border-color:currentColor; }
  .widget button:not(.primary):hover,.pair button[aria-pressed=true] { color:var(--accent); border-color:var(--accent); background:var(--tile-hover,var(--bg-embed)); }
  .surge,.input,.action { width:100%; margin-bottom:6px; }
  .extras { grid-template-columns:repeat(3,1fr); margin:1px 0 0; }
  .extras button { height:29px; color:var(--ink-2); font-size:12px; }
  .subhead,.line { display:flex; align-items:center; gap:8px; }
  .subhead { margin:0 0 10px; }
  .subhead button { height:28px; color:var(--accent); padding-right:9px; border-right:1px solid var(--line); }
  .subhead strong { font:600 18px var(--font-display); padding-top:3px; }
  .result { border:1px solid var(--line); border-left:3px solid var(--accent); padding:8px 11px 12px; background:var(--bg-input); margin-top:8px; }
  .line small { flex:1; font-size:12px; color:var(--ink-2); }
  .line button { height:27px; width:26px; }
  .text { line-height:1.55; white-space:pre-line; overflow-wrap:anywhere; user-select:text; font-size:14px; }
  .rulebook { height:340px; }
  .label { margin:14px 0 7px; }
  .widget .note { justify-content:flex-start; width:100%; text-align:left; padding:7px; }
  p[role=alert] { color:var(--danger); }
  @container(max-width:290px) {
    .tiles { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .widget button { font-size:11px; gap:3px; }
    nav button :global(svg),.extras button :global(svg) { display:none; }
  }
</style>
