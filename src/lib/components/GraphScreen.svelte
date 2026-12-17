<script lang="ts">
  // Relationship graph of every page, drawn with WebGL (sigma.js).
  import { onMount } from 'svelte';
  import Graph from 'graphology';
  import Sigma from 'sigma';
  import forceAtlas2 from 'graphology-layout-forceatlas2';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import Icon from './Icon.svelte';

  let host: HTMLDivElement;
  let hidden = $state<Record<string, boolean>>({});
  let renderer: Sigma | undefined;
  let empty = $state(false);

  // sigma draws on a canvas, so it needs real colours rather than CSS variables.
  function ink(alpha: number) {
    const hex = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#d8d3c7';
    const n = parseInt(hex.slice(1), 16);
    return alpha >= 1 ? hex : `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }

  async function build() {
    renderer?.kill();
    const data = await api.graph();
    const g = new Graph({ multi: false, type: 'undirected' });
    const nodes = data.nodes.filter((n) => !hidden[n.type_id]);
    empty = nodes.length === 0;
    nodes.forEach((n, i) => {
      const t = app.typeById.get(n.type_id);
      const a = (i / Math.max(1, nodes.length)) * Math.PI * 2;
      g.addNode(n.id, { label: n.title, x: Math.cos(a) * 10, y: Math.sin(a) * 10, size: 5, color: t?.color ?? '#999' });
    });
    for (const [a, b] of data.edges) if (g.hasNode(a) && g.hasNode(b) && a !== b && !g.hasEdge(a, b)) g.addEdge(a, b, { color: ink(0.18), size: 1.2 });
    g.forEachNode((n) => g.setNodeAttribute(n, 'size', 4 + Math.min(10, g.degree(n) * 1.4)));
    if (g.order > 1) forceAtlas2.assign(g, { iterations: 300, settings: { ...forceAtlas2.inferSettings(g), gravity: 1.2, scalingRatio: 8 } });
    renderer = new Sigma(g, host, {
      labelColor: { color: ink(1) },
      labelFont: 'system-ui, Segoe UI, sans-serif',
      labelSize: 12,
      labelRenderedSizeThreshold: 0,
      defaultEdgeColor: ink(0.14),
    });
    renderer.on('clickNode', ({ node }) => app.go({ name: 'page', id: node }));
    renderer.on('enterNode', () => (host.style.cursor = 'pointer'));
    renderer.on('leaveNode', () => (host.style.cursor = 'default'));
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
  <div class="bar glass">
    <Icon name="network" size={16} />
    <span class="ttl display">Relationship graph</span>
    <div class="filters">
      {#each app.types as t (t.id)}
        <button class="chip" class:on={!hidden[t.id]} onclick={() => toggle(t.id)}>
          <span class="dot" style:background={t.color}></span>{t.plural}
        </button>
      {/each}
    </div>
  </div>
  <div class="canvas" bind:this={host}></div>
  {#if empty}
    <div class="empty muted">Nothing to map yet. Pages appear here as you create and link them.</div>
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
  }
  .bar {
    position: absolute;
    z-index: 2;
    top: 66px;
    left: 16px;
    right: 16px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 12px;
    color: var(--ink-2);
  }
  .ttl {
    font-size: 19px;
    color: var(--ink);
    margin-right: 8px;
  }
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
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
  .empty {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
  }
</style>
