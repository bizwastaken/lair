<script lang="ts">
  import { untrack } from 'svelte';
  import { fmtLong, parseDate } from '../calendar';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import { embedTitles, render } from '../markdown';
  import { linkTitle } from '../links';
  import { pickImage } from '../image';
  import type { Page, PageSummary, Relation } from '../types';
  import Icon from './Icon.svelte';
  import LinkInput from './LinkInput.svelte';
  import BodyEditor from './BodyEditor.svelte';
  import GuidedEditor from './GuidedEditor.svelte';
  import Relations from './Relations.svelte';
  import UnlinkedMentions from './UnlinkedMentions.svelte';
  import PropInput from '../props/PropInput.svelte';
  import AddProperty from '../props/AddProperty.svelte';
  import { allFields, hasValue, pageFields } from '../props/fields';
  import type { Field } from '../types';

  let { id, edit = false, secondary = false }: { id: string; edit?: boolean; secondary?: boolean } = $props();

  let page = $state<Page | null>(null);
  let editing = $state(false);
  let backlinks = $state<PageSummary[]>([]);
  let relations = $state<Relation[]>([]);
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let saved = $state(true);
  let confirmDelete = $state(false);

  const type = $derived(page ? app.typeById.get(page.type_id) : undefined);
  const showSecrets = $derived(app.settings.showSecrets !== false);

  async function load(pid: string) {
    const p = await api.getPage(pid);
    page = p;
    editing = edit;
    confirmDelete = false;
    if (p) {
      [backlinks, relations] = await Promise.all([api.backlinks(pid), api.listRelations(pid)]);
    }
  }

  $effect(() => {
    load(id);
    return () => flush();
  });

  function touch() {
    saved = false;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 600);
  }

  async function flush() {
    clearTimeout(saveTimer);
    if (!page || saved) return;
    const snapshot = $state.snapshot(page) as Page;
    if (!snapshot.title.trim()) snapshot.title = 'Untitled';
    await app.savePage(snapshot);
    saved = true;
  }

  async function toggleEdit() {
    if (editing) {
      await flush();
      if (page) backlinks = await api.backlinks(page.id);
    }
    editing = !editing;
  }

  async function setBanner() {
    const url = await pickImage();
    if (url && page) {
      page.banner = url;
      touch();
    }
  }

  async function togglePin() {
    if (!page) return;
    page.pinned = !page.pinned;
    saved = false;
    await flush();
  }

  // Bodies of pages embedded with ![[Title]], loaded as they're needed (two levels deep).
  let embeds = $state<Record<string, string>>({});
  $effect(() => {
    void page?.id;
    embeds = {};
  });
  $effect(() => {
    const body = page?.body ?? '';
    const want = (md: string) => embedTitles(md).filter((t) => app.pageByTitle.has(t.toLowerCase()) && !(t.toLowerCase() in untrack(() => embeds)));
    for (const t of want(body)) {
      api.getPage(app.pageByTitle.get(t.toLowerCase())!.id).then((p) => {
        embeds = { ...embeds, [t.toLowerCase()]: p?.body ?? '' };
        for (const n of want(p?.body ?? '')) api.getPage(app.pageByTitle.get(n.toLowerCase())!.id).then((q) => (embeds = { ...embeds, [n.toLowerCase()]: q?.body ?? '' }));
      });
    }
  });

  const html = $derived(
    page
      ? render(page.body, {
          resolve: (t) => app.pageByTitle.get(t.toLowerCase()),
          showSecrets,
          asset: (src) => app.asset(src),
          embed: (t) => embeds[t.toLowerCase()],
        })
      : '',
  );

  function onProseClick(e: MouseEvent) {
    const a = (e.target as HTMLElement).closest('a.wikilink') as HTMLAnchorElement | null;
    if (a) {
      e.preventDefault();
      const target = app.pageByTitle.get((a.dataset.title ?? '').toLowerCase());
      if (target && (e.ctrlKey || e.metaKey || e.shiftKey)) app.openSplit(target.id);
      else app.openTitle(a.dataset.title ?? '');
    }
  }

  function propText(v: unknown): string {
    if (Array.isArray(v)) return v.map((x) => linkTitle(String(x))).join(', ');
    return v == null ? '' : linkTitle(String(v));
  }

  const fields = $derived(page ? allFields(page, type) : []);

  // Guided writing is on for pages made from a guided template.
  let guided = $state(false);
  $effect(() => {
    if (editing) guided = untrack(() => page?.body.includes('%%?') ?? false);
  });
  let tplName = $state<string | null>(null);
  let tplKeep = $state(false);
  async function saveAsTemplate() {
    if (!page || !tplName?.trim()) return;
    await flush();
    await app.saveTemplate($state.snapshot(page) as Page, tplName.trim(), tplKeep);
    tplName = null;
  }

  async function addProperty(f: Field, toType: boolean) {
    if (!page) return;
    if (toType && type) {
      await api.saveType({ ...$state.snapshot(type), fields: [...type.fields, f] });
      await app.refresh();
    } else {
      page.props._fields = [...pageFields(page), f];
    }
    if (page.props[f.key] === undefined) page.props[f.key] = f.kind === 'links' || f.kind === 'list' ? [] : f.kind === 'checkbox' ? false : '';
    touch();
  }

  function removeProperty(key: string) {
    if (!page) return;
    page.props._fields = pageFields(page).filter((f) => f.key !== key);
    delete page.props[key];
    touch();
  }

  // "Inside" sets the parent page (for example a shop inside a city).
  let parentLink = $state('');
  $effect(() => {
    const pid = page?.parent_id;
    parentLink = pid && app.pageById.get(pid) ? `[[${app.pageById.get(pid)!.title}]]` : '';
  });
  function setParent() {
    if (!page) return;
    const t = linkTitle(parentLink ?? '');
    const target = t ? app.pageByTitle.get(t.toLowerCase()) : undefined;
    page.parent_id = target && target.id !== page.id ? target.id : null;
    touch();
  }

  /** Open the page you were on before (or the latest other page) beside this one. */
  function openBeside() {
    if (app.split) return void (app.split = null);
    const prev = [...app.history].reverse().find((v) => v.name === 'page' && v.id !== id);
    const other = prev && prev.name === 'page' ? prev.id : app.recent.find((p) => p.id !== id)?.id;
    if (other) app.openSplit(other);
    else app.notify('Ctrl click a page in the sidebar to open it beside this one.');
  }

  function onKey(e: KeyboardEvent) {
    if (secondary) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      toggleEdit();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      flush();
    }
  }
</script>

<svelte:window onkeydown={onKey} />

{#if page}
  {@const filled = fields.filter((f) => hasValue(page!.props[f.key]))}
  <article class="page fade-in" class:editing>
    <div class="hero" class:has-banner={!!page.banner} style:--c={type?.color}>
      {#if page.banner}
        <div class="banner" style:background-image={`url("${app.asset(page.banner)}")`}></div>
      {/if}
      <div class="hero-inner">
        <div class="type-line">
          <button class="chip type-chip" onclick={() => app.go({ name: 'type', id: page!.type_id })}>
            <span style:color={type?.color}><Icon name={type?.icon ?? 'file-text'} size={13} /></span>
            {type?.name ?? 'Page'}
          </button>
          {#if editing && type?.subtypes.length}
            <select class="chip sub-select" bind:value={page.subtype} onchange={touch}>
              <option value="">No subtype</option>
              {#each type.subtypes as s}<option>{s}</option>{/each}
            </select>
          {:else if page.subtype}
            <span class="chip">{page.subtype}</span>
          {/if}
        </div>
        {#if editing}
          <input class="title-input display" bind:value={page.title} oninput={touch} placeholder="Untitled" />
          <input class="summary-input" bind:value={page.summary} oninput={touch} placeholder="One-line summary (shown on cards and in search)" />
        {:else}
          <h1>{page.title}</h1>
          {#if page.summary}<p class="summary">{page.summary}</p>{/if}
        {/if}
      </div>
      <div class="actions">
        {#if editing}
          <span class="save-state">{saved ? 'Saved' : 'Saving…'}</span>
          <button class="btn" onclick={setBanner}><Icon name="image" size={14} /> {page.banner ? 'Change banner' : 'Add banner'}</button>
          {#if page.banner}
            <button class="btn icon" title="Remove banner" onclick={() => ((page!.banner = ''), touch())}><Icon name="x" size={14} /></button>
          {/if}
        {/if}
        {#if secondary}
          <button class="btn icon" title="Open here in the main view" onclick={() => (app.go({ name: 'page', id: page!.id }), (app.split = null))}><Icon name="arrow-left" size={14} /></button>
          <button class="btn icon" title="Close split view" onclick={() => (app.split = null)}><Icon name="x" size={14} /></button>
        {:else}
          <button class="btn icon" title="Split view: open another page beside this one" onclick={openBeside}><Icon name="columns-2" size={14} /></button>
        {/if}
        <button class="btn icon" title="Show players: full screen, secrets hidden" onclick={() => (app.playerView = page!.id)}><Icon name="eye" size={14} /></button>
        <button class="btn icon" class:on={page.pinned} title={page.pinned ? 'Unpin' : 'Pin to sidebar'} onclick={togglePin}><Icon name="pin" size={14} /></button>
        <button class="btn" class:primary={editing} onclick={toggleEdit} title="Ctrl+E">
          <Icon name={editing ? 'check' : 'pencil'} size={14} />
          {editing ? 'Done' : 'Edit'}
        </button>
      </div>
    </div>

    <div class="columns">
      <div class="main" class:folio={app.settings.pageStyle !== 'night'}>
        {#if editing}
          {#if /^#{1,3}\s/m.test(page.body)}
            <div class="mode seg">
              <button class:on={guided} onclick={() => (guided = true)}>Guided</button>
              <button class:on={!guided} onclick={() => (guided = false)}>Markdown</button>
            </div>
          {/if}
          {#if guided}
            <GuidedEditor bind:value={page.body} oninput={touch} />
          {:else}
            <BodyEditor bind:value={page.body} oninput={touch} />
          {/if}
        {:else if page.body.trim()}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
          <div class="prose" onclick={onProseClick}>{@html html}</div>
        {:else}
          <button class="empty-body" onclick={toggleEdit}>This page is empty. Click to start writing.</button>
        {/if}
      </div>

      <aside class="side">
        {#if editing}
          <section class="panel glass">
            <div class="panel-head label">Properties</div>
            <label class="field">
              <span class="field-label">Inside</span>
              <LinkInput bind:value={parentLink} onchange={setParent} placeholder="Parent page (optional)" />
            </label>
            {#each fields as f (f.key)}
              <div class="field">
                <span class="field-label">
                  {f.label}
                  {#if f.origin !== 'type'}
                    <button class="rm" title="Remove this property" onclick={() => removeProperty(f.key)}><Icon name="x" size={11} /></button>
                  {/if}
                </span>
                <PropInput field={f} bind:value={page.props[f.key]} onchange={touch} />
              </div>
            {/each}
            <AddProperty {type} taken={new Set(fields.map((f) => f.key))} onadd={addProperty} />
          </section>
          <section class="panel glass">
            {#if tplName === null}
              <button class="btn small ghost" onclick={() => (tplName = page!.title)}><Icon name="layers" size={13} /> Save as template</button>
            {:else}
              <label class="field"><span class="field-label">Template name</span><input class="input" bind:value={tplName} /></label>
              <label class="keep"><input type="checkbox" bind:checked={tplKeep} /> Keep what I've written (otherwise just headings and prompts)</label>
              <div class="row">
                <button class="btn small ghost" onclick={() => (tplName = null)}>Cancel</button>
                <button class="btn small primary" onclick={saveAsTemplate}>Save template</button>
              </div>
            {/if}
          </section>
          <section class="panel glass danger-zone">
            {#if confirmDelete}
              <span>Delete "{page.title}" for good?</span>
              <div class="row">
                <button class="btn" onclick={() => (confirmDelete = false)}>Keep</button>
                <button class="btn danger" onclick={() => app.deletePage(page!.id)}><Icon name="trash-2" size={14} /> Delete</button>
              </div>
            {:else}
              <button class="btn danger" onclick={() => (confirmDelete = true)}><Icon name="trash-2" size={14} /> Delete page</button>
            {/if}
          </section>
        {:else}
          {#if filled.length || page.parent_id}
            <section class="panel glass infobox">
              {#if page.parent_id && app.pageById.get(page.parent_id)}
                <div class="prop">
                  <span class="prop-label">Inside</span>
                  <span class="prop-value"><button class="wikilink" onclick={() => app.go({ name: 'page', id: page!.parent_id! })}>{app.pageById.get(page.parent_id)!.title}</button></span>
                </div>
              {/if}
              {#each filled as f (f.key)}
                {@const v = page.props[f.key]}
                <div class="prop">
                  <span class="prop-label">{f.label}</span>
                  <span class="prop-value">
                    {#if f.kind === 'link' || f.kind === 'links'}
                      {#each (Array.isArray(v) ? v : [v]) as item, i}
                        {#if i > 0},&nbsp;{/if}
                        {@const t = linkTitle(String(item))}
                        <button class="wikilink" class:unresolved={!app.pageByTitle.has(t.toLowerCase())} onclick={() => app.openTitle(t)}>{t}</button>
                      {/each}
                    {:else if f.kind === 'gamedate' && parseDate(v)}
                      {fmtLong(app.calendar, parseDate(v)!)}
                    {:else if f.kind === 'checkbox'}
                      {v === true || v === 'true' ? 'Yes' : 'No'}
                    {:else}
                      {propText(v)}
                    {/if}
                  </span>
                </div>
              {/each}
            </section>
          {/if}
        {/if}

        <Relations pageId={page.id} bind:relations />

        <UnlinkedMentions {page} onchange={(b) => ((page!.body = b), (saved = false), flush())} />

        {#if backlinks.length}
          <section class="panel glass">
            <div class="panel-head label">Mentioned in</div>
            {#each backlinks as b (b.id)}
              {@const bt = app.typeById.get(b.type_id)}
              <button class="back" onclick={() => app.go({ name: 'page', id: b.id })}>
                <span style:color={bt?.color}><Icon name={bt?.icon ?? 'file-text'} size={13} /></span>
                {b.title}
              </button>
            {/each}
          </section>
        {/if}
      </aside>
    </div>
  </article>
{/if}

<style>
  .page {
    max-width: 1180px;
    margin: 0 auto;
    padding: 0 40px 60px;
    container-type: inline-size;
  }
  @container (max-width: 860px) {
    .columns {
      grid-template-columns: minmax(0, 1fr) !important;
      gap: 18px !important;
    }
    .hero {
      flex-wrap: wrap;
    }
  }
  .hero {
    position: relative;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 20px;
    min-height: 190px;
    padding: 70px 0 22px;
  }
  .hero.has-banner {
    min-height: 330px;
    margin: 0 -40px;
    padding: 70px 40px 24px;
  }
  .banner {
    position: absolute;
    inset: 0;
    background-size: cover;
    background-position: center 35%;
    mask-image: linear-gradient(to bottom, black 35%, transparent 100%);
    -webkit-mask-image: linear-gradient(to bottom, black 35%, transparent 100%);
    border-radius: 0 0 0 0;
  }
  .hero-inner {
    position: relative;
    flex: 1;
    min-width: 0;
  }
  .type-line {
    display: flex;
    gap: 6px;
    margin-bottom: 10px;
  }
  .type-chip {
    background: rgba(10, 12, 10, 0.5);
  }
  .sub-select {
    appearance: none;
    padding-right: 14px;
    outline: none;
  }
  .sub-select option {
    background: #1b1f1b;
  }
  h1,
  .title-input {
    margin: 0;
    font-size: 58px;
    font-weight: 520;
    font-variation-settings: 'SOFT' 100, 'WONK' 1, 'opsz' 144;
    letter-spacing: -0.015em;
    color: #fbf3e0;
    text-shadow: 0 3px 30px rgba(0, 0, 0, 0.55);
  }
  .title-input {
    width: 100%;
    background: none;
    border: 0;
    outline: none;
    padding: 0;
    font-family: var(--font-display);
  }
  .summary,
  .summary-input {
    margin: 6px 0 0;
    font-size: 16px;
    color: var(--ink-2);
    max-width: 720px;
  }
  .summary-input {
    width: 100%;
    background: none;
    border: 0;
    outline: none;
    padding: 0;
  }
  .actions {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    flex: none;
  }
  .actions .btn {
    background: rgba(10, 12, 10, 0.45);
    backdrop-filter: blur(8px);
  }
  .btn.on {
    color: var(--gold);
  }
  .save-state {
    font-size: 12px;
    color: var(--ink-3);
    margin-right: 4px;
  }
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 36px;
    margin-top: 10px;
  }
  .main {
    min-width: 0;
    padding: 40px 52px 48px;
    border-radius: var(--radius);
    background: var(--glass);
    backdrop-filter: var(--blur);
    border: 1px solid var(--line);
    min-height: 360px;
  }
  .empty-body {
    color: var(--ink-3);
    font-size: 15px;
    padding: 6px 0;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .panel {
    padding: 14px;
  }
  .panel-head {
    margin-bottom: 10px;
  }
  .field {
    display: block;
    margin-bottom: 10px;
  }
  .mode {
    display: inline-flex;
    margin-bottom: 10px;
    background: rgba(0, 0, 0, 0.25);
    border-radius: 9px;
    padding: 3px;
  }
  .mode button {
    padding: 3px 11px;
    border-radius: 7px;
    font-size: 12px;
    color: var(--ink-3);
  }
  .mode button.on {
    background: rgba(255, 255, 255, 0.1);
    color: var(--ink);
  }
  .keep {
    display: flex;
    gap: 7px;
    align-items: flex-start;
    font-size: 12px;
    color: var(--ink-2);
    margin-bottom: 8px;
  }
  .rm {
    display: inline-flex;
    color: var(--ink-4);
    padding: 1px;
    margin-left: 4px;
    vertical-align: middle;
  }
  .rm:hover {
    color: var(--danger);
  }
  .field-label {
    display: block;
    font-size: 12px;
    color: var(--ink-3);
    margin-bottom: 4px;
  }
  .infobox {
    display: flex;
    flex-direction: column;
  }
  .prop {
    display: grid;
    grid-template-columns: 96px 1fr;
    gap: 10px;
    padding: 8px 2px;
    border-bottom: 1px solid var(--line);
    font-size: 13.5px;
  }
  .prop:last-child {
    border-bottom: 0;
  }
  .prop-label {
    color: var(--ink-3);
  }
  .prop-value {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .prop-value button.wikilink {
    font-size: inherit;
  }
  .back {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 6px 4px;
    border-radius: 6px;
    font-size: 13px;
    color: var(--ink-2);
    text-align: left;
  }
  .back:hover {
    color: var(--ink);
    background: rgba(255, 255, 255, 0.04);
  }
  .danger-zone {
    display: flex;
    flex-direction: column;
    gap: 10px;
    font-size: 13px;
  }
  .row {
    display: flex;
    gap: 6px;
  }
</style>
