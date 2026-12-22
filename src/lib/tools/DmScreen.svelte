<script lang="ts">
  import { app } from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import groups from './dmScreen.json';

  /** Rules to glance at during play: a button for each, search across all of them. */
  let { off, columns }: { off: string[]; columns: number } = $props();
  interface Part { head?: string[]; rows?: string[][]; notes?: string[] }
  interface Item { title: string; short: string; icon: string; sub?: string; blurb?: string; stat?: string; parts: Part[] }
  const all = groups as { name: string; items: Item[] }[];
  const tool = $derived(app.sidekick);
  let query = $state('');
  const text = (group: string, it: Item) => [group, it.title, it.short, it.blurb, ...it.parts.flatMap(p => [...p.head ?? [], ...(p.rows ?? []).flat(), ...p.notes ?? []])].join(' ').toLowerCase();
  const index = all.map(g => ({ ...g, items: g.items.map(it => ({ it, text: text(g.name, it) })) }));
  const shown = $derived.by(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return index.map(g => ({ name: g.name, items: g.items.filter(x => !off.includes(x.it.title) && words.every(w => x.text.includes(w))).map(x => x.it) })).filter(g => g.items.length);
  });
  const topic = $derived(all.flatMap(g => g.items).find(it => it.title === tool.topic));
  function open(it: Item) { tool.topic = it.title; }
</script>

{#if topic}
  <div class="head"><button class="back" onclick={() => tool.topic = ''}><Icon name="chevron-left" size={16}/>DM Screen</button><h3>{topic.title}</h3></div>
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
  <input class="input" type="search" aria-label="Search the DM Screen" placeholder="Search the DM Screen" bind:value={query}
    onkeydown={e => { if (e.key === 'Enter' && query.trim() && shown[0]) { e.preventDefault(); open(shown[0].items[0]); } }}/>
  {#each shown as g (g.name)}
    <h4>{g.name}</h4>
    <div class="grid" style:--columns={columns}>
      {#each g.items as it (it.title)}<button title={it.title} onclick={() => open(it)}><Icon name={it.icon} size={18}/><span>{it.short}</span></button>{/each}
    </div>
  {:else}<p class="muted">Nothing matches.</p>{/each}
{/if}

<style>
  .input { width:100%; height:38px; }
  h4 { margin:14px 0 6px; font:500 13px/1.4 var(--font-ui); color:var(--ink-2); }
  .grid { display:grid; grid-template-columns:repeat(var(--columns),minmax(0,1fr)); gap:6px; }
  .grid button { display:grid; justify-items:center; align-content:center; gap:5px; min-height:58px; padding:8px 3px; font-size:12px; line-height:1.2; color:var(--ink); background:var(--bg-input); border:1px solid var(--line); border-radius:var(--radius-sm); }
  .grid button :global(svg) { color:var(--accent); }
  .grid button:hover { border-color:var(--accent); color:var(--accent); }
  .grid span { max-width:100%; overflow-wrap:anywhere; text-align:center; }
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
