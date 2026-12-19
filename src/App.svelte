<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from './lib/store.svelte';
  import { api } from './lib/api';
  import Backdrop from './lib/components/Backdrop.svelte';
  import Onboarding from './lib/components/Onboarding.svelte';
  import WorldPicker from './lib/components/WorldPicker.svelte';
  import Sidebar from './lib/components/Sidebar.svelte';
  import Home from './lib/components/Home.svelte';
  import PageScreen from './lib/components/PageScreen.svelte';
  import TypeScreen from './lib/components/TypeScreen.svelte';
  import WebsScreen from './lib/webs/WebsScreen.svelte';
  import SettingsScreen from './lib/components/SettingsScreen.svelte';
  import CommandPalette from './lib/components/CommandPalette.svelte';
  import PlayerView from './lib/components/PlayerView.svelte';
  import ContextMenu from './lib/components/ContextMenu.svelte';
  import Sidekick from './lib/tools/Sidekick.svelte';
  import Drawer from './lib/tools/Drawer.svelte';
  import { applyPalette } from './lib/palettes';
  import TemplateGallery from './lib/components/TemplateGallery.svelte';
  import Icon from './lib/components/Icon.svelte';
  import TableScreen from './modules/vtt/TableScreen.svelte';
  import TimelineScreen from './lib/calendar-ui/TimelineScreen.svelte';
  import BoardsScreen from './lib/board/BoardsScreen.svelte';
  import BoardScreen from './lib/board/BoardScreen.svelte';
  import MapsScreen from './lib/maps/MapsScreen.svelte';
  import MapScreen from './lib/maps/MapScreen.svelte';

  let onboardGenre = $state('Fantasy');
  $effect(() => applyPalette(app.settings.palette as string | undefined, app.settings.corners as string | undefined, app.settings.pageStyle === 'codex' || app.settings.pageStyle === 'parchment'));

  onMount(() => {
    app.init();
  });

  const needsWorld = $derived(api.backend === 'sqlite' && !app.worldPath);
  const onboarding = $derived(!needsWorld && !app.settings.onboarded);
  const genre = $derived(onboarding ? onboardGenre : (app.settings.genre ?? 'Fantasy'));

  const RAIL = [
    { view: 'home', icon: 'house', label: 'Home' },
    { view: 'boards', icon: 'shapes', label: 'Boards' },
    { view: 'maps', icon: 'map', label: 'Maps' },
    { view: 'timeline', icon: 'chart-gantt', label: 'Timeline' },
    { view: 'graph', icon: 'network', label: 'Webs' },
    { view: 'sidekick', icon: 'list-ordered', label: 'DM Sidekick' },
    { view: 'table', icon: 'swords', label: 'Table' },
  ] as const;

  // Split view: a second page on the right, resizable, width kept per device.
  const showSplit = $derived(!!app.split && !['graph', 'table', 'sidekick', 'timeline', 'settings', 'board', 'boards', 'map'].includes(app.view.name) && !(app.view.name === 'page' && app.view.id === app.split));
  let splitW = $state(Number(localStorage.getItem('lair-split-w')) || 620);
  function startResize(e: PointerEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = splitW;
    const move = (ev: PointerEvent) => (splitW = Math.max(380, Math.min(window.innerWidth - 700, startW - (ev.clientX - startX))));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      localStorage.setItem('lair-split-w', String(splitW));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function onKey(e: KeyboardEvent) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (!needsWorld && !onboarding) app.paletteOpen = !app.paletteOpen;
    }
    if (e.altKey && e.key === 'ArrowLeft') app.back();
  }
</script>

<svelte:window
  onkeydown={onKey}
  oncontextmenu={(e) => {
    // Our own menus handle right-clicks; keep the system menu only for text boxes (spelling, paste).
    const t = e.target as HTMLElement;
    if (!e.defaultPrevented && !t.closest('input, textarea, select')) e.preventDefault();
  }}
/>

<Backdrop {genre} image={app.settings.backdrop ?? ''} dim={onboarding || needsWorld ? 0.15 : 0.32} />

{#if !app.ready}
  <div class="loading display">Lair</div>
{:else if needsWorld}
  <WorldPicker />
{:else if onboarding}
  <Onboarding bind:genre={onboardGenre} />
{:else}
  <div class="shell">
    <nav class="rail">
      {#each RAIL as r}
        <button class="rail-btn" class:on={app.view.name === r.view || (r.view === 'boards' && app.view.name === 'board') || (r.view === 'maps' && app.view.name === 'map')} title={r.label} onclick={() => app.go({ name: r.view })}>
          <Icon name={r.icon} size={18} />
        </button>
      {/each}
      <button class="rail-btn" title="Search (Ctrl K)" onclick={() => (app.paletteOpen = true)}><Icon name="search" size={18} /></button>
      <div class="spacer"></div>
      <button class="rail-btn" class:on={app.view.name === 'settings'} title="Settings" onclick={() => app.go({ name: 'settings' })}>
        <Icon name="settings" size={18} />
      </button>
    </nav>

    <div class="side-wrap">
      <Sidebar />
    </div>

    <div class="work" class:split={showSplit} style:--split-w={`${splitW}px`}>
    <main class="main" class:full={app.view.name === 'home' || app.view.name === 'graph' || app.view.name === 'table' || app.view.name === 'board' || app.view.name === 'map'}>
      {#if app.history.length && app.view.name !== 'home' && app.view.name !== 'graph' && app.view.name !== 'table' && app.view.name !== 'board' && app.view.name !== 'map'}
        <button class="back-btn" title="Back (Alt+Left)" onclick={() => app.back()}><Icon name="arrow-left" size={16} /></button>
      {/if}
      {#if app.view.name === 'home'}
        <Home />
      {:else if app.view.name === 'page'}
        {#key app.view.id}
          <PageScreen id={app.view.id} edit={app.view.edit} />
        {/key}
      {:else if app.view.name === 'type'}
        {#key app.view.id}
          <TypeScreen id={app.view.id} />
        {/key}
      {:else if app.view.name === 'graph'}
        <WebsScreen />
      {:else if app.view.name === 'boards'}
        <BoardsScreen />
      {:else if app.view.name === 'board'}
        {#key app.view.id}
          <BoardScreen id={app.view.id} />
        {/key}
      {:else if app.view.name === 'maps'}
        <MapsScreen />
      {:else if app.view.name === 'map'}
        {#key app.view.id}
          <MapScreen id={app.view.id} />
        {/key}
      {:else if app.view.name === 'timeline'}
        <TimelineScreen />
      {:else if app.view.name === 'sidekick'}
        <Sidekick />
      {:else if app.view.name === 'table'}
        <TableScreen />
      {:else if app.view.name === 'settings'}
        <SettingsScreen tab={app.view.tab} />
      {/if}
    </main>
    {#if showSplit}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="divider" onpointerdown={startResize} title="Drag to resize"></div>
      <aside class="split-pane">
        {#key app.split}
          <PageScreen id={app.split!} secondary />
        {/key}
      </aside>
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
    <TemplateGallery />
  {/if}
{/if}

<ContextMenu />
<Drawer />

{#if app.toast}
  <div class="toast glass" class:error={app.toast.kind === 'error'}>{app.toast.text}</div>
{/if}

<style>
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
    position: relative;
    z-index: 1;
    height: 100%;
    display: grid;
    grid-template-columns: 56px 264px 1fr;
  }
  .rail {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 14px 0;
    background: var(--bg-app);
    border-right: 1px solid var(--line);
  }
  .rail-btn {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 6px;
    color: var(--ink-3);
    transition: all 0.15s;
  }
  .rail-btn:hover {
    color: var(--ink);
    background: color-mix(in srgb, var(--ink) 6%, transparent);
  }
  .rail-btn.on {
    color: var(--lantern);
    background: color-mix(in srgb, var(--accent) 10%, transparent);
  }
  .spacer {
    flex: 1;
  }
  .side-wrap {
    display: flex;
    min-height: 0;
    background: var(--bg-raised);
    border-right: 1px solid var(--line);
  }
  .side-wrap > :global(*) {
    flex: 1;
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
    grid-template-columns: minmax(0, 1fr) 6px var(--split-w);
  }
  .divider {
    cursor: col-resize;
    background: var(--line);
    transition: background 0.15s;
  }
  .divider:hover {
    background: var(--accent-soft);
  }
  .split-pane {
    min-width: 0;
    overflow-y: auto;
    padding-top: 14px;
    background: rgba(0, 0, 0, 0.12);
  }
  .main {
    position: relative;
    min-width: 0;
    overflow-y: auto;
  }
  .main.full {
    overflow: hidden;
  }
  .back-btn {
    position: sticky;
    top: 14px;
    left: 14px;
    z-index: 5;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    margin: 14px 0 -46px 14px;
    border-radius: 9px;
    color: var(--ink-2);
    background: color-mix(in srgb, var(--bg-app) 50%, transparent);
    border: 1px solid var(--line);
  }
  .back-btn:hover {
    color: var(--ink);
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
</style>
