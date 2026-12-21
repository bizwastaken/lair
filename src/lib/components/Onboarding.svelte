<script lang="ts">
  import { app } from '../store.svelte';
  import { GENRES, PURPOSES } from '../seed';
  import Icon from './Icon.svelte';

  let { genre = $bindable('Fantasy') }: { genre?: string } = $props();

  let step = $state(0);
  let purpose = $state(PURPOSES[0]);
  let name = $state('');
  let busy = $state(false);
  let nameInput: HTMLInputElement | undefined = $state();

  $effect(() => {
    if (step === 2) setTimeout(() => nameInput?.focus(), 350);
  });

  async function finish() {
    if (!name.trim() || busy) return;
    busy = true;
    await app.createWorld({ name: name.trim(), genre, purpose });
    app.go({ name: 'home' });
  }

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Enter') return;
    if (step < 2) step++;
    else finish();
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="onboard">
  <div class="brand display"><img src="/wayfarer-logo.png" alt="" width="36" height="36" /> Gamemaster</div>

  {#key step}
    <section class="step fade-in">
      {#if step === 0}
        <h1>What is the setting of your world?</h1>
        <div class="chips">
          {#each GENRES as g}
            <button class="chip" class:on={genre === g} onclick={() => (genre = g)}>{g}</button>
          {/each}
        </div>
      {:else if step === 1}
        <h1>What's this world for?</h1>
        <div class="chips narrow">
          {#each PURPOSES as p}
            <button class="chip" class:on={purpose === p} onclick={() => (purpose = p)}>{p}</button>
          {/each}
        </div>
      {:else}
        <h1 class="sr">Name your world</h1>
        <input
          bind:this={nameInput}
          class="name-input display"
          placeholder="Name your world"
          bind:value={name}
          maxlength="60"
          spellcheck="false"
        />
      {/if}

      <div class="nav">
        {#if step > 0}
          <button class="btn ghost" onclick={() => step--}>Back</button>
        {/if}
        {#if step < 2}
          <button class="btn primary" onclick={() => step++}>Continue</button>
        {:else}
          <button class="btn primary" disabled={!name.trim() || busy} onclick={finish}>
            <Icon name="sparkles" size={14} /> Create world
          </button>
        {/if}
      </div>
    </section>
  {/key}

  <div class="dots-nav">
    {#each [0, 1, 2] as i}
      <span class:on={i === step}></span>
    {/each}
  </div>
</div>

<style>
  .onboard {
    position: relative;
    z-index: 1;
    height: 100%;
    display: grid;
    place-items: center;
  }
  .brand {
    position: absolute;
    top: 22px;
    left: 26px;
    font-size: 22px;
    display:flex;
    gap:9px;
    align-items:center;
    font-weight:600;
    color: var(--ink-2);
  }
  .step {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 22px;
    max-width: 640px;
    padding: 24px;
    text-align: center;
  }
  h1 {
    margin: 0;
    font-size: 34px;
    font-weight: 500;
    color: #f4efe2;
    text-shadow: 0 2px 30px rgba(0, 0, 0, 0.5);
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }
  .chips.narrow {
    max-width: 480px;
  }
  .name-input {
    width: min(520px, 80vw);
    background: none;
    border: 0;
    outline: none;
    text-align: center;
    font-size: 44px;
    color: #f7f2e4;
    caret-color: var(--accent);
    text-shadow: 0 2px 30px rgba(0, 0, 0, 0.5);
  }
  .name-input::placeholder {
    color: color-mix(in srgb, var(--ink) 35%, transparent);
  }
  .nav {
    display: flex;
    gap: 10px;
    margin-top: 4px;
  }
  .ghost {
    background: none;
    border-color: transparent;
  }
  .dots-nav {
    position: absolute;
    bottom: 34px;
    display: flex;
    gap: 7px;
  }
  .dots-nav span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--ink-4);
    transition: all 0.3s;
  }
  .dots-nav span.on {
    width: 20px;
    border-radius: 4px;
    background: var(--ink-2);
  }
</style>
