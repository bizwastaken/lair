<script lang="ts">
  import { updates } from '../updates.svelte';
  import { app } from '../store.svelte';
  import { api, type ImportReport } from '../api';
  import { compendium } from '../tools/compendium.svelte';
  import { library } from '../tools/library.svelte';
  import { pickImage } from '../image';
  import { GENRES } from '../seed';
  import type { Field, FieldKind, PageType } from '../types';
  import Icon, { TYPE_ICONS } from './Icon.svelte';
  import { KIND_INFO } from '../props/fields';
  import CalendarEditor from '../calendar-ui/CalendarEditor.svelte';
  import { fmtLong } from '../calendar';
  import { DEFAULT_PALETTE, PALETTES } from '../palettes';

  let { tab = 'world' }: { tab?: string } = $props();
  let current = $state('world');
  $effect(() => {
    current = tab;
  });

  const TABS = [
    ['world', 'World', 'castle'],
    ['types', 'Types', 'layers'],
    ['calendar', 'Calendar', 'calendar-days'],
    ['look', 'Look', 'sparkles'],
    ['device', 'This computer', 'folder'],
  ] as const;

  // ----- types editor -----
  let editingType = $state<PageType | null>(null);
  const KINDS: [FieldKind, string][] = KIND_INFO.map((k) => [k.kind, k.label]);

  function editType(t?: PageType) {
    editingType = t
      ? structuredClone($state.snapshot(t)) as PageType
      : { id: '', name: '', plural: '', icon: 'file-text', color: '#9fb0a0', subtypes: [], fields: [], body_template: '', sort: app.types.length };
  }

  async function saveType() {
    if (!editingType || !editingType.name.trim()) return;
    const t = $state.snapshot(editingType) as PageType;
    t.plural ||= t.name + 's';
    t.fields = t.fields.filter((f) => f.label.trim()).map((f) => ({ ...f, key: f.key || slug(f.label) }));
    await api.saveType(t);
    await app.refresh();
    editingType = null;
    app.notify('Type saved');
  }

  async function deleteType(id: string) {
    try {
      await api.deleteType(id);
      await app.refresh();
      editingType = null;
    } catch (e) {
      app.notify(String(e), 'error');
    }
  }

  const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const addField = () => editingType?.fields.push({ key: '', label: '', kind: 'text' } as Field);

  async function setCampaignBanner() {
    const world = app.worldPath;
    const url = await pickImage(2400);
    if (url && world === app.worldPath) await app.setSetting("banner", url);
  }

  async function setBackdrop() {
    const url = await pickImage(2400);
    if (url) await app.setSetting('backdrop', url);
  }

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

<div class="settings fade-in">
  <nav class="tabs glass">
    {#each TABS as [id, label, icon]}
      <button class:on={current === id} onclick={() => ((current = id), (editingType = null))}><Icon name={icon} size={15} /> {label}</button>
    {/each}
  </nav>

  <section class="pane glass">
    {#if current === 'world'}
      <h2>World</h2>
      <label class="field"><span>Name</span><input class="input" value={app.settings.name ?? ''} onchange={(e) => app.setSetting('name', e.currentTarget.value)} /></label>
      <div class="field">
        <span>Setting</span>
        <div class="chips">
          {#each GENRES as g}<button class="chip" class:on={app.settings.genre === g} onclick={() => app.setSetting('genre', g)}>{g}</button>{/each}
        </div>
      </div>
      <label class="toggle">
        <input type="checkbox" checked={app.settings.showSecrets !== false} onchange={(e) => app.setSetting('showSecrets', e.currentTarget.checked)} />
        Show DM secrets on pages (turn off when your screen is visible to players)
      </label>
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
    {:else if current === 'calendar'}
      <CalendarEditor />
    {:else if current === 'types'}
      {#if editingType}
        <h2>{editingType.id ? `Edit ${editingType.name}` : 'New type'}</h2>
        <div class="grid2">
          <label class="field"><span>Name</span><input class="input" bind:value={editingType.name} placeholder="Character" /></label>
          <label class="field"><span>Plural</span><input class="input" bind:value={editingType.plural} placeholder="Characters" /></label>
        </div>
        <div class="field">
          <span>Icon and colour</span>
          <div class="icons">
            {#each TYPE_ICONS as ic}
              <button class="ic" class:on={editingType.icon === ic} style:color={editingType.color} onclick={() => (editingType!.icon = ic)}><Icon name={ic} size={16} /></button>
            {/each}
            <input type="color" bind:value={editingType.color} />
          </div>
        </div>
        <label class="field">
          <span>Subtypes (comma separated)</span>
          <input class="input" value={editingType.subtypes.join(', ')} onchange={(e) => (editingType!.subtypes = e.currentTarget.value.split(',').map((s) => s.trim()).filter(Boolean))} />
        </label>
        <div class="field">
          <span>Properties</span>
          {#each editingType.fields as f, i}
            <div class="frow">
              <input class="input" bind:value={f.label} placeholder="Label" />
              <select class="input" bind:value={f.kind}>
                {#each KINDS as [k, l]}<option value={k}>{l}</option>{/each}
              </select>
              {#if f.kind === 'select'}
                <input class="input" value={(f.options ?? []).join(', ')} placeholder="Choices, comma separated" onchange={(e) => (f.options = e.currentTarget.value.split(',').map((s) => s.trim()).filter(Boolean))} />
              {:else if f.kind === 'link' || f.kind === 'links'}
                <select class="input" bind:value={f.ref}>
                  <option value={undefined}>Any page</option>
                  {#each app.types as t (t.id)}<option value={t.id}>{t.plural}</option>{/each}
                </select>
              {:else}<span></span>{/if}
              <button class="btn icon" title="Remove" onclick={() => editingType!.fields.splice(i, 1)}><Icon name="x" size={14} /></button>
            </div>
          {/each}
          <button class="btn" onclick={addField}><Icon name="plus" size={14} /> Add property</button>
        </div>
        <label class="field">
          <span>Page template (Markdown that new pages start with)</span>
          <textarea class="input mono" rows="8" bind:value={editingType.body_template}></textarea>
        </label>
        <div class="row">
          <button class="btn primary" onclick={saveType}>Save type</button>
          <button class="btn" onclick={() => (editingType = null)}>Cancel</button>
          {#if editingType.id}<button class="btn danger right" onclick={() => deleteType(editingType!.id)}><Icon name="trash-2" size={14} /> Delete type</button>{/if}
        </div>
      {:else}
        <h2>Types</h2>
        <p class="muted">Each type has its own properties and a template for new pages.</p>
        <div class="type-list">
          {#each app.types as t (t.id)}
            <button class="type-row" onclick={() => editType(t)}>
              <span style:color={t.color}><Icon name={t.icon} size={16} /></span>
              <span class="tn">{t.plural}</span>
              <span class="muted small">{t.fields.length} properties{t.subtypes.length ? ` · ${t.subtypes.length} subtypes` : ''}</span>
              <Icon name="chevron-right" size={14} />
            </button>
          {/each}
        </div>
        <button class="btn" onclick={() => editType()}><Icon name="plus" size={14} /> New type</button>
      {/if}
    {:else if current === 'look'}
      <h2>Look</h2>
      <div class="field">
        <span>Appearance</span>
        <div class="chips">
          <button class="chip" class:on={app.parchment} onclick={() => app.setSetting('pageStyle','wayfarer')}>Parchment</button>
          <button class="chip" class:on={!app.parchment && app.settings.pageStyle !== 'parchment' && app.settings.pageStyle !== 'codex'} onclick={() => app.setSetting('pageStyle','dark')}>Dark</button>
          <button class="chip" class:on={app.settings.pageStyle === 'parchment' || app.settings.pageStyle === 'codex'} onclick={() => app.setSetting('pageStyle','codex')}>Light</button>
        </div>
      </div>
      {#if !app.parchment}
      <div class="field">
        <span>Palette</span>
        <p class="muted small">The same palettes as Campaign look in your Obsidian vault. Importing the vault picks the one you use there.</p>
        <div class="palettes">
          {#each Object.entries(PALETTES) as [pid, p] (pid)}
            <button class="pal" class:on={(app.settings.palette ?? DEFAULT_PALETTE) === pid} onclick={() => app.setSetting('palette', pid)} style:background={p.note} style:color={p.text}>
              <span class="pal-sw">{#each [p.accent, ...p.h.slice(0, 4)] as c}<i style:background={c}></i>{/each}</span>
              <span class="pal-name" style:color={p.h[0]}>{p.name}</span>
            </button>
          {/each}
        </div>
      </div>
      <div class="field">
        <span>Corners</span>
        <div class="chips">
          <button class="chip" class:on={app.settings.corners === 'square'} onclick={() => app.setSetting('corners', 'square')}>Square</button>
          <button class="chip" class:on={(app.settings.corners ?? 'soft') === 'soft'} onclick={() => app.setSetting('corners', 'soft')}>Slightly rounded</button>
          <button class="chip" class:on={app.settings.corners === 'round'} onclick={() => app.setSetting('corners', 'round')}>Rounded</button>
        </div>
      </div>
      {/if}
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
          {#if !app.settings.backdrop}<span class="muted">Built-in painted light for {app.settings.genre ?? 'Fantasy'}</span>{/if}
        </div>
        <div class="row">
          <button class="btn primary" onclick={setBackdrop}><Icon name="image" size={14} /> Choose image</button>
          {#if app.settings.backdrop}<button class="btn" onclick={() => app.setSetting('backdrop', '')}>Use built-in</button>{/if}
        </div>
      </div>
    {:else if current === 'device'}
      <h2>This computer</h2>
      <p class="muted small">Gamemaster {__APP_VERSION__} · Built {new Date(__BUILD_TIME__).toLocaleDateString()}</p>
        <div class="field">
          <h3>Software updates</h3>
          <label><input type="checkbox" checked={updates.auto} onchange={e=>updates.enable(e.currentTarget.checked)} /> Check GitHub at startup, once a day</label>
          <p class="muted small">Includes preview builds. You choose when to download and install.</p>
          <div class="row">
            <button class="btn primary" disabled={updates.checking} onclick={()=>updates.check()}>{updates.checking?'Checking…':'Check for updates'}</button>
            <button class="btn" onclick={()=>api.openReleases().catch(()=>app.notify('Open github.com/bizwastaken/lair/releases in your browser.'))}>GitHub releases ↗</button>
          </div>
          <p role="status">{updates.error || (updates.available ? updates.available+' available' : updates.last ? 'No newer build found.' : '')}</p>
          {#if updates.last}<small class="muted">Last checked {new Date(updates.last).toLocaleString()}</small>{/if}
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
    {/if}
  </section>
</div>

<style>
  .palettes {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 8px;
  }
  .pal {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    padding: 10px 12px;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    text-align: left;
  }
  .pal.on {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .pal-sw {
    display: flex;
    gap: 4px;
  }
  .pal-sw i {
    width: 14px;
    height: 14px;
    border-radius: 50%;
  }
  .pal-name {
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 15px;
  }
  .settings {
    max-width: 1040px;
    margin: 0 auto;
    padding: 56px 40px;
    display: grid;
    grid-template-columns: 220px 1fr;
    gap: 18px;
    align-items: start;
  }
  .tabs {
    padding: 6px;
    display: flex;
    flex-direction: column;
  }
  .tabs button {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 9px 10px;
    border-radius: 8px;
    color: var(--ink-2);
    text-align: left;
  }
  .tabs button:hover {
    background: color-mix(in srgb, var(--ink) 4%, transparent);
  }
  .tabs button.on {
    background: var(--accent-soft);
    color: var(--ink);
  }
  .pane {
    padding: 24px 26px;
  }
  h2 {
    margin: 0 0 14px;
    font-size: 30px;
  }
  .field {
    display: block;
    margin-bottom: 18px;
  }
  .field > span {
    display: block;
    font-size: 12px;
    color: var(--ink-3);
    margin-bottom: 6px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .import {
    margin-top: 26px;
    padding-top: 18px;
    border-top: 1px solid var(--line);
  }
  .small-p {
    font-size: 12.5px;
    margin: 0 0 10px;
  }
  .report {
    margin-top: 10px;
    color: var(--accent);
    font-size: 13px;
  }
  .toggle {
    display: flex;
    gap: 10px;
    align-items: center;
    color: var(--ink-2);
  }
  .toggle input {
    accent-color: var(--accent);
  }
  .grid2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .icons {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    align-items: center;
  }
  .ic {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    border: 1px solid var(--line);
  }
  .ic.on {
    border-color: color-mix(in srgb, var(--accent) 60%, transparent);
    background: var(--accent-soft);
  }
  input[type='color'] {
    width: 34px;
    height: 32px;
    border: 0;
    background: none;
    padding: 0;
  }
  .frow {
    display: grid;
    grid-template-columns: 1.2fr 0.9fr 1.4fr 32px;
    gap: 6px;
    margin-bottom: 6px;
  }
  select.input option {
    background: var(--bg-raised);
  }
  .mono {
    font-family: ui-monospace, 'Cascadia Code', Menlo, monospace;
    font-size: 12.5px;
  }
  .row {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-top: 8px;
  }
  .right {
    margin-left: auto;
  }
  .type-list {
    margin: 6px 0 14px;
  }
  .type-row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 10px 8px;
    border-bottom: 1px solid var(--line);
    text-align: left;
    color: var(--ink-3);
  }
  .type-row:hover {
    background: color-mix(in srgb, var(--ink) 3%, transparent);
  }
  .tn {
    color: var(--ink);
    font-weight: 500;
  }
  .small {
    font-size: 12px;
    margin-left: auto;
  }
  .backdrop-preview {
    height: 160px;
    border-radius: 6px;
    border: 1px solid var(--line);
    background: rgba(0, 0, 0, 0.25) center / cover;
    display: grid;
    place-items: center;
  }
  .path {
    font-family: ui-monospace, Menlo, monospace;
    font-size: 12.5px;
    padding: 8px 10px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.25);
    color: var(--ink-2);
    overflow-wrap: anywhere;
  }
</style>
