<script lang="ts">
  // Rules glossary: the Rules folder in your shared library, plus spells and
  // conditions from the compendium. Results open in the reference drawer.
  import Icon from '../components/Icon.svelte';
  import { compendium } from '../tools/compendium.svelte';
  import { drawer } from '../tools/reference.svelte';
  import { library } from '../tools/library.svelte';

  library.load();
  compendium.load();
  let q = $state('');
  let cat = $state<string | null>(null);

  const cats = $derived([...new Set(library.rules.map((r) => r.category))]);
  const n = $derived(q.trim().toLowerCase());
  const rules = $derived(library.rules.filter((r) => (n ? r.name.toLowerCase().includes(n) : r.category === cat)).slice(0, 60));
  const extra = $derived(n.length >= 2 ? compendium.search(q, ['spell', 'condition'], 12) : []);
</script>

<div class="rules">
  <div class="search">
    <Icon name="search" size={13} />
    <input placeholder="Look up a rule, spell or condition" bind:value={q} />
  </div>
  <div class="results">
    {#if !n && !cat}
      {#if cats.length}
        <div class="cats">
          {#each cats as c}<button onclick={() => (cat = c)}>{c}</button>{/each}
        </div>
      {:else if library.status === 'ready'}
        <p class="muted">No Rules folder in your shared library yet. Spells and conditions still work once a vault with the compendium is imported.</p>
      {/if}
    {:else}
      {#if cat && !n}<button class="back" onclick={() => (cat = null)}><Icon name="chevron-left" size={13} /> {cat}</button>{/if}
      {#each rules as r (r.url)}
        <button class="hit" onclick={() => drawer.showRule(r.name, r.category, r.url)}><span>{r.name}</span><span class="muted">{r.category}</span></button>
      {/each}
      {#each extra as e (e.slug)}
        <button class="hit" onclick={() => drawer.showEntry(e)}><span>{e.name}</span><span class="muted">{e.kind === 'spell' ? `Spell${e.data.level ? `, level ${e.data.level}` : ', cantrip'}` : 'Condition'} · {e.source}</span></button>
      {/each}
      {#if n && !rules.length && !extra.length}<p class="muted">Nothing called that.</p>{/if}
    {/if}
  </div>
</div>

<style>
  .rules {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 8px;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    color: var(--ink-3);
  }
  .search input {
    flex: 1;
    padding: 7px 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    outline: none;
  }
  .results {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .results p {
    font-size: 13px;
  }
  .cats {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .cats button {
    padding: 5px 10px;
    border: 1px solid var(--line);
    border-radius: 6px;
    font-size: 12.5px;
    color: var(--ink-2);
  }
  .cats button:hover {
    border-color: var(--accent);
    color: var(--ink);
  }
  .back {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-bottom: 4px;
    font-size: 12.5px;
    color: var(--accent);
  }
  .hit {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    padding: 5px 6px;
    border-radius: 6px;
    font-size: 13px;
    color: var(--ink);
    text-align: left;
  }
  .hit:hover {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .hit .muted {
    font-size: 11.5px;
    white-space: nowrap;
  }
</style>
