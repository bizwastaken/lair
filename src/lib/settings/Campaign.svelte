<script lang="ts">
  import {app} from '../store.svelte';
  import {api,type ImportReport} from '../api';
  import {compendium} from '../tools/compendium.svelte';
  import {library} from '../tools/library.svelte';
  import {GENRES} from '../seed';
  import {fmtLong} from '../calendar';
  import Icon from '../components/Icon.svelte';
  import Row from './Row.svelte';
  import Switch from './Switch.svelte';

  let importing = $state(false);
  let report = $state<ImportReport | null>(null);
  async function importVault() {
    const vault = await api.pickFolder('Choose your Obsidian vault folder');
    if (!vault) return;
    importing = true;
    report = null;
    try {
      report = await api.importObsidian(vault);
      app.device = await api.deviceConfig();
      void compendium.load(true);
      app.settings = await api.getSettings();
      await app.refresh();
    } catch (e) {
      app.notify(String(e), 'error');
    }
    importing = false;
  }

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
      <div class="field import">
        <span>Import from Obsidian</span>
        <p class="muted small-p">Brings in every note from a vault. The note's <code>type</code> picks its Gamemaster type, frontmatter becomes properties, and banner art is copied into the world. Running it again updates pages instead of duplicating them.</p>
        <button class="btn primary" onclick={importVault} disabled={importing || api.backend !== 'sqlite'}>
          <Icon name="book-open" size={14} /> {importing ? 'Importing…' : 'Choose vault folder'}
        </button>
        {#if api.backend !== 'sqlite'}<p class="muted small-p">Importing needs the desktop app.</p>{/if}
        {#if report}
          <p class="report">
            Imported {report.imported} new and updated {report.updated} pages{report.images ? `, copied ${report.images} images` : ''}{report.boards ? `, brought in ${report.boards} canvases as boards` : ''}.
            {Object.entries(report.by_type).map(([t, n]) => `${n} ${app.typeById.get(t)?.plural ?? t}`).join(' · ')}
            {#if report.calendar}<br />Your Calendarium calendar came across too ({app.calendar.name}, today is {fmtLong(app.calendar, app.today)}).{/if}
          </p>
        {/if}
      </div>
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
  .import{margin-top:26px;padding-top:18px;border-top:1px solid var(--line)}
  .small-p{font-size:12.5px;margin:0 0 10px}
  .report{margin-top:10px;color:var(--accent);font-size:13px}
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
