<script lang="ts">
  import { updates } from './lib/updates.svelte';
  import UpdatePrompt from './lib/components/UpdatePrompt.svelte';
  import { onMount, untrack } from 'svelte';
  import { app, type View } from './lib/store.svelte';
  import {anywhere,menu,pointMenu} from './lib/contextmenu.svelte';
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
  import NoteWindow from './lib/components/NoteWindow.svelte';
  import {fit,resize,setSize} from './lib/screenFit.svelte';
  import TabGhost from './lib/components/TabGhost.svelte';
  import ToolOptions from './lib/settings/ToolOptions.svelte';
  import {moduleForView} from './lib/modules/core';
  import NoteTabs from './lib/components/NoteTabs.svelte';
  import PageScreen from './lib/components/PageScreen.svelte';
  import SidebarScreen from './lib/components/SidebarScreen.svelte';
  import QuestJournal from './lib/components/QuestJournal.svelte';
  import TypeScreen from './lib/components/TypeScreen.svelte';
  import WebsScreen from './lib/webs/WebsScreen.svelte';
  import {floating,floats} from './lib/floating.svelte';
  import SettingsWindow from './lib/settings/SettingsWindow.svelte';
  import {hotkeys,hinted,shortcut,isMac} from './lib/shortcuts.svelte';
  import {comboLabel,comboOf} from './lib/hotkeys';
  import {community,watchModules} from './lib/modules/community.svelte';
  import CommandPalette from './lib/components/CommandPalette.svelte';
  import PlayerView from './lib/components/PlayerView.svelte';
  import ContextMenu from './lib/components/ContextMenu.svelte';
  import SidekickWidget from './lib/widgets/SidekickWidget.svelte';
  import {layoutKey,readLayout} from './lib/tools/sidekickLayout';
  import SidekickMascot from './lib/components/SidekickMascot.svelte';
  import {tools,toolkit,toggleTool,dock,dockVisible,toggleDock,resetDock,preparation,preparationTabs,leavePreparation,placeTool,closeTool,showTool,dismiss,toolOn} from './lib/toolkit.svelte';
  import WindowPane from './lib/components/WindowPane.svelte';
  import {detached,panes,returnPanes} from './lib/panes.svelte';
  import {tv} from './modules/vtt/tv.svelte';
  import TvCardBar from './modules/vtt/TvCardBar.svelte';
  import CombatSidebar from './lib/components/CombatSidebar.svelte';
  import ResizeHandle from './lib/components/ResizeHandle.svelte';
  import {sidebarLayout,minIndex,minCombat} from './lib/sidebarLayout';
  import ToolsMenu from './lib/components/ToolsMenu.svelte';
  const sidekick=tools.find(t=>t.name==='Sidekick')!;
  import Drawer from './lib/tools/Drawer.svelte';
  import { applyPalette } from './lib/palettes';
  import FolderPicker from './lib/components/FolderPicker.svelte';
  import NameDialog from './lib/components/NameDialog.svelte';
  import {naming} from './lib/naming.svelte';
  import {linking} from './lib/linking.svelte';
  import LinkedNote from './lib/components/LinkedNote.svelte';
  import QuickCreate from './lib/components/QuickCreate.svelte';
  import InitiativeSetup from './lib/tools/InitiativeSetup.svelte';
  import PlayerArrivals from './lib/tools/PlayerArrivals.svelte';
  import { wayfarer } from './lib/tools/wayfarer.svelte';
  import { initiative } from './lib/tools/initiative.svelte';
  import Icon from './lib/components/Icon.svelte';
  import TableScreen from './modules/vtt/TableScreen.svelte';
  import TimelineScreen from './lib/calendar-ui/TimelineScreen.svelte';
  import BoardsScreen from './lib/board/BoardsScreen.svelte';
  import BoardScreen from './lib/board/BoardScreen.svelte';
  import Notepad from './lib/components/Notepad.svelte';
  import MapsScreen from './lib/maps/MapsScreen.svelte';
  import MapScreen from './lib/maps/MapScreen.svelte';

  $effect(() => applyPalette(app.style));
  $effect(()=>{document.documentElement.classList.toggle('still',app.prefs.reduceMotion)});
  watchModules();

  onMount(() => {
    app.init();
    void api.onClosing(() => app.saveAll());
    void updates.start();
  });

  const needsWorld = $derived(api.backend === 'sqlite' && !app.worldPath);
  const onboarding = $derived(!needsWorld && !app.settings.onboarded);

  let viewport=$state(window.innerWidth);
  let focus=$state(false);
  let leftPref=$state(Number(localStorage.getItem('gm-index-width'))||0);
  let sidebarHosts=$state<Record<string,HTMLElement|undefined>>({});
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
  const showSplit = $derived(!toolkit.current && layout.centre>=706 && !!app.split && !['graph', 'table', 'timeline', 'board', 'boards'].includes(app.view.name) && (app.view.name!=='map'||app.view.beside) && !(app.view.name === 'page' && app.view.id === app.split));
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
    untrack(()=>{returnPanes();tv.close();drawer.close()});
    untrack(resetDock);
    toolkit.creature=toolkit.editSlug=toolkit.shop=toolkit.encounter=undefined;

    toolkit.currencyTarget=undefined;
    toolkit.tableTarget=undefined;
    toolkit.templateFilter=undefined;
    toolkit.sidekick=false;
    toolkit.current = undefined;
  });
  // A one-shot is run from its Dashboard and one page, so the notes start out of the way.
  $effect(()=>{
    void app.worldPath;
    focus=app.kind==='oneshot';
  });
  let shortcuts: HTMLDialogElement;
  function onKey(e: KeyboardEvent) {
    if (needsWorld || onboarding || e.defaultPrevented || e.isComposing || app.playerView || app.gallery || naming.open || linking.open) return;
    if (shortcuts.open) return;
    const key = e.key.toLowerCase();
    const mod = e.ctrlKey || e.metaKey;
    // After a click in a floating window, Escape closes it even if nothing in it has the focus.
    if(floating.front&&e.target===document.body){
      if(key==='escape'&&!menu.open){e.preventDefault();floats.get(floating.front)?.()}
      return;
    }
    const search = mod && !e.shiftKey && !e.altKey && key==='p' || comboOf(e)===hotkeys().find(k=>k.id==='app:search')?.combo;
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

      else if(panel)leavePreparation();
      else dock.hidden=true;
      return;
    }
    const combo=comboOf(e);
    const action=combo&&hotkeys().find(k=>k.combo===combo);
    if(!action||(!mod&&(e.target as Element)?.closest?.('input, textarea, select, [contenteditable]')))return;
    e.preventDefault();
    run(action.id);
  }
  async function size(change:()=>Promise<void>){
    if(api.backend!=='sqlite')return app.notify('Use your browser’s zoom here.');
    await change();
    app.notify(`Size ${fit.size}%`+(fit.choice==='auto'?', chosen for this screen':''));
  }
  function run(id:string){
    const [kind,name]=id.split(/:(.*)/);
    if(kind==='view')app.go({name} as View);
    else if(kind==='tool'){drawer.close();toggleTool(tools.find(t=>t.name===name)!)}
    else if(kind==='module')community.commands().find(c=>c.key===id)?.run();
    else ({
      'app:search':()=>{app.paletteOpen=true},'app:settings':()=>app.go({name:'settings'}),'app:shortcuts':()=>shortcuts.showModal(),
      'note:new':()=>app.quickCreate(),'nav:back':()=>app.back(),'nav:forward':()=>app.forward(),
      'sidebar:left':toggleIndex,'sidebar:right':toggleDock,'sound:stop':()=>sound.stopAll(),
      'size:up':()=>size(()=>resize(1)),'size:down':()=>size(()=>resize(-1)),'size:auto':()=>size(()=>setSize('auto'))
    } as Record<string,()=>void>)[id]?.();
  }
</script>

<svelte:window bind:innerWidth={viewport}
  onkeydown={onKey}
  oncontextmenu={(e) => {
    // Places with a menu of their own have dealt with the click by now.
    pointMenu(e, () => needsWorld || onboarding || app.playerView || (e.target as Element)?.closest?.('.float') || !app.ready ? [] : anywhere());
  }}
/>

<dialog bind:this={shortcuts} class="keys">
  <h2 class="display">Keyboard shortcuts</h2>
  {#each hotkeys().filter(k=>k.combo) as k (k.id)}<p>{k.label} <kbd>{comboLabel(k.combo,isMac)}</kbd></p>{/each}
  <p>Switch note tabs <kbd>Ctrl + Tab</kbd></p>
  <p>Close note tab <kbd>Ctrl / Cmd + W</kbd></p>
  <p>Reopen closed tab <kbd>Ctrl / Cmd + Shift + T</kbd></p>
  <p>Open search result beside page <kbd>Shift + Enter</kbd></p>
  <p>Lock or unlock a note <kbd>Ctrl / ⌘ + E</kbd></p>
  <p>Return to page or dismiss panel <kbd>Esc</kbd></p>
  <p>Roll in Sidekick <kbd>Alt + R</kbd></p>
  <p>Move section <kbd>Alt + Shift + ↑ / ↓</kbd></p>
  <p>Fold or expand section <kbd>Ctrl / Cmd + Shift + .</kbd></p>
  {#if isMac}<p class="note">On a Mac, Alt is the Option (⌥) key.</p>{/if}
  <button class="btn" onclick={()=>{shortcuts.close();app.go({name:'settings',tab:'hotkeys'})}}>Change shortcuts</button>
  <button class="btn" onclick={() => shortcuts.close()}>Close</button>
</dialog>
{#if !needsWorld && !onboarding && !app.playerView}<LinkPreview />{/if}
<Backdrop image={app.settings.backdrop ?? ''} dim={onboarding || needsWorld ? 0.15 : 0.32} />

{#if !app.ready}
  <div class="loading display">Gamemaster</div>
{:else if needsWorld}
  <WorldPicker />
{:else if onboarding}
  <Onboarding />
{:else}
  <div class="shell" class:focus={!layout.left} style:--sidebar-width={layout.left+'px'} style:--dock-width={layout.right+'px'}>
    <div class="toolbar">
      <button class="glyph" title={hinted(!layout.left ? 'Show notes' : 'Hide notes','sidebar:left')} aria-expanded={!!layout.left} onclick={toggleIndex}>
        <Icon name="panel-left" size={17}/>
      </button>
      {#if focus&&app.kind==='oneshot'&&api.backend==='sqlite'}<button class="shelf" title="Bookshelf: open another campaign, adventure or one-shot" onclick={()=>app.closeWorld()}><Icon name="library" size={16}/>Bookshelf</button>{/if}
      <button class="glyph" title={hinted('Back','nav:back')} disabled={!app.history.length&&!panel} onclick={() => app.back()}><Icon name="arrow-left" size={16}/></button>
      <button class="glyph forward" title={hinted('Forward','nav:forward')} disabled={!app.forwardStack.length} onclick={()=>app.forward()}><Icon name="arrow-left" size={16}/></button>
      {#if app.moduleOn('history')}<button class="glyph" title="Note history" onclick={()=>app.noteHistory={}}><Icon name="history" size={16}/></button>{/if}
      {#if focus}
        <button class="glyph" title={hinted('Dashboard','view:home')} onclick={() => app.go({name:'home'})}><Icon name="house" size={16}/></button>
      {/if}
      <button class="search-notes" title={hinted('Search notes','app:search')} onclick={() => app.paletteOpen=true}>
        <Icon name="search" size={15}/><span>Search notes</span><kbd>{shortcut('app:search').replace(' + ',' ')}</kbd>
      </button>
      {#if updates.found}<button class="glyph" title="An update is ready" onclick={()=>updates.asking=true}><Icon name="arrow-down-to-line" size={15}/></button>{/if}
      {#if !panel}<ToolOptions module={moduleForView(app.view.name)} glyph/>{/if}
      <ToolsMenu/>
      <button class="glyph dock-toggle" aria-expanded={combatOpen} onclick={toggleDock}
        title={hinted((combatOpen?'Hide':'Show')+' right sidebar','sidebar:right')}><Icon name="panel-right" size={17}/></button>
      {#if !app.playerView&&toolOn('Sidekick')}
        <button class="sidekick-launcher" title={hinted('Sidekick · Right-click to roll again','tool:Sidekick')} aria-label="Sidekick"
          aria-expanded={toolkit.sidekick} aria-controls={toolkit.sidekick?'sidekick-widget':undefined}
          onclick={()=>toggleTool(sidekick)}
          oncontextmenu={e=>{e.preventDefault();app.sidekick.again++;toolkit.sidekick=true}}>
          <SidekickMascot/>
        </button>
      {/if}
    </div>
    {#if toolkit.sidekick && !app.playerView}
      <aside id="sidekick-widget" aria-label="Sidekick panel" class:wide={readLayout(app.settings[layoutKey]).wide}>
        <SidekickWidget close={()=>closeTool(sidekick)}/>
      </aside>
    {/if}
    <div class="side-wrap">
      <WindowPane id="notes" title="Notes"><Sidebar help={() => shortcuts.showModal()} /></WindowPane>
      <ResizeHandle edge="right" label="Resize notes sidebar" value={layout.left} min={minIndex} max={layout.maxLeft} change={sizeIndex} reset={()=>sizeIndex(0)}/>
    </div>
      <div class="combat-sidebar" hidden={!combatOpen}>
        <ResizeHandle edge="left" label="Resize right sidebar" value={layout.right} min={minCombat} max={layout.maxRight} change={sizeCombat} reset={()=>sizeCombat(0)}/>
        {#key app.worldPath}<CombatSidebar bind:hosts={sidebarHosts}/>{/key}
      </div>

    <div class="work" class:split={showSplit} style:--split-w={splitW?splitW+'px':'calc(50% - 3px)'}>
    <div class="pane-stack">
    {#if app.tabs.main.length||app.split||tabTools.length}
      <NoteTabs pane="main" includeSide={!showSplit}/>
    {/if}
    {#each preparation as tool (app.worldPath+'-'+tool.name)}
      <WindowPane id={tool.name} wide target={sidebarHosts[tool.name]} onpop={()=>{if(toolkit.current?.name===tool.name)leavePreparation()}} onreturn={()=>placeTool(tool)}>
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
      {#if app.cartography}
        <WindowPane id="cartography" title="Cartography" wide onpop={()=>app.popCartography()} onreturn={()=>app.dockCartography()}>
          {#if app.cartography?.name==='map'}
            {#key app.cartography.id}
              <MapScreen via={app.cartography.via} id={app.cartography.id} focus={app.cartography.pin} place={app.cartography.place}/>
            {/key}
          {:else if app.cartography?.name==='maps'}
            <div class="atlas-library"><MapsScreen place={app.cartography.place} list={app.cartography.list}/></div>
          {/if}
        </WindowPane>
      {/if}
      {#if app.view.name === 'home'}
        <CampaignDesk />
      {:else if app.view.name === 'page'}
        {#key app.view.id}
          <PageScreen id={app.view.id} edit={app.view.edit} />
        {/key}
      {:else if app.view.name === 'type'}
        {#key app.view}<TypeScreen id={app.view.id} initial={app.view.subtype} folder={app.view.folder} find={app.view.find} />{/key}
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
      {:else if app.view.name === 'quests'}
        <QuestJournal/>
      {:else if app.view.name === 'sidebar'}
        <SidebarScreen category={app.view.category} />
      {:else if app.view.name === 'timeline'}
        <TimelineScreen />
      {:else if app.view.name==='table'&&detached.vtt || (app.view.name==='maps'||app.view.name==='map')&&detached.cartography}
        {@const table=app.view.name==='table'}
        {@const pane=table?'vtt':'cartography'}
        <div class="vtt-away">
          <Icon name={table?'swords':'map'} size={26}/><h2>{table?'VTT':'Cartography'} is open in another window</h2>
          <button class="btn primary" onclick={()=>panes.get(pane)?.focus()}>Show window</button>
          <button class="btn" onclick={()=>panes.get(pane)?.toggle()}>Dock here</button>
        </div>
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

  {#each app.popped as note (app.worldPath+'-'+note.id)}<NoteWindow id={note.id} at={note.at}/>{/each}
  <TabGhost/>
  {#if initiative.setup==='app'}<InitiativeSetup/>{/if}
  {#if !wayfarer.open&&!initiative.setup&&!initiative.running&&initiative.unanswered.length}<PlayerArrivals/>{/if}
  {#if app.settingsOpen}<SettingsWindow/>{/if}
  {#if app.noteHistory}{#key app.noteHistory}<NoteHistory pageId={app.noteHistory.page}/>{/key}{/if}
  {#if app.paletteOpen}
    <CommandPalette />
  {/if}
  {#if app.playerView}
    {#key app.playerView}<PlayerView id={app.playerView} />{/key}
  {/if}
  {#if app.gallery?.quick}
    <QuickCreate />
  {:else if app.gallery}
    <FolderPicker request={app.gallery}/>
  {/if}
  {#if naming.open&&!naming.open.pane}{#key naming.open}<NameDialog request={naming.open}/>{/key}{/if}
  {#if linking.open&&!linking.open.pane}{#key linking.open}<LinkedNote request={linking.open}/>{/key}{/if}
{/if}

{#if updates.asking&&updates.found&&(needsWorld||app.ready)&&!onboarding&&!app.playerView&&!app.gallery&&!naming.open&&!linking.open}<UpdatePrompt/>{/if}
<ContextMenu />
<TvCardBar offset={layout.right}/>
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
  .combat-sidebar{grid-area:2/3;min-width:0;min-height:0;position:relative;background:var(--bg-raised);border-left:1px solid var(--line-strong)}
  .dock-toggle[aria-expanded=true]{color:var(--accent);background:var(--accent-soft)}
  .atlas-library{height:100%;overflow:auto;background:var(--bg-note)}
  .vtt-away{display:grid;justify-items:center;gap:14px;align-content:center;height:100%}
  .work{grid-area:2/2}
  .toolbar{grid-area:1/2/2/4}
  @media(max-width:739px){
    .combat-sidebar{position:fixed;inset:48px 0 0 auto;width:var(--dock-width);z-index:27;box-shadow:var(--shadow)}
    .shell{grid-template-columns:var(--sidebar-width) minmax(0,1fr) 0}
  }
  .focus .side-wrap { display:none; }
  .shelf{display:flex;align-items:center;gap:7px;height:34px;padding:0 10px;font:500 13px var(--font-ui);color:var(--ink-2);border-radius:var(--radius-sm)}
  .shelf:hover{color:var(--ink);background:var(--accent-soft)}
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
  /* The icon sits on the top edge, so the panel starts lower and lets it overflow. */
  #sidekick-widget {
    position:fixed;z-index:45;top:78px;right:12px;
    width:min(410px,calc(100vw - 24px));max-height:calc(100dvh - 90px);
    display:flex;flex-direction:column;color:var(--ink);background:var(--bg-raised);
    border:1px solid var(--line-strong);border-radius:max(var(--radius),6px);box-shadow:var(--shadow);
  }
  #sidekick-widget.wide{width:min(560px,calc(100vw - 24px))}
  @media(prefers-reduced-motion:no-preference){
    #sidekick-widget{animation:unfold .1s ease-out;transform-origin:top right}
    @keyframes unfold{from{opacity:.5;transform:translateY(-4px) scale(.98)}}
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
    animation: fade-in 0.14s ease-out;
  }
  .toast.error {
    border-color: color-mix(in srgb, var(--danger) 50%, transparent);
    color: var(--danger);
  }
  .forward :global(svg){transform:rotate(180deg)}
</style>
