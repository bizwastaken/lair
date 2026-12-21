<script lang="ts">
  import { updates } from './lib/updates.svelte';
  import { onMount, untrack } from 'svelte';
  import { app } from './lib/store.svelte';
  import { api } from './lib/api';
  import LinkPreview from './lib/components/LinkPreview.svelte';
  import { sound } from './lib/tools/audio.svelte';
  import Backdrop from './lib/components/Backdrop.svelte';
  import Onboarding from './lib/components/Onboarding.svelte';
  import WorldPicker from './lib/components/WorldPicker.svelte';
  import NoteHistory from './lib/components/NoteHistory.svelte';
  import Sidebar from './lib/components/Sidebar.svelte';
  import ToolPanel from './lib/components/ToolPanel.svelte';
  import { drawer } from './lib/tools/reference.svelte';
  import CampaignDesk from './lib/components/CampaignDesk.svelte';
  import NoteTabs from './lib/components/NoteTabs.svelte';
  import PageScreen from './lib/components/PageScreen.svelte';
  import TypeScreen from './lib/components/TypeScreen.svelte';
  import WebsScreen from './lib/webs/WebsScreen.svelte';
  import SettingsScreen from './lib/components/SettingsScreen.svelte';
  import CommandPalette from './lib/components/CommandPalette.svelte';
  import PlayerView from './lib/components/PlayerView.svelte';
  import ContextMenu from './lib/components/ContextMenu.svelte';
  import SidekickWidget from './lib/widgets/SidekickWidget.svelte';
  import SidekickMascot from './lib/components/SidekickMascot.svelte';
  import {tools,toolkit,toggleTool,dock,dockVisible,toggleDock,wideTool,utility,preparation,preparationTabs,leavePreparation,parked,parkOrReturn,closeTool,showTool,dismiss} from './lib/toolkit.svelte';
  import WindowPane from './lib/components/WindowPane.svelte';
  import {detached,panes,returnPanes} from './lib/panes.svelte';
  import CombatSidebar from './lib/components/CombatSidebar.svelte';
  import ResizeHandle from './lib/components/ResizeHandle.svelte';
  import {sidebarLayout,minIndex,minCombat} from './lib/sidebarLayout';
  import ToolsMenu from './lib/components/ToolsMenu.svelte';
  const sidekick=tools.find(t=>t.name==='Sidekick')!;
  import Drawer from './lib/tools/Drawer.svelte';
  import { applyPalette } from './lib/palettes';
  import QuickCreate from './lib/components/QuickCreate.svelte';
  import Icon from './lib/components/Icon.svelte';
  import TableScreen from './modules/vtt/TableScreen.svelte';
  import TimelineScreen from './lib/calendar-ui/TimelineScreen.svelte';
  import BoardsScreen from './lib/board/BoardsScreen.svelte';
  import BoardScreen from './lib/board/BoardScreen.svelte';
  import Notepad from './lib/components/Notepad.svelte';
  import MapsScreen from './lib/maps/MapsScreen.svelte';
  import MapScreen from './lib/maps/MapScreen.svelte';

  let onboardGenre = $state('Fantasy');
  $effect(() => applyPalette(app.settings.palette as string | undefined, app.settings.corners as string | undefined, app.settings.pageStyle === 'codex' || app.settings.pageStyle === 'parchment', app.parchment));

  onMount(() => {
    app.init();
    updates.start();
  });

  const needsWorld = $derived(api.backend === 'sqlite' && !app.worldPath);
  const onboarding = $derived(!needsWorld && !app.settings.onboarded);
  const genre = $derived(onboarding ? onboardGenre : (app.settings.genre ?? 'Fantasy'));

  const RAIL = [
    { view: 'home', icon: 'house', label: 'Dashboard' },
    { view: 'boards', icon: 'shapes', label: 'Boards' },
    { view: 'maps', icon: 'map', label: 'Cartography' },
    { view: 'timeline', icon: 'chart-gantt', label: 'Timeline' },
    { view: 'graph', icon: 'network', label: 'Webs' },
    { view: 'sidekick', icon: 'list-ordered', label: 'Roll Tables' },
    { view: 'table', icon: 'swords', label: 'VTT' },
  ] as const;

  let viewport=$state(window.innerWidth);
  let focus=$state(false);
  let leftPref=$state(Number(localStorage.getItem('gm-index-width'))||0);
  let rightPref=$state(Number(localStorage.getItem('gm-combat-width'))||0);
  const combatOpen=$derived(dockVisible()&&!app.playerView);
  const layout=$derived(sidebarLayout(viewport,!focus&&!detached.notes,combatOpen,leftPref,rightPref));
  function sizeIndex(n:number){
    leftPref=n;localStorage.setItem('gm-index-width',String(n));
  }
  function sizeCombat(n:number){
    rightPref=n;localStorage.setItem('gm-combat-width',String(n));
  }
  function toggleIndex(){
    if(detached.notes){panes.get("notes")?.toggle();focus=false;return}
    if(combatOpen&&viewport<1000){dock.hidden=true;focus=false}
    else focus=!focus;
  }

  // Split view: a second page on the right, resizable, width kept per device.
  const tabTools=$derived(preparationTabs());
  const showSplit = $derived(!toolkit.current && layout.centre>=706 && !!app.split && !['graph', 'table', 'timeline', 'settings', 'board', 'boards'].includes(app.view.name) && (app.view.name!=='map'||app.view.beside) && !(app.view.name === 'page' && app.view.id === app.split));
  let splitW = $state(Number(localStorage.getItem('lair-split-w')) || 0);
  function startResize(e: PointerEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const divider=e.currentTarget as HTMLElement;
    const width=divider.parentElement!.clientWidth-6;
    const startW=divider.nextElementSibling!.getBoundingClientRect().width;
    const move = (ev: PointerEvent) => (splitW = Math.max(350, Math.min(width - 350, startW - (ev.clientX - startX))));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      localStorage.setItem('lair-split-w', String(splitW));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  const panel=$derived(toolkit.current&&!detached[toolkit.current.name]?toolkit.current:undefined);
  $effect(() => {
    void app.worldPath;
    untrack(()=>{returnPanes();drawer.close()});
    parked.length=0;
    preparation.length=0;
    toolkit.creature=toolkit.editSlug=toolkit.shop=toolkit.encounter=undefined;
    Object.assign(dock,{tracker:false,browser:false,hidden:false,query:'',tool:undefined});
    focus = false;
    toolkit.currencyTarget=undefined;
    toolkit.tableTarget=undefined;
    toolkit.templateFilter=undefined;
    toolkit.sidekick=false;
    toolkit.current = undefined;
  });
  let shortcuts: HTMLDialogElement;
  function onKey(e: KeyboardEvent) {
    if (needsWorld || onboarding || e.defaultPrevented || e.isComposing || app.playerView || app.gallery) return;
    if (shortcuts.open) return;
    const key = e.key.toLowerCase();
    const mod = e.ctrlKey || e.metaKey;
    const search = mod && !e.shiftKey && !e.altKey && ['k', 'p'].includes(key);
    if (search) {
      e.preventDefault();
      if (!e.repeat) app.paletteOpen = !app.paletteOpen;
      return;
    }
    if (app.paletteOpen || e.repeat) return;
    if(mod && !e.altKey && (!drawer.item||drawer.owner) && !document.querySelector('dialog[open]')){
      const pane=showSplit && (e.target as Element)?.closest?.('.right-stack')?'side':'main';
      const id=pane==='main'?app.split && app.view.name!=='page' && showSplit?app.split:app.tabs.active:app.split;
      if(key==='t'&&e.shiftKey){ e.preventDefault(); app.reopenTab(); return; }
      if(key==='w'&&!e.shiftKey&&panel){e.preventDefault();closeTool(panel);return}
      if(key==='tab'&&pane==='main'&&tabTools.length){
        const notes=showSplit?app.tabs.main:[...app.tabs.main,...app.tabs.side];
        const tabs=[...notes,...tabTools];
        const active=panel?tabs.findIndex(t=>typeof t!=='string'&&t.name===panel.name):notes.indexOf(app.tabs.active??'');
        const next=tabs[active<0?(e.shiftKey?tabs.length-1:0):(active+(e.shiftKey?-1:1)+tabs.length)%tabs.length];
        e.preventDefault();
        if(typeof next==='string')app.go({name:'page',id:next});else showTool(next.name);
        return;
      }
      if(key==='w'&&!e.shiftKey&&id){ e.preventDefault(); app.closeTab(id); return; }
      if(key==='tab'&&app.tabs[pane].length){e.preventDefault();app.cycleTab(pane,e.shiftKey?-1:1);return;}
    }
    if (key === 'escape' && (!drawer.item||drawer.owner) && (toolkit.sidekick||panel||combatOpen) && !document.querySelector('dialog[open]')) {
      if(toolkit.sidekick)closeTool(sidekick);
      else if(combatOpen&&utility())closeTool(utility()!);
      else if(panel)leavePreparation();
      else dock.hidden=true;
      return;
    }
    if (mod && !e.altKey && key === '/') {
      e.preventDefault();
      shortcuts.showModal();
      return;
    }
    if (!e.altKey || mod || e.shiftKey || (e.target as Element)?.closest?.('input, textarea, select, [contenteditable]')) return;
    const action = RAIL[Number(e.code.slice(5)) - 1];
    const tool = tools.find(t => 'Key'+t.key === e.code);
    if (e.code==='KeyN') app.quickCreate();
    else if (e.code==='KeyF') toggleIndex();
    else if (tool) {drawer.close();toggleTool(tool)}
    else if (e.code==='KeyJ')toggleDock();
    else if(e.code==='Digit6')toggleTool(tools.find(t=>t.key==='6')!);
    else if (e.code.startsWith('Digit') && action && action.view!=='sidekick') app.go({ name: action.view });
    else if (e.key === 'ArrowLeft') {e.preventDefault();app.back()}
    else if (e.key === 'ArrowRight') {e.preventDefault();app.forward()}
    else if (e.code === 'KeyM') sound.stopAll();
    else return;
    e.preventDefault();
  }
</script>

<svelte:window bind:innerWidth={viewport}
  onkeydown={onKey}
  oncontextmenu={(e) => {
    // Our own menus handle right-clicks; keep the system menu only for text boxes (spelling, paste).
    const t = e.target as HTMLElement;
    if (!e.defaultPrevented && !t.closest('input, textarea, select')) e.preventDefault();
  }}
/>

<dialog bind:this={shortcuts} class="keys">
  <h2 class="display">Keyboard shortcuts</h2>
  <p>Search and recent pages <kbd>Ctrl / Cmd + P or K</kbd></p>
  <p>Switch note tabs <kbd>Ctrl + Tab</kbd></p>
  <p>Close note tab <kbd>Ctrl / Cmd + W</kbd></p>
  <p>Reopen closed tab <kbd>Ctrl / Cmd + Shift + T</kbd></p>
  <p>Open search result beside page <kbd>Shift + Enter</kbd></p>
  {#each RAIL as r, i}<p>{r.label} <kbd>Alt + {i+1}</kbd></p>{/each}
  <p>Create a card or open a view <kbd>Alt + N</kbd></p>
  <p>Lock or unlock a note <kbd>Ctrl / ⌘ + E</kbd></p>
  <p>Toggle page sidebar <kbd>Alt + F</kbd></p>
  {#each tools.filter(t=>t.key!=='6') as t}<p>{'Toggle '+t.name} <kbd>Alt + {t.key}</kbd></p>{/each}
  <p>Toggle right sidebar <kbd>Alt + J</kbd></p>
  <p>Return to page or dismiss panel <kbd>Esc</kbd></p>
  <p>Roll in Sidekick <kbd>Alt + R</kbd></p>
  <p>Back or forward <kbd>Alt + ← / →</kbd></p>
  <p>Move section <kbd>Alt + Shift + ↑ / ↓</kbd></p>
  <p>Fold or expand section <kbd>Ctrl / Cmd + Shift + .</kbd></p>
  <p>Stop all sound <kbd>Alt + M</kbd></p>
  <p>Shortcuts <kbd>Ctrl / Cmd + /</kbd></p>
  {#if navigator.platform.includes("Mac")}<p class="note">On a Mac, Alt is the Option (⌥) key.</p>{/if}
  <button class="btn" onclick={() => shortcuts.close()}>Close</button>
</dialog>
{#if !needsWorld && !onboarding && !app.playerView}<LinkPreview />{/if}
<Backdrop {genre} image={app.settings.backdrop ?? ''} dim={onboarding || needsWorld ? 0.15 : 0.32} />

{#if !app.ready}
  <div class="loading display">Gamemaster</div>
{:else if needsWorld}
  <WorldPicker />
{:else if onboarding}
  <Onboarding bind:genre={onboardGenre} />
{:else}
  <div class="shell" class:focus={!layout.left} style:--sidebar-width={layout.left+'px'} style:--dock-width={layout.right+'px'}>
    <div class="toolbar">
      <button class="glyph" title={!layout.left ? 'Show notes (Alt + F)' : 'Hide notes (Alt + F)'} aria-expanded={!!layout.left} onclick={toggleIndex}>
        <Icon name="panel-left" size={17}/>
      </button>
      <button class="glyph" title="Back (Alt + Left)" disabled={!app.history.length&&!panel} onclick={() => app.back()}><Icon name="arrow-left" size={16}/></button>
      <button class="glyph forward" title="Forward (Alt + Right)" disabled={!app.forwardStack.length} onclick={()=>app.forward()}><Icon name="arrow-left" size={16}/></button>
      <button class="glyph" title="Note history" onclick={()=>app.noteHistory={}}><Icon name="history" size={16}/></button>
      {#if focus}
        <button class="glyph" title="Dashboard (Alt + 1)" onclick={() => app.go({name:'home'})}><Icon name="house" size={16}/></button>
      {/if}
      <button class="search-notes" title="Search notes (Ctrl + K)" onclick={() => app.paletteOpen=true}>
        <Icon name="search" size={15}/><span>Search notes</span><kbd>{navigator.platform.includes("Mac") ? "⌘ K" : "Ctrl K"}</kbd>
      </button>
      {#if updates.available}<button class="glyph" title={updates.available+' available'} onclick={()=>app.go({name:'settings',tab:'device'})}><Icon name="flag" size={15}/></button>{/if}
      <ToolsMenu/>
      <button class="glyph dock-toggle" aria-expanded={combatOpen} onclick={toggleDock}
        title={(combatOpen?'Hide':'Show')+' right sidebar (Alt + J)'}><Icon name="panel-right" size={17}/></button>
      {#if !app.playerView}
        <button class="sidekick-launcher wizard" title="Sidekick · Reference, generators and rules (Alt + S)" aria-label="Sidekick"
          aria-expanded={toolkit.sidekick} aria-controls={toolkit.sidekick?'sidekick-widget':undefined}
          onclick={()=>toggleTool(sidekick)}>
          <SidekickMascot/>
        </button>
      {/if}
    </div>
    {#if toolkit.sidekick && !app.playerView}
      <aside id="sidekick-widget" aria-label="Sidekick panel">
        <header>
          <Icon name="feather" size={16}/><h2>Sidekick</h2>
          <button class="btn small ghost" title="Roll Tables (Alt + 6)" onclick={()=>showTool('Roll Tables')}><Icon name="book-open" size={14}/>Roll Tables</button>
          <button class="btn icon ghost" title="Close Sidekick (Esc)" aria-label="Close Sidekick" onclick={()=>closeTool(sidekick)}><Icon name="x" size={16}/></button>
        </header>
        <div class="sidekick-body"><SidekickWidget floating/></div>
      </aside>
    {/if}
    {#if app.noteHistory}<NoteHistory pageId={app.noteHistory.page}/>{/if}
    <div class="side-wrap">
      <WindowPane id="notes" title="Notes"><Sidebar help={() => shortcuts.showModal()} /></WindowPane>
      <ResizeHandle edge="right" label="Resize notes sidebar" value={layout.left} min={minIndex} max={layout.maxLeft} change={sizeIndex} reset={()=>sizeIndex(0)}/>
    </div>
    {#if !app.playerView}
      <div class="combat-sidebar" hidden={!combatOpen}>
        <ResizeHandle edge="left" label="Resize right sidebar" value={layout.right} min={minCombat} max={layout.maxRight} change={sizeCombat} reset={()=>sizeCombat(0)}/>
        {#if dock.tracker||dock.browser}
          <div class="combat-stack" hidden={!!utility()}>
            <WindowPane id="combat" title="Combat" onreturn={()=>{dock.hidden=false}}>
              <CombatSidebar/>
            </WindowPane>
          </div>
        {/if}
        {#each tools.filter(t=>!wideTool(t)&&(t.name===dock.tool?.name||detached[t.name]||parked.some(p=>p.name===t.name))) as tool (tool.name)}
          <WindowPane id={tool.name} wide={wideTool(tool)} onreturn={()=>parkOrReturn(tool)}>
            <ToolPanel {tool} close={()=>dismiss(tool.name)}/>
          </WindowPane>
        {/each}
      </div>
    {/if}

    <div class="work" class:split={showSplit} style:--split-w={splitW?splitW+'px':'calc(50% - 3px)'}>
    <div class="pane-stack">
    {#if app.tabs.main.length||app.split||tabTools.length}
      <NoteTabs pane="main" includeSide={!showSplit}/>
    {/if}
    {#each preparation as tool (tool.name)}
      <WindowPane id={tool.name} wide onpop={leavePreparation} onreturn={()=>parkOrReturn(tool)}>
        <ToolPanel {tool} close={()=>dismiss(tool.name)}/>
      </WindowPane>
    {/each}
    <main class="main" hidden={!!panel} class:full={app.view.name === 'home' || app.view.name === 'graph' || app.view.name === 'table' || app.view.name === 'board' || app.view.name === 'map'}>
      {#if (app.view.name==='table'||detached.vtt)&&!app.playerView}
        <WindowPane id="vtt" title="VTT" wide onpop={()=>app.go({name:'home'})}
          onreturn={()=>{if(app.view.name!=='table')app.go({name:'table'})}}>
          <TableScreen/>
        </WindowPane>
      {/if}
      {#if app.view.name === 'home'}
        <CampaignDesk />
      {:else if app.view.name === 'page'}
        {#key app.view.id}
          <PageScreen id={app.view.id} edit={app.view.edit} />
        {/key}
      {:else if app.view.name === 'type'}
        {#key app.view}<TypeScreen id={app.view.id} initial={app.view.subtype} />{/key}
      {:else if app.view.name === 'graph'}
        <WebsScreen />
      {:else if app.view.name === 'boards'}
        <BoardsScreen />
      {:else if app.view.name === 'board'}
        {#key app.view.id}
          <BoardScreen id={app.view.id} />
        {/key}
      {:else if app.view.name === 'notepad'}
        <Notepad/>
      {:else if app.view.name === 'maps'}
        <MapsScreen place={app.view.place} />
      {:else if app.view.name === 'map'}
        {#key app.view.id}
          <MapScreen via={app.view.via} id={app.view.id} focus={app.view.pin} place={app.view.place} />
        {/key}
      {:else if app.view.name === 'timeline'}
        <TimelineScreen />
      {:else if app.view.name === 'table' && detached.vtt}
        <div class="vtt-away">
          <Icon name="swords" size={26}/><h2>VTT is open in another window</h2>
          <button class="btn primary" onclick={()=>panes.get('vtt')?.focus()}>Show window</button>
          <button class="btn" onclick={()=>panes.get('vtt')?.toggle()}>Dock here</button>
        </div>
      {:else if app.view.name === 'settings'}
        <SettingsScreen tab={app.view.tab} />
      {/if}
    </main>
    </div>
    {#if showSplit}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <button class="divider" onpointerdown={startResize} ondblclick={()=>{splitW=0;localStorage.removeItem('lair-split-w')}} title="Drag to resize · Double-click for equal widths"></button>
      <div class="pane-stack right-stack">
      <NoteTabs pane="side"/>
      <aside class="split-pane main">
        {#key app.split}
          <PageScreen id={app.split!} secondary />
        {/key}
      </aside>
      </div>
    {/if}
    </div>
  </div>

  {#if app.paletteOpen}
    <CommandPalette />
  {/if}
  {#if app.playerView}
    {#key app.playerView}<PlayerView id={app.playerView} />{/key}
  {/if}
  {#if app.gallery}
    <QuickCreate />
  {/if}
{/if}

<ContextMenu />
<Drawer offset={layout.right}/>

{#if app.toast}
  <div class="toast glass" class:error={app.toast.kind === 'error'}>{app.toast.text}</div>
{/if}

<style>
  .keys { max-height:90vh; overflow:auto; margin: auto; background: var(--bg-raised); color: var(--ink); padding: 24px; border: 1px solid var(--line); border-radius: var(--radius); }
  .keys p { display:flex; justify-content: space-between; gap: 40px; margin: 10px 0; }
  .loading {
    position: relative;
    z-index: 1;
    height: 100%;
    display: grid;
    place-items: center;
    font-size: 40px;
    color: var(--ink-3);
    animation: breathe 1.6s ease-in-out infinite alternate;
  }
  @keyframes breathe {
    to {
      opacity: 0.4;
    }
  }
  .shell {
    position:relative;
    z-index:1;
    height:100%;
    display:grid;
    grid-template-columns:var(--sidebar-width) minmax(0,1fr) var(--dock-width);
    grid-template-rows:48px minmax(0,1fr);
  }
  .side-wrap { position:relative; grid-area:1/1/3/2; min-height:0; min-width:0; display:flex; }
  .combat-stack{height:100%}
  .combat-sidebar{grid-area:2/3;min-width:0;min-height:0;position:relative;background:var(--bg-raised);border-left:1px solid var(--line-strong)}
  .dock-toggle[aria-expanded=true]{color:var(--accent);background:var(--accent-soft)}
  .vtt-away{display:grid;justify-items:center;gap:14px;align-content:center;height:100%}
  .work{grid-area:2/2}
  .toolbar{grid-area:1/2/2/4}
  @media(max-width:739px){
    .combat-sidebar{position:fixed;inset:48px 0 0 auto;width:var(--dock-width);z-index:27;box-shadow:var(--shadow)}
    .shell{grid-template-columns:var(--sidebar-width) minmax(0,1fr) 0}
  }
  .focus .side-wrap { display:none; }
  .toolbar { display:flex; align-items:center; gap:4px; padding:0 20px; background:var(--bg-raised); border-bottom:1px solid var(--line); color:var(--ink-2); container-type:inline-size; }
  .toolbar button { display:flex; align-items:center; justify-content:center; height:32px; border-radius:var(--radius-sm); gap:7px; }
  .glyph { flex:none; width:32px; }
  .glyph:disabled { opacity:.32; }
  .toolbar button:hover:not(:disabled) { color:var(--accent); background:var(--accent-soft); }
  .toolbar .search-notes { margin-left:8px; padding:0 10px; width:clamp(185px,25cqw,320px); border:1px solid var(--line); color:var(--ink-2); background:var(--bg-input); font-size:13px; white-space:nowrap; }
  .search-notes kbd { margin-left:auto; font:11px var(--font-ui); }
  .toolbar .sidekick-launcher {
    flex:none;width:44px;height:44px;padding:1px;margin:0 -10px 0 4px;touch-action:manipulation;
  }
  .toolbar .sidekick-launcher:hover:not(:disabled){background:transparent}
  .sidekick-launcher:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
  #sidekick-widget {
    position:fixed;z-index:45;top:55px;right:12px;
    width:min(374px,calc(100vw - 24px));max-height:calc(100dvh - 67px);
    display:flex;flex-direction:column;color:var(--ink);background:var(--bg-raised);
    border:1px solid var(--line-strong);border-top:3px solid var(--accent);
    border-radius:var(--radius);box-shadow:var(--shadow);
  }
  #sidekick-widget header{display:flex;align-items:center;gap:7px;padding:6px 8px 5px 14px;border-bottom:1px solid var(--line);color:var(--accent)}
  #sidekick-widget h2{margin:3px auto 0 0;font:600 20px/1.2 var(--font-display);color:var(--h1)}
  .sidekick-body{overflow:auto;overscroll-behavior:contain;padding:2px 12px 10px}
  @media(prefers-reduced-motion:no-preference){
    #sidekick-widget{animation:unfold .15s ease-out;transform-origin:top right}
    @keyframes unfold{from{opacity:0;transform:translateY(-5px) scale(.98)}}
  }
  @container(max-width:610px){
    .toolbar .search-notes{width:32px;min-width:32px;margin:0}
    .search-notes span,.search-notes kbd {display:none}
  }
  .work {
    min-width: 0;
    min-height: 0;
    height: 100%;
    grid-template-rows: minmax(0, 1fr);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .work.split {
    grid-template-columns: minmax(0, 1fr) 6px clamp(350px,var(--split-w),calc(100% - 356px));
  }
  .divider {
    cursor: col-resize; padding:0; min-width:0; touch-action:none;
    background: var(--line);
    transition: background 0.15s;
  }
  .divider:hover {
    background: var(--brass);
  }
  .pane-stack{display:flex;flex-direction:column;min-width:0;min-height:0}
  .pane-stack > .main{flex:1;min-height:0}
  .split-pane {
    min-width: 0;
    overflow-y: auto;
    background:var(--bg-note);
  }
  .main {
    position: relative;
    min-width: 0;
    overflow-y: auto;
  }
  .main.full {
    overflow: hidden;
  }
  .toast {
    position: fixed;
    z-index: 200;
    bottom: 22px;
    left: 50%;
    transform: translateX(-50%);
    padding: 10px 16px;
    background: var(--glass-strong);
    box-shadow: var(--shadow);
    animation: fade-in 0.25s ease;
  }
  .toast.error {
    border-color: rgba(224, 139, 122, 0.5);
    color: #f3c3b8;
  }
  .forward :global(svg){transform:rotate(180deg)}
</style>
