<script lang="ts">
  // Template gallery: start a page from a guided template (built in, or saved
  // from one of your own pages), or from a type's blank page.
  import { app } from '../store.svelte';
  import { splitSections } from '../templates';
  import type { Template } from '../templates';
  import Icon from './Icon.svelte';

  let filter = $state<string | null>(app.gallery?.typeId ?? null);
  const list = $derived(app.templatesFor(filter).filter((t) => app.typeById.has(t.typeId)));
  const close = () => (app.gallery = null);
  const outline = (t: Template) => splitSections(t.body).filter((s) => s.heading);

  function pick(t: Template) {
    close();
    app.createFrom(t);
  }
  function blank(typeId: string) {
    close();
    app.newPage(typeId);
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') close();
  }
</script>

<svelte:window onkeydown={onKey} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={close}>
  <div class="gallery glass" onclick={(e) => e.stopPropagation()}>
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
      <div class="grid">
        {#if filter}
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
              <span class="ic"><Icon name={t?.icon ?? 'file-text'} size={14} /></span>
              <strong>{tpl.name}</strong>
              {#if tpl.custom}<span class="mine">Yours</span>{/if}
            </div>
            <p class="desc">{tpl.description}</p>
            <ul class="outline">
              {#each outline(tpl).slice(0, 4) as s}
                <li><span class="sh">{s.heading.replace(/^#+\s*/, '')}</span>{#if s.prompt}<em>{s.prompt}</em>{/if}</li>
              {/each}
            </ul>
          </button>
        {:else}
          {#if !filter}<p class="muted">No templates yet.</p>{/if}
        {/each}
      </div>
    </div>
  </div>
</div>

<style>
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
  .grid-wrap {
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
