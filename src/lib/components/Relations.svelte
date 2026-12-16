<script lang="ts">
  // Named relationships between pages (ally, rival, family...), shown on both pages.
  import { app } from '../store.svelte';
  import { api } from '../api';
  import { linkTitle } from '../links';
  import type { Relation } from '../types';
  import Icon from './Icon.svelte';
  import LinkInput from './LinkInput.svelte';

  let { pageId, relations = $bindable([]) }: { pageId: string; relations?: Relation[] } = $props();

  const ATTITUDES = [
    { id: 'ally', label: 'Ally', color: '#9cc28a' },
    { id: 'friendly', label: 'Friendly', color: '#b9d6a0' },
    { id: 'family', label: 'Family', color: '#d6b56d' },
    { id: 'neutral', label: 'Neutral', color: '#a9a596' },
    { id: 'rival', label: 'Rival', color: '#e0a86f' },
    { id: 'hostile', label: 'Hostile', color: '#e08b7a' },
  ];
  const att = (id: string) => ATTITUDES.find((a) => a.id === id) ?? ATTITUDES[3];

  let adding = $state(false);
  let target = $state('');
  let label = $state('');
  let attitude = $state('neutral');

  async function add() {
    const t = app.pageByTitle.get(linkTitle(target).toLowerCase());
    if (!t) return app.notify('Pick an existing page to relate to.', 'error');
    const r = await api.saveRelation({ a: pageId, b: t.id, label: label.trim(), attitude });
    relations = [...relations, r];
    adding = false;
    target = label = '';
    attitude = 'neutral';
  }

  async function remove(id: string) {
    await api.deleteRelation(id);
    relations = relations.filter((r) => r.id !== id);
  }
</script>

<section class="panel glass">
  <div class="head">
    <span class="label">Relationships</span>
    <button class="btn icon sm" title="Add relationship" onclick={() => (adding = !adding)}><Icon name={adding ? 'x' : 'plus'} size={13} /></button>
  </div>

  {#each relations as r (r.id)}
    {@const other = app.pageById.get(r.a === pageId ? r.b : r.a)}
    {@const a = att(r.attitude)}
    {#if other}
      <div class="rel">
        <span class="dot" style:background={a.color} title={a.label}></span>
        <button class="name" onclick={() => app.go({ name: 'page', id: other.id })}>{other.title}</button>
        <span class="rl">{r.label || a.label}</span>
        <button class="del" title="Remove" onclick={() => remove(r.id)}><Icon name="x" size={12} /></button>
      </div>
    {/if}
  {:else}
    {#if !adding}<p class="none">No relationships yet.</p>{/if}
  {/each}

  {#if adding}
    <div class="form">
      <LinkInput bind:value={target} placeholder="Page" />
      <input class="input" bind:value={label} placeholder="Label, e.g. sister, owes money" />
      <div class="atts">
        {#each ATTITUDES as a}
          <button class="chip sm" class:on={attitude === a.id} onclick={() => (attitude = a.id)}>
            <span class="dot" style:background={a.color}></span>{a.label}
          </button>
        {/each}
      </div>
      <button class="btn primary" onclick={add}>Add</button>
    </div>
  {/if}
</section>

<style>
  .panel {
    padding: 14px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }
  .head .label {
    font-size: 10.5px;
  }
  .sm.btn {
    width: 24px;
    height: 24px;
  }
  .rel {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 2px;
    font-size: 13px;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
  }
  .name {
    color: var(--ink);
    text-align: left;
  }
  .name:hover {
    color: var(--accent);
  }
  .rl {
    margin-left: auto;
    color: var(--ink-3);
    font-size: 12px;
  }
  .del {
    color: var(--ink-4);
    display: grid;
    opacity: 0;
  }
  .rel:hover .del {
    opacity: 1;
  }
  .none {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-4);
  }
  .form {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 8px;
  }
  .atts {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .chip.sm {
    height: 24px;
    padding: 0 9px;
    font-size: 11.5px;
  }
</style>
