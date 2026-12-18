<script lang="ts">
  // A page: write straight onto it. Title, summary and body are always editable;
  // properties sit as tags under the title; connections live in their own tab.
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
  import Relations from './Relations.svelte';
  import UnlinkedMentions from './UnlinkedMentions.svelte';
  import LiveEditor from '../editor/LiveEditor.svelte';
  import PropInput from '../props/PropInput.svelte';
  import AddProperty from '../props/AddProperty.svelte';
  import { allFields, hasValue, pageFields } from '../props/fields';
  import type { Field } from '../types';

  let { id, secondary = false }: { id: string; edit?: boolean; secondary?: boolean } = $props();

  let page = $state<Page | null>(null);
  let backlinks = $state<PageSummary[]>([]);
  let relations = $state<Relation[]>([]);
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let saved = $state(true);
  let confirmDelete = $state(false);
  let tab = $state<'page' | 'links'>('page');
  let showProps = $state(false);
  let menu = $state(false);

  const type = $derived(page ? app.typeById.get(page.type_id) : undefined);

  async function load(pid: string) {
    const p = await api.getPage(pid);
    page = p;
    confirmDelete = false;
    tab = 'page';
    showProps = false;
    if (p) [backlinks, relations] = await Promise.all([api.backlinks(pid), api.listRelations(pid)]);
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

  async function setBanner() {
    menu = false;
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

  const renderBlock = (md: string) =>
    render(md, {
      resolve: (t) => app.pageByTitle.get(t.toLowerCase()),
      showSecrets: true,
      asset: (src) => app.asset(src),
      embed: (t) => embeds[t.toLowerCase()],
    });

  function openTitle(title: string, e: MouseEvent) {
    const target = app.pageByTitle.get(title.toLowerCase());
    if (target && (e.ctrlKey || e.metaKey || e.shiftKey)) app.openSplit(target.id);
    else app.openTitle(title);
  }

  function propText(v: unknown): string {
    if (Array.isArray(v)) return v.map((x) => linkTitle(String(x))).join(', ');
    if (v === true || v === 'true') return 'Yes';
    return v == null ? '' : linkTitle(String(v));
  }

  const fields = $derived(page ? allFields(page, type) : []);
  const filled = $derived(page ? fields.filter((f) => hasValue(page!.props[f.key])) : []);

  // Headings for the outline on the right.
  const outline = $derived(
    (page?.body ?? '')
      .split('\n')
      .map((l) => /^(#{1,3})\s+(.+)$/.exec(l))
      .filter((m): m is RegExpExecArray => !!m)
      .map((m) => ({ level: m[1].length, text: m[2].replace(/[*_`[\]]/g, '') })),
  );
  function jump(text: string) {
    const el = [...document.querySelectorAll('.live .cm-h')].find((h) => h.textContent?.replace(/^#+\s*/, '').trim() === text.trim());
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  let tplName = $state<string | null>(null);
  let tplKeep = $state(false);
  async function saveAsTemplate() {
    if (!page || !tplName?.trim()) return;
    await flush();
    await app.saveTemplate($state.snapshot(page) as Page, tplName.trim(), tplKeep);
    tplName = null;
    menu = false;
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
    showProps = true;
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
  const parent = $derived(page?.parent_id ? app.pageById.get(page.parent_id) : undefined);

  function openBeside() {
    if (app.split) return void (app.split = null);
    const prev = [...app.history].reverse().find((v) => v.name === 'page' && v.id !== id);
    const other = prev && prev.name === 'page' ? prev.id : app.recent.find((p) => p.id !== id)?.id;
    if (other) app.openSplit(other);
    else app.notify('Ctrl click a page in the sidebar to open it beside this one.');
  }

  function onKey(e: KeyboardEvent) {
    if (secondary) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      flush();
    }
  }
  const connections = $derived(relations.length + backlinks.length);

  // Characters keep their art as a portrait beside the text (like an Obsidian infobox), not a wide banner.
  const portrait = $derived(page?.type_id === 'character' && page.banner ? app.asset(page.banner) : '');

  function grow(el: HTMLTextAreaElement) {
    const fit = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    el.addEventListener('input', fit);
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return { destroy: () => (el.removeEventListener('input', fit), ro.disconnect()) };
  }

  function valueParts(v: unknown): { text: string; link: boolean }[] {
    const items = Array.isArray(v) ? v : [v];
    return items
      .filter((x) => x != null && String(x).trim() !== '')
      .map((x) => {
        const s = String(x).trim();
        const link = /^\[\[.*\]\]$/.test(s);
        return { text: link ? linkTitle(s) : s === 'true' ? 'Yes' : s === 'false' ? 'No' : s, link };
      });
  }
</script>

<svelte:window onkeydown={onKey} />

{#if page}
  <div class="pg">
    <header class="crumbs">
      <button class="crumb" onclick={() => app.go({ name: 'type', id: page!.type_id })}>
        <span style:color={type?.color}><Icon name={type?.icon ?? 'file-text'} size={13} /></span>{type?.plural ?? 'Pages'}
      </button>
      {#if parent}<span class="sep">/</span><button class="crumb" onclick={() => app.go({ name: 'page', id: parent.id })}>{parent.title}</button>{/if}
      <span class="sep">/</span><span class="here">{page.title || 'Untitled'}</span>
      <span class="grow"></span>
      <span class="saved">{saved ? 'Saved' : 'Saving…'}</span>
      {#if secondary}
        <button class="ib" title="Open here in the main view" onclick={() => (app.go({ name: 'page', id: page!.id }), (app.split = null))}><Icon name="arrow-left" size={15} /></button>
        <button class="ib" title="Close split view" onclick={() => (app.split = null)}><Icon name="x" size={15} /></button>
      {:else}
        <button class="ib" title="Open another page beside this one" onclick={openBeside}><Icon name="columns-2" size={15} /></button>
      {/if}
      <button class="ib" title="Show players: full screen, secrets hidden" onclick={() => (app.playerView = page!.id)}><Icon name="eye" size={15} /></button>
      <button class="ib" class:on={page.pinned} title={page.pinned ? 'Unpin' : 'Pin to sidebar'} onclick={togglePin}><Icon name="pin" size={15} /></button>
      <div class="more">
        <button class="ib" title="More" onclick={() => (menu = !menu)}><Icon name="ellipsis" size={15} /></button>
        {#if menu}
          <div class="menu">
            <button onclick={setBanner}><Icon name="image" size={14} />{page.banner ? 'Change banner' : 'Add banner'}</button>
            {#if page.banner}<button onclick={() => ((page!.banner = ''), touch(), (menu = false))}><Icon name="x" size={14} />Remove banner</button>{/if}
            {#if tplName === null}
              <button onclick={() => (tplName = page!.title)}><Icon name="layers" size={14} />Save as template</button>
            {:else}
              <div class="tpl">
                <input class="input" bind:value={tplName} aria-label="Template name" />
                <label class="keep"><input type="checkbox" bind:checked={tplKeep} /> Keep what I've written</label>
                <button class="btn small primary" onclick={saveAsTemplate}>Save template</button>
              </div>
            {/if}
            {#if confirmDelete}
              <button class="danger" onclick={() => app.deletePage(page!.id)}><Icon name="trash-2" size={14} />Delete "{page.title}" for good</button>
            {:else}
              <button class="danger" onclick={() => (confirmDelete = true)}><Icon name="trash-2" size={14} />Delete page</button>
            {/if}
          </div>
        {/if}
      </div>
    </header>

    {#if page.banner && !portrait}
      <div class="banner" style:background-image={`url("${app.asset(page.banner)}")`}></div>
    {/if}

    <div class="layout">
      <article class="doc">
        <input class="title" bind:value={page.title} oninput={touch} placeholder="Untitled" aria-label="Title" />
        <textarea class="summary" rows="1" use:grow bind:value={page.summary} oninput={touch} placeholder="Add a one-line summary" aria-label="Summary"></textarea>

        {#if !showProps}
          <section class="propsview" aria-label="Properties">
            <div class="prow">
              <span class="plabel"><Icon name={type?.icon ?? 'file-text'} size={13} />Type</span>
              {#if type?.subtypes.length}
                <select class="pval sub" bind:value={page.subtype} onchange={touch} aria-label="Subtype">
                  <option value="">{type.name}</option>
                  {#each type.subtypes as s}<option value={s}>{type.name}: {s}</option>{/each}
                </select>
              {:else}
                <span class="pval">{type?.name ?? 'Page'}{page.subtype ? `: ${page.subtype}` : ''}</span>
              {/if}
            </div>
            {#if parent}
              <div class="prow">
                <span class="plabel"><Icon name="corner-left-up" size={13} />Inside</span>
                <span class="pval"><button class="plink" onclick={() => app.go({ name: 'page', id: parent.id })}>{parent.title}</button></span>
              </div>
            {/if}
            {#each filled as f (f.key)}
              {@const v = page.props[f.key]}
              <div class="prow">
                <span class="plabel" title={f.key}>{f.label}</span>
                <span class="pval">
                  {#if f.kind === 'gamedate' && parseDate(v)}
                    {fmtLong(app.calendar, parseDate(v)!)}
                  {:else}
                    {#each valueParts(v) as part, i}
                      {#if part.link}
                        <button class="plink" class:missing={!app.pageByTitle.has(part.text.toLowerCase())} onclick={(e) => openTitle(part.text, e)}>{part.text}</button>
                      {:else if Array.isArray(v)}
                        <span class="pchip">{part.text}</span>
                      {:else}
                        <span>{part.text}</span>
                      {/if}
                      {#if !Array.isArray(v) && i < valueParts(v).length - 1},{/if}
                    {/each}
                  {/if}
                </span>
              </div>
            {/each}
            <button class="padd" onclick={() => (showProps = true)}><Icon name="plus" size={13} />{filled.length ? 'Edit properties' : 'Add a property'}</button>
          </section>
        {:else}
          <div class="pdone"><button class="padd" onclick={() => (showProps = false)}><Icon name="check" size={13} />Done editing properties</button></div>
        {/if}

        {#if showProps}
          <section class="props">
            <label class="prow">
              <span class="plabel">Inside</span>
              <LinkInput bind:value={parentLink} onchange={setParent} placeholder="Parent page (optional)" />
            </label>
            {#each fields as f (f.key)}
              <div class="prow">
                <span class="plabel">
                  {f.label}
                  {#if f.origin !== 'type'}<button class="rm" title="Remove this property" onclick={() => removeProperty(f.key)}><Icon name="x" size={11} /></button>{/if}
                </span>
                <PropInput field={f} bind:value={page.props[f.key]} onchange={touch} />
              </div>
            {/each}
            <AddProperty {type} taken={new Set(fields.map((f) => f.key))} onadd={addProperty} />
          </section>
        {/if}

        <div class="tabs" role="tablist" aria-label="Page sections">
          <button role="tab" aria-selected={tab === 'page'} class:on={tab === 'page'} onclick={() => (tab = 'page')}>Page</button>
          <button role="tab" aria-selected={tab === 'links'} class:on={tab === 'links'} onclick={() => (tab = 'links')}>Connections{#if connections}<span class="n">{connections}</span>{/if}</button>
        </div>

        {#if tab === 'page'}
          {#key page.id}
            <LiveEditor bind:value={page.body} oninput={touch} {renderBlock} onopen={openTitle} />
          {/key}
        {:else}
          <div class="links">
            <Relations pageId={page.id} bind:relations />
            <UnlinkedMentions {page} onchange={(b) => ((page!.body = b), (saved = false), flush())} />
            {#if backlinks.length}
              <section class="panel">
                <div class="label">Mentioned in</div>
                {#each backlinks as b (b.id)}
                  {@const bt = app.typeById.get(b.type_id)}
                  <button class="back" onclick={() => app.go({ name: 'page', id: b.id })}>
                    <span style:color={bt?.color}><Icon name={bt?.icon ?? 'file-text'} size={13} /></span>{b.title}
                  </button>
                {/each}
              </section>
            {/if}
          </div>
        {/if}
      </article>

      {#if !secondary && (portrait || (outline.length > 1 && tab === 'page'))}
        <aside class="side">
          {#if portrait}
            <figure class="portrait"><img src={portrait} alt={page.title} /></figure>
          {/if}
          {#if outline.length > 1 && tab === 'page'}
            <nav class="outline" aria-label="On this page">
              <span class="ol-head">On this page</span>
              {#each outline as h}
                <button class:sub={h.level === 3} onclick={() => jump(h.text)}>{h.text}</button>
              {/each}
            </nav>
          {/if}
        </aside>
      {/if}
    </div>
  </div>
{/if}

<style>
  .pg {
    min-height: 100%;
    background: var(--bg-note);
    container-type: inline-size;
  }
  .crumbs {
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px 8px 56px;
    font-size: 13px;
    color: var(--ink-3);
    background: var(--bg-note);
  }
  .crumb {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 6px;
    border-radius: var(--radius-sm);
    color: var(--ink-3);
  }
  .crumb:hover {
    color: var(--ink);
    background: var(--glass-soft);
  }
  .sep {
    color: var(--ink-4);
  }
  .here {
    color: var(--ink-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 30ch;
  }
  .grow {
    flex: 1;
  }
  .saved {
    margin-right: 6px;
    color: var(--ink-4);
  }
  .ib {
    width: 30px;
    height: 30px;
    display: grid;
    place-items: center;
    border-radius: var(--radius-sm);
    color: var(--ink-3);
  }
  .ib:hover {
    color: var(--ink);
    background: var(--glass-soft);
  }
  .ib.on {
    color: var(--accent);
  }
  .more {
    position: relative;
  }
  .menu {
    position: absolute;
    right: 0;
    top: 34px;
    z-index: 20;
    min-width: 230px;
    padding: 6px;
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
  }
  .menu > button {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    color: var(--ink-2);
    text-align: left;
    font-size: 13.5px;
  }
  .menu > button:hover {
    background: var(--glass-soft);
    color: var(--ink);
  }
  .menu .danger:hover {
    color: var(--danger);
  }
  .tpl {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px 8px;
  }
  .keep {
    font-size: 12.5px;
    color: var(--ink-3);
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .banner {
    height: 220px;
    background-size: cover;
    background-position: center 35%;
  }
  .layout {
    display: flex;
    justify-content: center;
    gap: 56px;
    padding: 40px 48px 80px;
  }
  .doc {
    flex: 0 1 720px;
    min-width: 0;
  }
  .title {
    width: 100%;
    background: none;
    border: 0;
    outline: none;
    padding: 0;
    font-family: var(--font-display);
    font-weight: 500;
    font-size: 48px;
    line-height: 1.1;
    letter-spacing: -0.01em;
    color: var(--ink);
  }
  .title::placeholder {
    color: var(--ink-4);
  }
  .summary {
    width: 100%;
    resize: none;
    overflow: hidden;
    line-height: 1.4;
    background: none;
    border: 0;
    outline: none;
    padding: 6px 0 0;
    font-family: var(--font-display);
    font-style: italic;
    font-size: 19px;
    color: var(--ink-2);
  }
  .summary::placeholder {
    color: var(--ink-4);
  }
  .propsview {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 18px 0 22px;
    font-size: 13.5px;
  }
  .propsview .prow {
    grid-template-columns: 150px minmax(0, 1fr);
    align-items: start;
    gap: 10px;
    padding: 3px 0;
  }
  .propsview .plabel {
    gap: 7px;
    padding-top: 2px;
    color: var(--ink-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .pval {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 6px;
    color: var(--ink);
    min-width: 0;
    line-height: 1.5;
  }
  select.pval {
    appearance: none;
    background: none;
    border: 0;
    padding: 0;
    cursor: pointer;
    font: inherit;
  }
  .plink {
    color: var(--link);
    text-decoration: underline;
    text-decoration-color: color-mix(in srgb, var(--link) 40%, transparent);
    text-underline-offset: 3px;
  }
  .plink.missing {
    color: var(--ink-3);
    text-decoration-style: dashed;
  }
  .pchip {
    padding: 0 8px;
    border-radius: var(--radius-sm);
    background: var(--bg-input);
    color: var(--ink-2);
  }
  .padd {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    align-self: flex-start;
    margin-top: 4px;
    padding: 3px 0;
    color: var(--ink-4);
    font-size: 13px;
  }
  .padd:hover {
    color: var(--ink-2);
  }
  .pdone {
    margin: 12px 0 10px;
  }
  .props {
    display: grid;
    gap: 10px;
    padding: 16px;
    margin: -6px 0 20px;
    background: var(--bg-raised);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .prow {
    display: grid;
    grid-template-columns: 130px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
  }
  .plabel {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    color: var(--ink-3);
  }
  .rm {
    color: var(--ink-4);
  }
  .rm:hover {
    color: var(--danger);
  }
  .tabs {
    display: flex;
    gap: 22px;
    border-bottom: 1px solid var(--line);
    margin-bottom: 26px;
  }
  .tabs button {
    padding: 0 0 10px;
    margin-bottom: -1px;
    border-bottom: 2px solid transparent;
    color: var(--ink-3);
    font-size: 14px;
  }
  .tabs button.on {
    color: var(--ink);
    font-weight: 500;
    border-bottom-color: var(--accent);
  }
  .n {
    margin-left: 6px;
    color: var(--ink-4);
  }
  .links {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .links :global(.panel),
  .panel {
    background: var(--bg-raised);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 14px 16px;
  }
  .back {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 0;
    color: var(--ink-2);
  }
  .back:hover {
    color: var(--ink);
  }
  .side {
    position: sticky;
    top: 60px;
    align-self: flex-start;
    flex: 0 0 220px;
    display: flex;
    flex-direction: column;
    gap: 28px;
    max-height: calc(100vh - 80px);
    overflow-y: auto;
  }
  .portrait {
    margin: 0;
    border-radius: var(--radius);
    overflow: hidden;
    background: var(--bg-raised);
  }
  .portrait img {
    display: block;
    width: 100%;
    aspect-ratio: 4 / 5;
    object-fit: cover;
    object-position: center 20%;
  }
  .outline {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 13px;
  }
  .ol-head {
    color: var(--ink-4);
  }
  .outline button {
    text-align: left;
    color: var(--ink-3);
    line-height: 1.35;
  }
  .outline button.sub {
    padding-left: 12px;
  }
  .outline button:hover {
    color: var(--ink);
  }
  @container (max-width: 1050px) {
    .side {
      display: none;
    }
  }
  @container (max-width: 640px) {
    .layout {
      padding: 24px 20px 60px;
    }
    .title {
      font-size: 36px;
    }
  }

</style>
