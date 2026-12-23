<script lang="ts">
  // What sits inside what, from each page's "Inside" (parent) field.
  import { app } from '../store.svelte';
  import type { PageSummary } from '../types';
  import PanZoom from './PanZoom.svelte';
  import Scenery from '../components/Scenery.svelte';
  import NodeCard from './NodeCard.svelte';

  const W = 190;
  const H = 52;
  const DX = 250;
  const DY = 66;

  const kids = $derived.by(() => {
    const m = new Map<string, PageSummary[]>();
    for (const p of app.pages) if (p.parent_id && app.pageById.has(p.parent_id)) m.set(p.parent_id, [...(m.get(p.parent_id) ?? []), p]);
    for (const list of m.values()) list.sort((a, b) => a.title.localeCompare(b.title));
    return m;
  });
  const roots = $derived(app.pages.filter((p) => kids.has(p.id) && !(p.parent_id && app.pageById.has(p.parent_id))).sort((a, b) => a.title.localeCompare(b.title)));
  let rootId = $state('');
  const shown = $derived(rootId ? roots.filter((r) => r.id === rootId) : roots);

  const layout = $derived.by(() => {
    const nodes: { p: PageSummary; x: number; y: number; depth: number }[] = [];
    const links: { x1: number; y1: number; x2: number; y2: number }[] = [];
    let row = 0;
    let maxDepth = 0;
    const place = (p: PageSummary, depth: number, seen: Set<string>): number => {
      maxDepth = Math.max(maxDepth, depth);
      const ch = seen.has(p.id) ? [] : (kids.get(p.id) ?? []);
      seen.add(p.id);
      let y: number;
      if (!ch.length) y = row++ * DY;
      else {
        const ys = ch.map((c) => place(c, depth + 1, seen));
        y = (ys[0] + ys[ys.length - 1]) / 2;
        for (const cy of ys) links.push({ x1: depth * DX + W, y1: y + H / 2, x2: (depth + 1) * DX, y2: cy + H / 2 });
      }
      nodes.push({ p, x: depth * DX, y, depth });
      return y;
    };
    for (const r of shown) {
      place(r, 0, new Set());
      row += 0.6;
    }
    return { nodes, links, width: maxDepth * DX + W, height: Math.max(H, row * DY) };
  });
</script>

{#if !roots.length}
  <Scenery />
  <div class="empty glass">
    <h2 class="display">Nothing nested yet</h2>
    <p class="muted">Set a page's Inside field (a town inside a region, a shop inside a town) and the hierarchy builds itself.</p>
  </div>
{:else}
  <div class="pick glass">
    <span class="label">Starting from</span>
    <select class="input" value={rootId} onchange={(e) => (rootId = e.currentTarget.value)}>
      <option value="">Everything</option>
      {#each roots as r (r.id)}<option value={r.id}>{r.title}</option>{/each}
    </select>
  </div>
  <PanZoom width={layout.width} height={layout.height}>
    <svg class="lines" width={layout.width} height={layout.height}>
      {#each layout.links as l}
        {@const mx = (l.x1 + l.x2) / 2}
        <path d={`M${l.x1},${l.y1} C${mx},${l.y1} ${mx},${l.y2} ${l.x2},${l.y2}`} />
      {/each}
    </svg>
    {#each layout.nodes as n (n.p.id)}
      <NodeCard page={n.p} x={n.x} y={n.y} w={W} h={H} focus={n.depth === 0} sub={kids.get(n.p.id)?.length ? `${kids.get(n.p.id)!.length} inside` : ''} />
    {/each}
  </PanZoom>
{/if}

<style>
  .lines {
    position: absolute;
    left: 0;
    top: 0;
    overflow: visible;
    filter: drop-shadow(0 0 1.5px #000b);
  }
  path {
    fill: none;
    stroke: var(--on-art);
    stroke-width: 1.8;
  }
  .pick {
    position: absolute;
    top: 74px;
    left: 18px;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 6px 6px 12px;
  }
  .pick .input {
    width: 220px;
  }
  .empty {
    margin: auto;
    max-width: 460px;
    padding: 24px 30px;
    position: relative;
    text-align: center;
  }
</style>
