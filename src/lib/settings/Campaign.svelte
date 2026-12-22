<script lang="ts">
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {compendium} from '../tools/compendium.svelte';
  import {library} from '../tools/library.svelte';
  import {GENRES} from '../seed';
  import Icon from '../components/Icon.svelte';
  import Row from './Row.svelte';
  import Switch from './Switch.svelte';

  async function chooseLibrary() {
    const p = await api.pickFolder('Choose your shared assets folder');
    if (p) {
      app.device = await api.setLibrary(p);
      void compendium.load(true);
      await library.load(true);
    }
  }
</script>

      <h2>Campaign</h2>
      <label class="field"><span>Name</span><input class="input" value={app.settings.name ?? ''} onchange={(e) => app.setSetting('name', e.currentTarget.value)} /></label>
      <div class="field">
        <span>Setting</span>
        <div class="chips">
          {#each GENRES as g}<button class="chip" class:on={app.settings.genre === g} onclick={() => app.setSetting('genre', g)}>{g}</button>{/each}
        </div>
      </div>
      <Row label="Show DM secrets on pages" hint="Turn off when players can see your screen. Clicking into a hidden secret to edit it still shows its text, so lock the note too.">
        <Switch on={app.settings.showSecrets !== false} label="Show DM secrets on pages" change={on=>app.setSetting('showSecrets',on)}/>
      </Row>
      <div class="field">
        <span>Campaign folder</span>
        <div class="path">{api.backend === 'sqlite' ? app.worldPath : 'Browser preview'}</div>
        {#if api.backend === 'sqlite'}
          <div class="row"><button class="btn" onclick={() => app.closeWorld()}><Icon name="folder" size={14} /> Switch world</button></div>
          <p class="muted small">Keep the whole folder together when moving it. Daily database backups are kept for 14 days.</p>
        {/if}
      </div>
      <div class="field">
        <span>Shared assets folder</span>
        <div class="path">{app.device.library ?? 'Not set'}</div>
        <div class="row"><button class="btn" onclick={chooseLibrary} disabled={api.backend !== 'sqlite'}><Icon name="folder" size={14} /> Choose folder</button></div>
        <p class="muted small">Choose the folder containing compendium.json.gz, music, artwork and rules. All campaigns can use these assets.</p>
      </div>

<style>
  .chips{display:flex;flex-wrap:wrap;gap:6px}
  .row {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-top: 8px;
  }
  .small {
    font-size: 12px;
    margin-left: auto;
  }
  .path {
    font-family: ui-monospace, Menlo, monospace;
    font-size: 12.5px;
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    background: var(--bg-embed);
    color: var(--ink-2);
    overflow-wrap: anywhere;
  }
</style>
