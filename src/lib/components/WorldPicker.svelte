<script lang="ts">
  // The bookshelf, shown on the desktop when no world is open. Every campaign, mini
  // adventure and one-shot this device knows is a book on it.
  import { app } from '../store.svelte';
  import { api } from '../api';
  import { coverOf, KINDS, kindOf, leatherOf, titleOf, type Book } from '../books';
  import { coverDesign } from '../coverDesign';
  import { showMenu } from '../contextmenu.svelte';
  import BookCover from './BookCover.svelte';
  import Icon from './Icon.svelte';
  import Onboarding from './Onboarding.svelte';

  let error = $state('');
  let making = $state(false);
  let books = $state.raw<Book[]>([]);
  let loaded = $state(false);

  async function load() {
    try { books = await api.shelf(); }
    // The names are still known when the worlds themselves can't be read.
    catch { books = app.device.recent.map((folder) => ({ folder, found: true, settings: {} })); }
    loaded = true;
  }
  void load();

  async function open(folder: string, cover = false) {
    error = '';
    try {
      await app.openWorld(folder);
      if (cover) app.go({ name: 'settings', tab: 'campaign' });
    } catch (e) {
      error = `Couldn't open ${folder}. Check that the folder is available. (${e})`;
      void load();
    }
  }
  async function find() {
    const folder = await api.pickFolder('Choose a folder containing world.lair');
    if (folder) await open(folder);
  }
  async function takeOff(folder: string) {
    app.device = await api.forgetWorld(folder);
    await load();
  }
  const menu = (e: MouseEvent, b: Book) => showMenu(e, [
    { head: titleOf(b), icon: 'book-open' },
    { label: 'Open', icon: 'book-open', disabled: !b.found, run: () => open(b.folder) },
    { label: 'Change the cover', icon: 'image', disabled: !b.found, run: () => open(b.folder, true) },
    { sep: true },
    { label: 'Take off the shelf', hint: 'Keeps the files', icon: 'x', run: () => takeOff(b.folder) },
  ]);
  const asset = (b: Book) => (rel: string) => api.assetUrl(b.folder, rel);
</script>

{#if making}
  <Onboarding cancel={() => (making = false)} />
{:else}
  <div class="room">
    <header>
      <div class="brand"><img src="/wayfarer-logo.png" alt="" width="36" height="36" /> Gamemaster</div>
      <div class="actions">
        <button class="btn" onclick={find}><Icon name="folder" size={15} /> Open folder</button>
        <button class="btn primary" onclick={() => (making = true)}><Icon name="plus" size={15} /> New book</button>
      </div>
    </header>
    {#if error}<p class="error" role="alert">{error}</p>{/if}

    {#if books.length}
      <div class="shelf">
        {#each books as b (b.folder)}
          {@const title = titleOf(b)}
          <button class="place" class:away={!b.found} title={b.folder} aria-label={'Open ' + title + ', ' + KINDS.find((k) => k.id === kindOf(b.settings))!.name}
            onclick={() => open(b.folder)} oncontextmenu={(e) => menu(e, b)}>
            <BookCover {title} kind={kindOf(b.settings)} leather={leatherOf(b.settings, title)} picture={coverOf(b.settings, title, asset(b))} design={coverDesign(b.settings.coverText)} note={b.found ? '' : 'Not connected'} />
          </button>
        {/each}
      </div>
    {:else if loaded}
      <div class="empty">
        <h1>Your shelf is empty</h1>
        <p>Start a new book for a campaign, a mini adventure or a one-shot. If you already have one, open the folder that contains its world.lair.</p>
      </div>
    {/if}
  </div>
{/if}

<style>
  .room{position:relative;z-index:1;height:100%;overflow-y:auto;padding:22px clamp(20px,4vw,64px) 48px}
  header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px 24px}
  .brand{display:flex;gap:9px;align-items:center;font:600 22px var(--font-display);color:var(--ink)}
  .actions{display:flex;gap:10px}
  .error{margin:18px 0 0;color:var(--danger)}
  /* Every row is the same height, so the boards can be drawn behind the books. */
  .shelf{--row:296px;--board:11px;display:grid;grid-template-columns:repeat(auto-fill,minmax(214px,1fr));grid-auto-rows:calc(var(--row) + var(--board));margin-top:18px;background:repeating-linear-gradient(transparent 0 var(--row),var(--binding) var(--row) calc(var(--row) + var(--board)))}
  .place{display:flex;align-items:flex-end;justify-content:center;padding-bottom:var(--board)}
  .place :global(.book){transition:transform .16s}
  .place:hover :global(.book){transform:translateY(-6px)}
  .place:focus-visible{outline:none}
  .place:focus-visible :global(.cover){outline:3px solid var(--accent);outline-offset:2px}
  .away :global(.book){opacity:.5}
  .empty{max-width:520px;margin:22vh auto 0;text-align:center;color:var(--ink-2)}
  h1{margin:0 0 10px;font:600 34px/1.1 var(--font-display);color:var(--ink)}
</style>
