<script lang="ts">
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { Relation } from '../types';
  import PanZoom from './PanZoom.svelte';
  import NodeCard from './NodeCard.svelte';
  import { CARD_H, CARD_W, kinEdges, layoutFamily } from './family';

  let rels = $state<Relation[]>([]);
  api.listRelations().then((r) => (rels = r));
  const edges = $derived(kinEdges(rels));
  const people = $derived.by(() => {
    const count = new Map<string, number>();
    for (const e of edges) for (const id of [e.a, e.b]) count.set(id, (count.get(id) ?? 0) + 1);
    return [...count.entries()].filter(([id]) => app.pageById.has(id)).sort((a, b) => b[1] - a[1]).map(([id]) => app.pageById.get(id)!);
  });
  let focus = $state('');
  const current = $derived(focus && people.some((p) => p.id === focus) ? focus : (people[0]?.id ?? ''));
  const tree = $derived(current ? layoutFamily(current, edges) : null);
  const pos = $derived(new Map((tree?.nodes ?? []).map((n) => [n.id, n])));
</script>

{#if !people.length}
  <div class="empty">
    <h2 class="display">No families yet</h2>
    <p class="muted">Add a relationship on a character's page with the Family attitude, or a label like mother, son, wife or brother. The tree builds itself from those.</p>
  </div>
{:else if tree}
  <div class="pick">
    <span class="label">Family of</span>
    <select class="input" value={current} onchange={(e) => (focus = e.currentTarget.value)}>
      {#each people as p (p.id)}<option value={p.id}>{p.title}</option>{/each}
    </select>
  </div>
  <PanZoom width={tree.width} height={tree.height}>
    <svg class="lines" width={tree.width} height={tree.height}>
      {#each tree.links as l}
        {@const a = pos.get(l.from)}
        {@const b = pos.get(l.to)}
        {#if a && b}
          {#if l.kind === 'parent'}
            {@const x1 = a.x + CARD_W / 2}
            {@const y1 = a.y + CARD_H}
            {@const x2 = b.x + CARD_W / 2}
            {@const y2 = b.y}
            <path class="parent" d={`M${x1},${y1} V${(y1 + y2) / 2} H${x2} V${y2}`} />
          {:else if a.y === b.y}
            {@const l1 = a.x < b.x ? a : b}
            {@const r1 = a.x < b.x ? b : a}
            <path class={l.kind} d={`M${l1.x + CARD_W},${l1.y + CARD_H / 2 - (l.kind === 'spouse' ? 3 : 0)} H${r1.x}`} />
            {#if l.kind === 'spouse'}<path class="spouse" d={`M${l1.x + CARD_W},${l1.y + CARD_H / 2 + 3} H${r1.x}`} />{/if}
          {:else}
            <path class="kin" d={`M${a.x + CARD_W / 2},${a.y + CARD_H / 2} L${b.x + CARD_W / 2},${b.y + CARD_H / 2}`} />
          {/if}
        {/if}
      {/each}
    </svg>
    {#each tree.nodes as n (n.id)}
      {@const p = app.pageById.get(n.id)}
      {#if p}<NodeCard page={p} x={n.x} y={n.y} w={CARD_W} h={CARD_H} focus={n.id === current} />{/if}
    {/each}
  </PanZoom>
  <div class="legend muted"><span><i class="lp"></i>parent and child</span><span><i class="ls"></i>married</span><span><i class="lb"></i>siblings</span><span><i class="lk"></i>other family</span></div>
{/if}

<style>
  .lines {
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
  }
  path {
    fill: none;
    stroke-width: 2;
  }
  .parent {
    stroke: color-mix(in srgb, var(--accent) 75%, transparent);
  }
  .spouse {
    stroke: color-mix(in srgb, var(--accent) 90%, transparent);
    stroke-width: 1.6;
  }
  .sibling {
    stroke: color-mix(in srgb, var(--ink) 45%, transparent);
    stroke-dasharray: 6 5;
  }
  .kin {
    stroke: color-mix(in srgb, var(--ink) 30%, transparent);
    stroke-dasharray: 2 5;
  }
  .pick {
    position: absolute;
    top: 74px;
    left: 18px;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .pick .input {
    width: 220px;
  }
  .legend {
    position: absolute;
    bottom: 14px;
    left: 18px;
    display: flex;
    gap: 16px;
    font-size: 13px;
    z-index: 5;
  }
  .legend i {
    display: inline-block;
    width: 22px;
    height: 0;
    margin-right: 6px;
    vertical-align: middle;
    border-top: 2px solid color-mix(in srgb, var(--accent) 75%, transparent);
  }
  .legend .ls {
    border-top: 4px double color-mix(in srgb, var(--accent) 90%, transparent);
  }
  .legend .lb {
    border-top: 2px dashed color-mix(in srgb, var(--ink) 45%, transparent);
  }
  .legend .lk {
    border-top: 2px dotted color-mix(in srgb, var(--ink) 40%, transparent);
  }
  .empty {
    margin: auto;
    max-width: 460px;
    text-align: center;
  }
</style>
