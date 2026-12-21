<script lang="ts">
  // Several page references, shown as chips, stored as ["[[A]]", "[[B]]"].
  import { app } from '../store.svelte';
  import { linkTitle } from '../links';
  import LinkInput from '../components/LinkInput.svelte';
  import Icon from '../components/Icon.svelte';

  let { value = $bindable(), typeId = '', onchange }: { value: unknown; typeId?: string; onchange?: () => void } = $props();
  const items = $derived((Array.isArray(value) ? value : value ? [value] : []).map((x) => String(x)));
  let draft = $state('');

  function add() {
    const t = linkTitle(draft);
    draft = '';
    if (!t || items.some((i) => linkTitle(i).toLowerCase() === t.toLowerCase())) return;
    value = [...items, `[[${t}]]`];
    onchange?.();
  }
  function remove(i: number) {
    value = items.filter((_, j) => j !== i);
    onchange?.();
  }
</script>

<div class="links">
  {#if items.length}
    <div class="chips">
      {#each items as it, i}
        {@const p = app.pageByTitle.get(linkTitle(it).toLowerCase())}
        <span class="lchip" style:--c={p ? app.typeById.get(p.type_id)?.color : undefined}>
          {linkTitle(it)}
          <button type="button" title="Remove" onclick={() => remove(i)}><Icon name="x" size={11} /></button>
        </span>
      {/each}
    </div>
  {/if}
  <LinkInput bind:value={draft} {typeId} onchange={add} placeholder={typeId ? `Add ${app.typeById.get(typeId)?.name.toLowerCase() ?? 'page'}` : 'Add a page'} />
</div>

<style>
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 5px;
    max-height: 160px;
    overflow: auto;
  }
  .lchip {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 12px;
    padding: 2px 4px 2px 8px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--c, var(--accent)) 18%, transparent);
    border: 1px solid color-mix(in srgb, var(--c, var(--accent)) 35%, transparent);
  }
  .lchip button {
    display: flex;
    color: var(--ink-3);
    padding: 1px;
  }
  .lchip button:hover {
    color: var(--ink);
  }
</style>
