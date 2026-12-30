<script lang="ts">
  import {app} from '../store.svelte';
  import {api} from '../api';
  import type {Field,FieldKind,PageType} from '../types';
  import Icon,{TYPE_ICONS} from '../components/Icon.svelte';
  import {layoutOf,withLook} from '../categories';
  import {KIND_INFO} from '../props/fields';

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
    const renamed = t.id && app.typeById.get(t.id)?.plural !== t.plural, icon = t.id && app.typeById.get(t.id)?.icon !== t.icon;
    await api.saveType(t);
    // The sidebar follows a name or icon changed here.
    if (renamed || icon) await app.setSetting('sidebarV1', withLook(layoutOf(app.categories, app.settings.sidebarV1), t.id, { ...(renamed ? { name: t.plural } : {}), ...(icon ? { icon: t.icon } : {}) }));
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
</script>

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
          <span>Starting text for new notes</span>
          <textarea class="input mono" rows="8" bind:value={editingType.body_template}></textarea>
        </label>
        <div class="row">
          <button class="btn primary" onclick={saveType}>Save type</button>
          <button class="btn" onclick={() => (editingType = null)}>Cancel</button>
          {#if editingType.id && editingType.id !== 'notepad' && !app.categoryById.get(editingType.id)?.builtIn}<button class="btn danger right" onclick={() => deleteType(editingType!.id)}><Icon name="trash-2" size={14} /> Delete type</button>{/if}
        </div>
      {:else}
        <h2>Note types</h2>
        <p class="muted">Choose the details and starting text for each kind of note. To hide, reorder or group them, <button class="to-sidebar" onclick={() => { app.settingsOpen = null; app.go({ name: 'sidebar' }); }}>customise the sidebar</button>.</p>
        <div class="type-list">
          {#each app.types as t (t.id)}
            <button class="type-row" onclick={() => editType(t)}>
              <span style:color={t.color}><Icon name={t.icon} size={16} /></span>
              <span class="tn">{t.plural}</span>
              <span class="muted small">{t.fields.length} {t.fields.length===1?'property':'properties'}{t.subtypes.length ? ` · ${t.subtypes.length} subtypes` : ''}</span>
              <Icon name="chevron-right" size={14} />
            </button>
          {/each}
        </div>
        <button class="btn" onclick={() => editType()}><Icon name="plus" size={14} /> New type</button>
      {/if}

<style>
  .to-sidebar { color: var(--link); text-decoration: underline; text-underline-offset: 3px; }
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
    border-radius: var(--radius-sm);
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
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: max(6px, var(--radius));
    background: color-mix(in srgb, var(--bg-raised) 62%, transparent);
  }
  .type-row + .type-row {
    border-top: 1px solid var(--line);
  }
  .type-row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 10px 16px;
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
</style>
