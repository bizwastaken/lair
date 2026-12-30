<script lang="ts">
  import Painting from "../components/Painting.svelte";
  // All boards in the world.
  import { app } from '../store.svelte';
  import { api } from '../api';
  import { askName } from '../naming.svelte';
  import type { BoardSummary } from '../types';
  import Icon from '../components/Icon.svelte';
  import { showMenu } from '../contextmenu.svelte';

  let boards = $state<BoardSummary[]>([]);
  let confirm = $state<string | null>(null);
  async function load() {
    boards = await api.listBoards();
  }
  load();

  async function create() {
    const name = await askName({ kind: 'Board', icon: 'shapes' });
    if (!name) return;
    const b = await api.saveBoard({ name });
    app.go({ name: 'board', id: b.id });
  }
  async function duplicate(id: string) {
    const b = await api.getBoard(id);
    if (!b) return;
    await api.saveBoard({ name: b.name + ' copy', data: b.data });
    load();
  }
  const options = (e: MouseEvent, b: BoardSummary) => showMenu(e, [
    { head: b.name, icon: 'shapes', hint: b.nodes + ' cards' },
    { label: 'Open', icon: 'shapes', run: () => app.go({ name: 'board', id: b.id }) },
    { label: 'Duplicate', icon: 'copy', run: () => duplicate(b.id) },
    { sep: true },
    { label: 'Delete board', icon: 'trash-2', danger: true, confirm: true, run: () => del(b.id) },
  ]);
  async function del(id: string) {
    await api.deleteBoard(id);
    confirm = null;
    load();
  }
  const ago = (t: number) => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
  };
</script>

<div class="boards fade-in" class:painted={app.paintings}>
  <header class:page-banner={app.paintings} class:lap={app.paintings}>
    {#if app.paintings}<Painting scope="boards" painting="architects-dream"/>{/if}
    <div>
      <h1 class="display" class:painted-title={app.paintings}>Boards</h1>
    </div>
    {#if boards.length}<button class="btn primary" onclick={create}><Icon name="plus" size={14} /> New board</button>{/if}
  </header>
  <div class="grid">
    {#if !boards.length}<button class="tile new" onclick={create}>
      <Icon name="plus" size={22} stroke={1.4} />
      <span>New board</span>
    </button>{/if}
    {#each boards as b (b.id)}
      <div class="tile" role="group" aria-label={b.name} oncontextmenu={(e) => options(e, b)}>
        <button class="open" onclick={() => app.go({ name: 'board', id: b.id })}>
          <div class="dots"><Icon name="shapes" size={26} stroke={1.3} /></div>
          <div class="meta">
            <strong class="display">{b.name}</strong>
            <span class="muted">{b.nodes} cards · {ago(b.updated)}</span>
          </div>
        </button>
        {#if confirm === b.id}
          <div class="confirm"><button class="btn small" onclick={() => (confirm = null)}>Keep</button><button class="btn small danger" onclick={() => del(b.id)}>Delete</button></div>
        {:else}
          <button class="del btn icon small ghost" title="Delete board" onclick={() => (confirm = b.id)}><Icon name="trash-2" size={13} /></button>
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .boards {
    max-width: 1180px;
    margin: 0 auto;
    padding: 40px 40px 60px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 20px;
    margin-bottom: 22px;
  }
  h1 {
    font-size: 40px;
    margin: 0;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 14px;
  }
  .tile {
    position: relative;
    border-radius: 6px;
    border: 1px solid var(--line);
    overflow: hidden;
    background: var(--bg-app);
    min-height: 180px;
    display: flex;
    flex-direction: column;
  }
  .tile:hover {
    border-color: var(--line-strong);
  }
  .tile.new {
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: var(--ink-3);
    border-style: dashed;
    background: transparent;
  }
  .open {
    flex: 1;
    display: flex;
    flex-direction: column;
    text-align: left;
    color: var(--ink);
  }
  .dots {
    flex: 1;
    display: grid;
    place-items: center;
    color: var(--ink-3);
    background-image: radial-gradient(circle, rgba(255, 255, 255, 0.18) 1px, transparent 1.3px);
    background-size: 16px 16px;
  }
  .meta {
    padding: 10px 14px 12px;
    display: flex;
    flex-direction: column;
    background: color-mix(in srgb, var(--bg-app) 90%, transparent);
    border-top: 1px solid var(--line);
  }
  .meta strong {
    font-size: 19px;
  }
  .meta .muted {
    font-size: 12px;
  }
  .del {
    position: absolute;
    top: 6px;
    right: 6px;
  }
  .confirm {
    position: absolute;
    top: 6px;
    right: 6px;
    display: flex;
    gap: 4px;
  }
  .painted{--side:max(clamp(14px,2.4cqw,40px),calc(50cqw - 620px));container-type:inline-size;max-width:none;padding:0 0 60px}
  .painted .page-banner{justify-content:space-between}
  .painted .grid{padding:0 var(--side)}
  .painted .tile{background:var(--bg-raised);box-shadow:var(--paper-shadow)}
</style>
