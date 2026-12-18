<script lang="ts">
  // Shown on the desktop when no world is open: pick a world folder (for example on a USB).
  import { app } from '../store.svelte';
  import { api } from '../api';
  import Icon from './Icon.svelte';

  let error = $state('');

  async function choose() {
    const folder = await api.pickFolder('Choose or create a world folder');
    if (folder) await open(folder);
  }

  async function open(folder: string) {
    error = '';
    try {
      await app.openWorld(folder);
    } catch (e) {
      error = `Couldn't open ${folder}. Is the drive plugged in? (${e})`;
    }
  }

  const name = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p;
</script>

<div class="picker fade-in">
  <div class="brand display">Lair</div>
  <h1>Open your world</h1>
  <p class="muted">A world is a folder. Keep it on your USB and open the same folder on any computer.</p>

  <button class="btn primary big" onclick={choose}><Icon name="folder" size={16} /> Choose a world folder</button>
  <p class="hint muted">Pick an empty folder to start a new world.</p>

  {#if error}<p class="error">{error}</p>{/if}

  {#if app.device.recent.length}
    <div class="recent glass">
      <div class="label">Recent on this computer</div>
      {#each app.device.recent as r}
        <button class="row" onclick={() => open(r)}>
          <span class="display nm">{name(r)}</span>
          <span class="path">{r}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .picker {
    position: relative;
    z-index: 1;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    text-align: center;
    padding: 24px;
  }
  .brand {
    position: absolute;
    top: 22px;
    left: 26px;
    font-size: 22px;
    letter-spacing: 0.06em;
    color: var(--ink-2);
  }
  h1 {
    margin: 0;
    font-size: 40px;
    font-weight: 500;
  }
  p {
    margin: 0 0 12px;
  }
  .big {
    height: 40px;
    padding: 0 20px;
    font-size: 14px;
  }
  .hint {
    font-size: 12px;
  }
  .error {
    color: var(--danger);
  }
  .recent {
    margin-top: 18px;
    width: min(480px, 90vw);
    padding: 12px;
    text-align: left;
  }
  .label {
    padding: 2px 6px 8px;
  }
  .row {
    display: flex;
    flex-direction: column;
    width: 100%;
    padding: 8px 8px;
    border-radius: 8px;
    text-align: left;
  }
  .row:hover {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .nm {
    font-size: 18px;
  }
  .path {
    font-size: 11.5px;
    color: var(--ink-3);
  }
</style>
