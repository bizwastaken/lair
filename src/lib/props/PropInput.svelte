<script lang="ts">
  // The editor for one property value, by kind.
  import type { Field } from '../types';
  import { linkTitle } from '../links';
  import LinkInput from '../components/LinkInput.svelte';
  import GameDateInput from '../calendar-ui/GameDateInput.svelte';
  import LinksInput from './LinksInput.svelte';

  let { field, value = $bindable(), onchange }: { field: Field; value: unknown; onchange: () => void } = $props();

  const listText = $derived(Array.isArray(value) ? value.map((x) => linkTitle(String(x))).join(', ') : String(value ?? ''));
  function setList(s: string) {
    value = s.split(',').map((x) => x.trim()).filter(Boolean);
    onchange();
  }
</script>

{#if field.kind === 'select'}
  <select class="input" bind:value onchange={onchange}>
    <option value="">—</option>
    {#each field.options ?? [] as o}<option>{o}</option>{/each}
    {#if value && !(field.options ?? []).includes(String(value))}<option>{value}</option>{/if}
  </select>
{:else if field.kind === 'link'}
  <LinkInput bind:value={value as string} typeId={field.ref} onchange={onchange} placeholder="Link a page" />
{:else if field.kind === 'links'}
  <LinksInput bind:value typeId={field.ref} {onchange} />
{:else if field.kind === 'list'}
  <input class="input" value={listText} onchange={(e) => setList(e.currentTarget.value)} placeholder="Comma separated" />
{:else if field.kind === 'longtext'}
  <textarea class="input" rows="3" bind:value oninput={onchange}></textarea>
{:else if field.kind === 'number'}
  <input class="input" type="number" bind:value oninput={onchange} />
{:else if field.kind === 'checkbox'}
  <input class="check" type="checkbox" checked={value === true || value === 'true'} onchange={(e) => ((value = e.currentTarget.checked), onchange())} />
{:else if field.kind === 'date'}
  <input class="input" type="date" bind:value oninput={onchange} />
{:else if field.kind === 'gamedate'}
  <GameDateInput bind:value oninput={onchange} />
{:else}
  <input class="input" bind:value oninput={onchange} />
{/if}

<style>
  .check {
    width: 17px;
    height: 17px;
    accent-color: var(--accent);
  }
</style>
