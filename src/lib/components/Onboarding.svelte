<script lang="ts">
  // Starting a book: what it is, its setting and its name. From the shelf (`cancel` is
  // set) this also makes its folder; otherwise it finishes the world that is already open.
  import { app } from '../store.svelte';
  import { api } from '../api';
  import { GENRES } from '../seed';
  import { besideOthers, joinPath, KINDS, safeFolder, type Kind, type Leather } from '../books';
  import BookCover from './BookCover.svelte';
  import Icon from './Icon.svelte';

  let { genre = $bindable('Fantasy'), cancel }: { genre?: string; cancel?: () => void } = $props();

  const COVERS: Record<Kind, [Leather, string]> = { campaign: ['umber', 'sierra'], adventure: ['forest', 'pine-forest'], oneshot: ['oxblood', 'departure'] };
  let step = $state(0);
  let kind = $state<Kind>('campaign');
  let name = $state('');
  let busy = $state(false);
  let error = $state('');
  let parent = $state(besideOthers(app.device.recent));
  let nameInput: HTMLInputElement | undefined = $state();
  const folder = $derived(parent && name.trim() ? joinPath(parent, safeFolder(name)) : '');

  $effect(() => {
    if (step === 2) nameInput?.focus();
  });

  async function choose() {
    parent = (await api.pickFolder('Choose where to keep your books')) ?? parent;
  }
  async function finish() {
    if (!name.trim() || busy) return;
    busy = true;
    error = '';
    try {
      if (cancel) {
        if (!parent) await choose();
        if (!folder) return;
        await app.openWorld(folder, true);
      }
      await app.createWorld({ name: name.trim(), genre, kind });
      app.go({ name: 'home' });
    } catch (e) {
      error = /already holds/.test(String(e)) ? 'There is already a book in that folder. Choose another name.' : `Couldn't start this book. (${e})`;
    } finally {
      busy = false;
    }
  }
  function back() {
    error = '';
    if (step) step--;
    else cancel?.();
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') return back();
    // Enter on a button presses that button.
    if (e.key !== 'Enter' || (e.target as HTMLElement).closest?.('button')) return;
    if (step < 2) step++;
    else void finish();
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="onboard">
  <div class="brand"><img src="/wayfarer-logo.png" alt="" width="36" height="36" /> Gamemaster</div>
  <section>
    {#if step === 0}
      <h1>What are you starting?</h1>
      <div class="kinds">
        {#each KINDS as k}
          <button aria-pressed={kind === k.id} onclick={() => (kind = k.id)} ondblclick={() => step++}>
            <span class="stand"><BookCover title="" kind={k.id} leather={COVERS[k.id][0]} picture={'/art/' + COVERS[k.id][1] + '.jpg'} note=" " /></span>
            <b>{k.name}</b><small>{k.text}</small>
          </button>
        {/each}
      </div>
      <p>You can change this later in Settings.</p>
    {:else if step === 1}
      <h1>What is the setting?</h1>
      <div class="chips">
        {#each GENRES as g}
          <button class="chip" class:on={genre === g} aria-pressed={genre === g} onclick={() => (genre = g)}>{g}</button>
        {/each}
      </div>
    {:else}
      <h1>What is it called?</h1>
      <input bind:this={nameInput} class="input" aria-label="Name" bind:value={name} maxlength="60" spellcheck="false" />
      {#if cancel && parent}
        <p class="where">{#if folder}Saved in {folder}{:else}Saved in its own folder in {parent}{/if} <button onclick={choose}>Change</button></p>
      {/if}
      {#if error}<p class="error" role="alert">{error}</p>{/if}
    {/if}
    <div class="nav">
      {#if step > 0 || cancel}<button class="btn" onclick={back}>{step ? 'Back' : 'Cancel'}</button>{/if}
      {#if step < 2}<button class="btn primary" onclick={() => step++}>Continue</button>
      {:else}<button class="btn primary" disabled={!name.trim() || busy} onclick={finish}><Icon name="book-open" size={15} /> Start</button>{/if}
    </div>
  </section>
</div>

<style>
  .onboard{position:relative;z-index:1;height:100%;overflow-y:auto;display:flex;flex-direction:column;padding:22px clamp(20px,4vw,64px)}
  .brand{display:flex;gap:9px;align-items:center;font:600 22px var(--font-display);color:var(--ink)}
  section{margin:auto;display:flex;flex-direction:column;align-items:center;gap:22px;padding:24px 0;text-align:center}
  h1{margin:0;font:600 36px/1.1 var(--font-display);color:var(--ink)}
  p{margin:0;color:var(--ink-2);font-size:13px}
  .kinds{display:flex;flex-wrap:wrap;justify-content:center;gap:14px}
  .kinds button{display:flex;flex-direction:column;align-items:center;width:236px;padding:20px 16px 16px;border:1px solid transparent}
  .kinds button:hover{background:var(--accent-soft)}
  .kinds button[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft)}
  .stand{display:flex;align-items:flex-end;height:252px;margin-bottom:14px}
  b{font:600 19px/1.2 var(--font-display);color:var(--ink)}
  small{margin-top:4px;font-size:12.5px;line-height:1.45;color:var(--ink-2)}
  .chips{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;max-width:620px}
  .input{height:auto;width:min(520px,80vw);padding:10px 14px;text-align:center;font:600 30px/1.2 var(--font-display)}
  .where{overflow-wrap:anywhere;max-width:620px}
  .where button{color:var(--link);text-decoration:underline;text-underline-offset:3px}
  .error{color:var(--danger)}
  .nav{display:flex;gap:10px}
</style>
