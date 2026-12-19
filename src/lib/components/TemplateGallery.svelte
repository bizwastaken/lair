<script lang="ts">
  // Template gallery: start a page from a guided template (built in, or saved
  // from one of your own pages), or from a type's blank page.
  import { app } from '../store.svelte';
  import { calloutBlocks } from '../callouts';
  import { customiseTemplate, matchesTemplate, splitSections } from '../templates';
  import type { Template } from '../templates';
  import Icon from './Icon.svelte';

  let filter = $state<string | null>(app.gallery?.typeId ?? null);
  let customise = $state(false);
  let chosen = $state<Template | null>(null);
  let sections = $state<number[]>([]);
  let fields = $state<string[]>([]);
  let blocks = $state<string[]>([]);
  let query = $state('');
  let mine = $state(false);
  const list = $derived(app.templatesFor(filter).filter((t) => app.typeById.has(t.typeId) && (!mine || t.custom) && matchesTemplate(t, query)));
  const close = () => (app.gallery = null);
  const outline = (t: Template) => splitSections(t.body).filter((s) => s.heading);

  function pick(t: Template) {
    if (customise && !chosen) {
      chosen = t;
      sections = splitSections(t.body).map((_, i) => i);
      fields = t.fields?.map((f) => f.key) ?? [];
      blocks = [];
      return;
    }
    close();
    app.createFrom(t);
  }
  function blank(typeId: string) {
    close();
    app.newPage(typeId);
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      if (chosen) chosen = null;
      else close();
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={close}>
  <div class="gallery glass" onclick={(e) => e.stopPropagation()}>
    {#if chosen}
      {@const current = chosen}
      <section class="configure">
        <header>
          <button class="btn small ghost" onclick={() => (chosen = null)}><Icon name="arrow-left" size={14} /> Templates</button>
          <button class="btn primary" onclick={() => pick(customiseTemplate(current, sections, fields, blocks))}>Create page</button>
        </header>
        <h2 class="display">{current.name}</h2>
        <p class="muted">{current.description}</p>
        <div class="options">
          <section>
            <h3>Sections</h3>
            {#each splitSections(current.body) as s, i}
              {#if s.heading}
                <label><input type="checkbox" value={i} bind:group={sections} />
                  <span>{s.heading.replace(/^#+\s*/, '')}<small>{s.prompt}</small></span>
                </label>
              {/if}
            {/each}
          </section>
          <section>
            <h3>Infobox</h3>
            <p class="muted">The page type keeps its usual properties.</p>
            {#each current.fields ?? [] as f}
              <label><input type="checkbox" value={f.key} bind:group={fields} />{f.label}</label>
            {/each}
          </section>
          <section>
            <h3>Extra callouts</h3>
            {#each calloutBlocks as b}
              <label><input type="checkbox" value={b.text} bind:group={blocks} />{b.label}</label>
            {/each}
          </section>
        </div>
      </section>
    {:else}
    <aside class="types">
      <div class="label head">Templates</div>
      <button class:on={filter === null} onclick={() => (filter = null)}><Icon name="layers" size={14} /> All</button>
      {#each app.types as t (t.id)}
        <button class:on={filter === t.id} onclick={() => (filter = t.id)}>
          <span style:color={t.color}><Icon name={t.icon} size={14} /></span> {t.plural}
        </button>
      {/each}
    </aside>
    <div class="grid-wrap">
      <header>
        <h2 class="display">{filter ? `New ${app.typeById.get(filter)?.name.toLowerCase()}` : 'Start from a template'}</h2>
        <button class="btn icon ghost" title="Close" onclick={close}><Icon name="x" size={16} /></button>
      </header>
      <div class="find">
        <input class="input" type="search" placeholder="Search names, sections and properties" aria-label="Search templates" bind:value={query} />
        <button class="chip" class:on={mine} aria-pressed={mine} onclick={() => (mine = !mine)}>Yours</button>
        <label class="mode"><input type="checkbox" bind:checked={customise} /> Customise before creating</label>
        <span class="muted">{list.length}</span>
      </div>
      <div class="grid">
        {#if filter && !query && !mine}
          {@const t = app.typeById.get(filter)}
          <button class="card blank" onclick={() => blank(filter!)}>
            <div class="card-top"><Icon name="plus" size={16} /> Blank {t?.name.toLowerCase()}</div>
            <p class="muted">Starts with this type's own page template.</p>
          </button>
        {/if}
        {#each list as tpl (tpl.id)}
          {@const t = app.typeById.get(tpl.typeId)}
          <button class="card" style:--c={t?.color} onclick={() => pick(tpl)}>
            <div class="card-top">
              <span class="ic"><Icon name={tpl.icon ?? t?.icon ?? 'file-text'} size={14} /></span>
              <strong>{tpl.name}</strong>
              {#if tpl.custom}<span class="mine">Yours</span>{/if}
            </div>
            <p class="desc">{tpl.description}</p>
            {#if tpl.fields?.length}
              <div class="facts">{tpl.fields.map((f) => f.label).join(' · ')}</div>
            {/if}
            <ul class="outline">
              {#each outline(tpl).slice(0, 4) as s}
                <li><span class="sh">{s.heading.replace(/^#+\s*/, '')}</span>{#if s.prompt}<em>{s.prompt}</em>{/if}</li>
              {/each}
            </ul>
          </button>
        {:else}
          <p class="muted">{mine ? 'Save a page as a template from its menu to reuse its sections and properties.' : 'No matching templates.'}</p>
        {/each}
      </div>
    </div>
    {/if}
  </div>
</div>

<style>
  .configure { grid-column: 1 / -1; padding: 16px 32px 32px; overflow: auto; }
  .configure header { padding: 0 0 22px; }
  .options { display: grid; grid-template-columns: 1.5fr 1fr 1fr; gap: 24px; font-size: 14px; }
  .options h3 { color: var(--gold); font: 600 20px var(--font-display); border-bottom: 1px solid var(--line); padding-bottom: 10px; }
  .options label, .mode { display: flex; align-items: baseline; gap: 8px; padding: 6px 0; cursor: pointer; }
  .options small { display: block; color: var(--ink-3); line-height: 1.5; margin-top: 3px; }
  input[type=checkbox] { accent-color: var(--accent); }
  @media (max-width: 800px) { .options { grid-template-columns: 1fr; } .find { flex-wrap: wrap; } }
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: rgba(0, 0, 0, 0.45);
    display: grid;
    place-items: center;
    padding: 40px;
  }
  .gallery {
    width: min(1100px, 100%);
    height: min(720px, 100%);
    display: grid;
    grid-template-columns: 200px 1fr;
    border-radius: 6px;
    background: var(--glass-strong);
    box-shadow: var(--shadow);
    overflow: hidden;
  }
  .types {
    border-right: 1px solid var(--line);
    padding: 14px 8px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    overflow: auto;
  }
  .head {
    padding: 0 10px 8px;
  }
  .types button {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 7px 10px;
    border-radius: 8px;
    font-size: 13px;
    color: var(--ink-2);
    text-align: left;
  }
  .types button:hover {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .types button.on {
    background: var(--accent-soft);
    color: var(--ink);
  }
  .find { display: flex; gap: 12px; align-items: center; padding: 4px 20px 12px; font-size: 12px; }
  .find input { flex: 1; min-width: 0; }
  .facts { color: var(--c, var(--accent-lite)); font-size: 11.5px; line-height: 1.5; }
  .grid-wrap {
    min-width: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px 8px;
  }
  h2 {
    margin: 0;
    font-size: 26px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 12px;
    padding: 8px 20px 20px;
    overflow: auto;
    align-content: start;
  }
  .card {
    text-align: left;
    padding: 14px;
    border-radius: 6px;
    border: 1px solid var(--line);
    background: color-mix(in srgb, var(--ink) 2.5%, transparent);
    display: flex;
    flex-direction: column;
    gap: 6px;
    color: var(--ink);
    cursor: pointer;
    transition: border-color 0.15s, transform 0.15s;
  }
  .card:hover {
    border-color: color-mix(in srgb, var(--c, var(--accent)) 60%, transparent);
    transform: translateY(-1px);
  }
  .blank {
    border-style: dashed;
    justify-content: center;
    align-items: flex-start;
  }
  .card-top {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14.5px;
  }
  .card-top strong { font: 600 20px/1.1 var(--font-display); }
  .card, .outline li { min-width: 0; }
  .outline { width: 100%; }
  .ic {
    color: var(--c);
    display: flex;
  }
  .mine {
    margin-left: auto;
    font-size: 10.5px;
    padding: 1px 7px;
    border-radius: 99px;
    background: var(--accent-soft);
    color: var(--accent);
  }
  .desc {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-2);
  }
  .outline {
    list-style: none;
    margin: 4px 0 0;
    padding: 8px 0 0;
    border-top: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .outline li {
    font-size: 12px;
    display: flex;
    flex-direction: column;
  }
  .sh {
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 600;
  }
  .outline em {
    color: var(--ink-3);
    font-size: 11.5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
