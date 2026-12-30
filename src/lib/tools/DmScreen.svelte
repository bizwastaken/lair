<script lang="ts">
  import { app } from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import groups from './dmScreen.json';

  /** Rules to glance at during play: a button for each, search across all of them. */
  let { off, columns, preview=false }: { off: string[]; columns: number; preview?: boolean } = $props();
  interface Part { head?: string[]; rows?: string[][]; notes?: string[] }
  interface Item { title: string; short: string; sub?: string; blurb?: string; stat?: string; parts: Part[] }
  const all = groups as { name: string; icon: string; items: Item[] }[];
  const sample = $state({topic:''});
  const tool = $derived(preview ? sample : app.sidekick);
  let query = $state('');
  const text = (group: string, it: Item) => [group, it.title, it.short, it.blurb, ...it.parts.flatMap(p => [...p.head ?? [], ...(p.rows ?? []).flat(), ...p.notes ?? []])].join(' ').toLowerCase();
  const index = all.map(g => ({ ...g, items: g.items.map(it => ({ it, text: text(g.name, it) })) }));
  const shown = $derived.by(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return index.map(g => ({ name: g.name, icon: g.icon, items: g.items.filter(x => !off.includes(x.it.title) && words.every(w => x.text.includes(w))).map(x => x.it) })).filter(g => g.items.length);
  });
  const topic = $derived(all.flatMap(g => g.items).find(it => it.title === tool.topic && !off.includes(it.title)));
  function open(it: Item) { tool.topic = it.title; }
</script>

{#if topic}
  <div class="head"><button class="back" onclick={() => tool.topic = ''}>Back</button><h3>{topic.title}</h3></div>
  <div class="topic">
    {#if topic.blurb}<p class="muted">{topic.blurb}{topic.stat ? ' · ' + topic.stat : ''}</p>{/if}
    {#each topic.parts as part}
      {#if part.rows}
        <table>
          {#if part.head}<thead><tr>{#each part.head as h}<th>{h}</th>{/each}</tr></thead>{/if}
          <tbody>{#each part.rows as row}<tr>{#each row as cell, i}{#if i}<td>{cell}</td>{:else}<th scope="row">{cell}</th>{/if}{/each}</tr>{/each}</tbody>
        </table>
      {/if}
      {#each part.notes ?? [] as note}<p>{note}</p>{/each}
    {/each}
  </div>
{:else}
  <label class="search">
    <Icon name="search" size={15}/>
    <input class="input" type="search" aria-label="Search the DM Screen" placeholder="Search the DM Screen" bind:value={query}
      onkeydown={e => { if (e.key === 'Enter' && query.trim() && shown[0]) { e.preventDefault(); open(shown[0].items[0]); } }}/>
  </label>
  {#each shown as g (g.name)}
    <h4><Icon name={g.icon} size={15}/>{g.name}</h4>
    <div class="grid" class:roomy={g.items.some(it => it.short.length > 10)} style:--columns={columns}>
      {#each g.items as it (it.title)}<button title={it.title} onclick={() => open(it)}>{it.short}</button>{/each}
    </div>
  {:else}<p class="muted">No matches.</p>{/each}
{/if}

<style>
  .search { display:flex; align-items:center; position:relative; color:var(--ink-2); }
  .search :global(svg) { position:absolute; left:11px; pointer-events:none; }
  .search input { width:100%; height:34px; padding-left:34px; font-size:13px; }
  h4 { display:flex; align-items:center; gap:8px; margin:15px 0 7px; font:600 16px/1.15 var(--font-display); color:var(--ink); }
  h4 :global(svg) { color:var(--accent); }
  h4::after { content:''; flex:1; height:1px; background:var(--line); margin-left:3px; }
  /* Give the whole group the same minimum width and share spare space in the last row. */
  .grid { --minimum:6.9em; display:flex; flex-wrap:wrap; gap:5px; }
  .grid.roomy { --minimum:8.8em; }
  .grid button {
    flex:1 0 min(100%,max(var(--minimum),calc((100% + 5px) / var(--columns) - 5px)));
    min-height:33px; padding:6px 8px; font:500 12.5px var(--font-ui); line-height:1.2;
    color:var(--ink); background:var(--bg-input); border:1px solid var(--line); border-radius:var(--radius-sm);
  }
  .grid button:is(:hover,:focus-visible) { border-color:var(--accent); background:var(--accent-soft); color:var(--ink); }
  .head { display:flex; align-items:center; gap:10px; margin-bottom:8px; }
  .back { display:inline-flex; align-items:center; min-height:32px; font-size:13px; font-weight:500; color:var(--accent); white-space:nowrap; }
  h3 { margin:0; font:600 20px/1.2 var(--font-display); color:var(--h1); }
  .topic { line-height:1.5; user-select:text; }
  .topic p { margin:8px 0; }
  table { width:100%; border-collapse:collapse; margin:4px 0 12px; }
  th,td { padding:6px 8px 6px 0; border-bottom:1px solid var(--line); text-align:left; vertical-align:top; font-weight:400; }
  tbody th { width:36%; font-weight:600; }
  thead th { font-size:12px; color:var(--ink-2); }
  .muted { color:var(--ink-2); }
</style>
