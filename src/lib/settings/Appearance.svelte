<script lang="ts">
  import {app} from '../store.svelte';
  import {pickImage} from '../image';
  import Icon from '../components/Icon.svelte';
  import StyleSettings from '../components/StyleSettings.svelte';

  async function setCampaignBanner() {
    const world = app.worldPath;
    const url = await pickImage(2400);
    if (url && world === app.worldPath) await app.setSetting("banner", url);
  }

  async function setBackdrop() {
    const url = await pickImage(2400);
    if (url) await app.setSetting('backdrop', url);
  }
</script>

      <StyleSettings>
      <div class="field">
        <span>Campaign banner</span>
        <div class="row">
          <button class="btn primary" onclick={setCampaignBanner}><Icon name="image" size={14} /> {app.settings.banner ? "Change banner" : "Choose banner"}</button>
          {#if app.settings.banner}<button class="btn" onclick={() => app.setSetting("banner", "")}>Restore paintings</button>{/if}
        </div>
      </div>
      <div class="field">
        <span>Backdrop</span>
        <div class="backdrop-preview" style:background-image={app.settings.backdrop ? `url("${app.settings.backdrop}")` : undefined}>
          {#if !app.settings.backdrop}<span class="muted">Default background for {app.settings.genre ?? 'Fantasy'}</span>{/if}
        </div>
        <div class="row">
          <button class="btn primary" onclick={setBackdrop}><Icon name="image" size={14} /> Choose image</button>
          {#if app.settings.backdrop}<button class="btn" onclick={() => app.setSetting('backdrop', '')}>Use built-in</button>{/if}
        </div>
      </div>
      </StyleSettings>

<style>
  .row {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-top: 8px;
  }
  .backdrop-preview {
    height: 160px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--line);
    background: var(--bg-embed) center / cover;
    display: grid;
    place-items: center;
  }
</style>
