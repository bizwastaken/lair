<script lang="ts">
  // Autolinker panel: pages named in this page without a link, and other pages
  // that name this one without a link. One click links them.
  import { app } from '../store.svelte';
  import { api } from '../api';
  import { extractLinks } from '../links';
  import { findMentions, linkFirst } from '../autolink';
  import type { Page } from '../types';
  import Icon from './Icon.svelte';

  let { page, onchange }: { page: Page; onchange: (body: string) => void } = $props();

  const mentions = $derived.by(() => {
    const linked = new Set(extractLinks(page.body, {}));
    const titles = app.pages.filter((p) => p.id !== page.id && !linked.has(p.title.toLowerCase())).map((p) => p.title);
    return findMentions(page.body, titles);
  });

  function linkOne(title: string) {
    onchange(linkFirst(page.body, title));
  }
  function linkAll() {
    let b = page.body;
    for (const m of mentions) b = linkFirst(b, m.title);
    onchange(b);
  }

  // Other pages that mention this one by name.
  let elsewhere = $state<{ id: string; title: string }[]>([]);
  $effect(() => {
    const title = page.title;
    const id = page.id;
    elsewhere = [];
    if (title.trim().length < 4) return;
    api.search(title, 30).then(async (hits) => {
      const out: { id: string; title: string }[] = [];
      for (const h of hits) {
        if (h.id === id) continue;
        const other = await api.getPage(h.id);
        if (!other || extractLinks(other.body, {}).includes(title.toLowerCase())) continue;
        if (findMentions(other.body, [title]).length) out.push({ id: h.id, title: h.title });
      }
      if (page.id === id) elsewhere = out;
    }).catch(() => {});
  });

  async function linkThere(id: string) {
    const other = await api.getPage(id);
    if (!other) return;
    await app.savePage({ ...other, body: linkFirst(other.body, page.title) });
    elsewhere = elsewhere.filter((e) => e.id !== id);
    app.notify(`Linked ${page.title} in ${other.title}.`);
  }
</script>

{#if mentions.length || elsewhere.length}
  <section class="panel glass">
    {#if mentions.length}
      <div class="head">
        <span class="label">Named here, not linked</span>
        {#if mentions.length > 1}<button class="btn small ghost" onclick={linkAll}>Link all</button>{/if}
      </div>
      {#each mentions as m (m.title)}
        {@const p = app.pageByTitle.get(m.title.toLowerCase())}
        {@const t = p ? app.typeById.get(p.type_id) : undefined}
        <div class="row">
          <span class="ic" style:color={t?.color}><Icon name={t?.icon ?? 'file-text'} size={13} /></span>
          <span class="name">{m.title}{#if m.count > 1}<span class="muted"> ×{m.count}</span>{/if}</span>
          <button class="btn small" onclick={() => linkOne(m.title)}><Icon name="link" size={12} /> Link</button>
        </div>
      {/each}
    {/if}
    {#if elsewhere.length}
      <div class="head" class:gap={mentions.length > 0}><span class="label">Names this page, not linked</span></div>
      {#each elsewhere as e (e.id)}
        <div class="row">
          <button class="name as-link" onclick={() => app.go({ name: 'page', id: e.id })}>{e.title}</button>
          <button class="btn small" onclick={() => linkThere(e.id)}><Icon name="link" size={12} /> Link</button>
        </div>
      {/each}
    {/if}
  </section>
{/if}

<style>
  .panel{max-height:300px;overflow:auto}
  .panel {
    padding: 14px 16px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }
  .head.gap {
    margin-top: 12px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 0;
  }
  .ic {
    display: flex;
  }
  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
    text-align: left;
  }
  .as-link:hover {
    color: var(--link);
  }
</style>
