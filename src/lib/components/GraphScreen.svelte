<script lang="ts">
  // Relationship graph of every page, drawn with WebGL (sigma.js).
  import { onMount } from 'svelte';
  import Graph from 'graphology';
  import Sigma from 'sigma';
  import forceAtlas2 from 'graphology-layout-forceatlas2';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import Scenery from './Scenery.svelte';
  import {readTable} from '../../modules/vtt/tablePrefs';

  let host: HTMLDivElement;
  let hidden = $state<Record<string, boolean>>({});
  let renderer: Sigma | undefined;
  let empty = $state(false);
  let corner = $state({ x: 0, y: 0 });

  // sigma draws on a canvas, so it needs real colours rather than CSS variables.
  const theme = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  function ink(alpha: number) {
    const hex = theme('--ink') || '#d8d3c7';
    const n = parseInt(hex.slice(1), 16);
    return alpha >= 1 ? hex : `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }

  async function build() {
    renderer?.kill();
    const data = await api.graph();
    const line = 'rgba(255,246,228,.9)';
    const g = new Graph({ multi: false, type: 'undirected' });
    const nodes = data.nodes.filter((n) => !hidden[n.type_id]);
    empty = nodes.length === 0;
    nodes.forEach((n, i) => {
      const t = app.typeById.get(n.type_id);
      const a = (i / Math.max(1, nodes.length)) * Math.PI * 2;
      g.addNode(n.id, { label: n.title, x: Math.cos(a) * 10, y: Math.sin(a) * 10, size: 5, color: t?.color ?? '#999' });
    });
    for (const [a, b] of data.edges) if (g.hasNode(a) && g.hasNode(b) && a !== b && !g.hasEdge(a, b)) g.addEdge(a, b, { color: line, size: 1.6 });
    g.forEachNode((n) => g.setNodeAttribute(n, 'size', 4 + Math.min(10, g.degree(n) * 1.4)));
    if (g.order > 1) forceAtlas2.assign(g, { iterations: 300, settings: { ...forceAtlas2.inferSettings(g), gravity: 1.2, scalingRatio: 8 } });
    const paper = theme('--bg-raised') || '#fff';
    renderer = new Sigma(g, host, {
      labelColor: { color: ink(1) },
      labelFont: 'system-ui, Segoe UI, sans-serif',
      labelSize: 12,
      labelRenderedSizeThreshold: 0,
      defaultEdgeColor: line,
      // Clear of the tabs along the top and the filters below.
      stagePadding: 90,
      zoomingRatio: 1 + 0.16 * (readTable(app.settings.vttV1).zoomSpeed / 100),
      // A name on its own slip of paper, readable over any scenery.
      defaultDrawNodeLabel: (pen, node, set) => {
        if (!node.label) return;
        pen.font = `${set.labelSize}px ${set.labelFont}`;
        const x = node.x + node.size + 4, wide = pen.measureText(node.label).width + 10;
        pen.fillStyle = paper;
        pen.beginPath();
        pen.roundRect(x, node.y - 9, wide, 18, 3);
        pen.fill();
        pen.fillStyle = ink(1);
        pen.fillText(node.label, x + 5, node.y + 4);
      },
    });
    renderer.on('afterRender', () => {
      const at = renderer!.graphToViewport({ x: 0, y: 0 });
      if (at.x !== corner.x || at.y !== corner.y) corner = at;
    });
    renderer.on('clickNode', ({ node }) => app.go({ name: 'page', id: node }));
    renderer.on('enterNode', () => (host.style.cursor = 'pointer'));
    renderer.on('leaveNode', () => (host.style.cursor = 'grab'));
  }

  onMount(() => {
    build();
    return () => renderer?.kill();
  });

  function toggle(id: string) {
    hidden = { ...hidden, [id]: !hidden[id] };
    build();
  }
</script>

<div class="graph-screen">
  <div class="filters">
    {#each app.types as t (t.id)}
      <button class="chip" class:on={!hidden[t.id]} onclick={() => toggle(t.id)}>
        <span class="dot" style:background={t.color}></span>{t.plural}
      </button>
    {/each}
  </div>
  <Scenery x={corner.x} y={corner.y} />
  <div class="canvas" bind:this={host}></div>
  {#if empty}
    <div class="empty"><p class="glass">Nothing to map yet. Pages appear here as you create and link them.</p></div>
  {/if}
</div>

<style>
  .graph-screen {
    position: relative;
    height: 100%;
  }
  .canvas {
    position: absolute;
    inset: 0;
    cursor: grab;
  }
  .filters {
    position: absolute;
    z-index: 2;
    bottom: 14px;
    left: 18px;
    right: 18px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chip {
    height: 25px;
    font-size: 12px;
  }
  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
  }
  .canvas :global(.sigma-edges) {
    filter: drop-shadow(0 0 1px #000);
  }
  .empty p {
    padding: 14px 20px;
  }
  .empty {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    pointer-events: none;
  }
</style>
