<script lang="ts">
  // "Add property": name it, pick a kind (references can point at a type),
  // and choose whether it is for this page only or every page of the type.
  import { app } from '../store.svelte';
  import type { Field, FieldKind, PageType } from '../types';
  import Icon from '../components/Icon.svelte';
  import { KIND_INFO, keyFor } from './fields';

  let { type, taken, onadd }: { type: PageType | undefined; taken: Set<string>; onadd: (f: Field, toType: boolean) => void } = $props();

  let open = $state(false);
  let label = $state('');
  let kind = $state<FieldKind>('text');
  let ref = $state('');
  let options = $state('');
  let toType = $state(false);

  const key = $derived(keyFor(label));
  const clash = $derived(taken.has(key));
  const isRef = $derived(kind === 'link' || kind === 'links');

  function reset() {
    open = false;
    label = '';
    kind = 'text';
    ref = '';
    options = '';
    toType = false;
  }
  function add() {
    if (!label.trim() || clash) return;
    const f: Field = { key, label: label.trim(), kind };
    if (isRef && ref) f.ref = ref;
    if (kind === 'select') f.options = options.split(',').map((o) => o.trim()).filter(Boolean);
    onadd(f, toType);
    reset();
  }
</script>

{#if !open}
  <button class="btn small ghost add" onclick={() => (open = true)}><Icon name="plus" size={13} /> Add property</button>
{:else}
  <div class="box">
    <!-- svelte-ignore a11y_autofocus -->
    <input class="input" bind:value={label} placeholder="Property name" autofocus onkeydown={(e) => e.key === 'Enter' && add()} />
    {#if clash}<span class="warn">This page already has a property called that.</span>{/if}
    <div class="kinds">
      {#each KIND_INFO as k}
        <button class="kind" class:on={kind === k.kind} onclick={() => (kind = k.kind)}><Icon name={k.icon} size={13} /> {k.label}</button>
      {/each}
    </div>
    {#if isRef}
      <label class="sub">
        <span>Points to</span>
        <select class="input" bind:value={ref}>
          <option value="">Any page</option>
          {#each app.types as t (t.id)}<option value={t.id}>{t.plural}</option>{/each}
        </select>
      </label>
    {:else if kind === 'select'}
      <label class="sub"><span>Choices</span><input class="input" bind:value={options} placeholder="Comma separated" /></label>
    {/if}
    {#if type}
      <label class="check"><input type="checkbox" bind:checked={toType} /> Add to every {type.name.toLowerCase()}</label>
    {/if}
    <div class="row">
      <button class="btn small ghost" onclick={reset}>Cancel</button>
      <button class="btn small primary" disabled={!label.trim() || clash} onclick={add}>Add</button>
    </div>
  </div>
{/if}

<style>
  .add {
    margin-top: 2px;
    color: var(--ink-3);
  }
  .box {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    border-radius: 6px;
    border: 1px solid var(--line-strong);
    background: rgba(0, 0, 0, 0.2);
  }
  .warn {
    font-size: 11.5px;
    color: var(--danger);
  }
  .kinds {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 3px;
  }
  .kind {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    padding: 5px 7px;
    border-radius: 7px;
    color: var(--ink-2);
    text-align: left;
  }
  .kind:hover {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .kind.on {
    background: var(--accent-soft);
    color: var(--ink);
  }
  .sub span {
    display: block;
    font-size: 11.5px;
    color: var(--ink-3);
    margin-bottom: 3px;
  }
  .check {
    display: flex;
    gap: 7px;
    align-items: center;
    font-size: 12.5px;
  }
  .row {
    display: flex;
    justify-content: flex-end;
    gap: 6px;
  }
</style>
