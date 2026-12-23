<script module lang="ts">
  // Kept while Gamemaster is open, so coming back to the graph finds it as you left it.
  const kept={hidden:{} as Record<string,boolean>,loose:false,steps:1,spots:new Map<string,{x:number;y:number}>(),shape:''};
</script>
<script lang="ts">
  // Relationship graph of every page, drawn with WebGL (sigma.js). Point at a
  // note to see what it touches, or focus on one to lay its links out in rings.
  import { onMount, untrack } from 'svelte';
  import Graph from 'graphology';
  import Sigma from 'sigma';
  import forceAtlas2 from 'graphology-layout-forceatlas2';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import { pageMenu, showMenu } from '../contextmenu.svelte';
  import { attColor } from '../webs/attitudes';
  import { ties, neighbours, around, rings, type Tie } from '../webs/graph';
  import NoteFind from '../webs/NoteFind.svelte';
  import Icon from './Icon.svelte';
  import Scenery from './Scenery.svelte';
  import {readTable} from '../../modules/vtt/tablePrefs';

  let host: HTMLDivElement;
  let hidden = $state(kept.hidden), loose = $state(kept.loose), steps = $state(kept.steps);
  let renderer: Sigma | undefined;
  let list = $state.raw<Tie[]>();
  let corner = $state({ x: 0, y: 0 });
  let pointed: string | undefined;

  const near = $derived(neighbours(list ?? []));
  const focus = $derived(app.view.name === 'graph' && app.view.focus && app.pageById.has(app.view.focus) ? app.view.focus : undefined);
  const found = $derived(focus ? around(near, focus, steps) : undefined);
  const inReach = $derived(app.pages.filter((p) => (found ? found.has(p.id) : loose || near.has(p.id))));
  const shown = $derived(inReach.filter((p) => p.id === focus || !hidden[p.type_id]));
  const kinds = $derived(app.types.map((t) => ({ t, n: inReach.filter((p) => p.type_id === t.id).length })).filter((k) => k.n));
  const looseCount = $derived(app.pages.filter((p) => !near.has(p.id)).length);

  // sigma draws on a canvas, so it needs real colours rather than CSS variables.
  const theme = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  // WebGL blends colours already multiplied by their alpha; otherwise see-through lines glare.
  const clear = (r: number, g: number, b: number, a: number) => `rgba(${Math.round(r * a)},${Math.round(g * a)},${Math.round(b * a)},${a})`;
  const pale = (a: number) => clear(255, 246, 228, a);

  /** Settle everything once, then reuse it until the notes on show or their links change. */
  function settle(g: Graph) {
    const shape = g.nodes().sort().join() + g.size;
    if (shape !== kept.shape) {
      if (g.order > 1) forceAtlas2.assign(g, { iterations: g.order > 1500 ? 200 : 500, settings: { linLogMode: true, outboundAttractionDistribution: true, barnesHutOptimize: g.order > 400, gravity: 0.6, scalingRatio: 3, slowDown: 4, adjustSizes: false } });
      kept.shape = shape;
      kept.spots = new Map(g.mapNodes((id, a) => [id, { x: a.x, y: a.y }]));
    } else g.forEachNode((id) => g.mergeNodeAttributes(id, kept.spots.get(id)!));
  }

  function build() {
    renderer?.kill();
    renderer = undefined;
    pointed = undefined;
    if (!list || !shown.length) return;
    const g = new Graph({ multi: false, type: 'undirected' });
    const order = new Map(app.types.map((t, i) => [t.id, i]));
    const spots = found && rings(near, new Map([...found].filter(([id]) => shown.some((p) => p.id === id))), (a, b) => {
      const pa = app.pageById.get(a)!, pb = app.pageById.get(b)!;
      return (order.get(pa.type_id) ?? 99) - (order.get(pb.type_id) ?? 99) || pa.title.localeCompare(pb.title);
    });
    // Kinds start in their own corner, so the map settles the same way each time.
    shown.forEach((p, i) => {
      const a = ((order.get(p.type_id) ?? 0) / Math.max(1, app.types.length)) * Math.PI * 2 + i * 0.002, r = 60 + (i % 17);
      const at = spots?.get(p.id) ?? { x: Math.cos(a) * r, y: Math.sin(a) * r };
      g.addNode(p.id, { label: p.title, ...at, outward: at.x < 0, color: app.typeById.get(p.type_id)?.color ?? '#999' });
    });
    // In focus, the links that lead outwards stand out from those between notes on a ring.
    const spoke = (t: Tie) => found!.get(t.a) !== found!.get(t.b);
    const quiet = Math.max(0.2, Math.min(0.7, 260 / Math.max(1, list.length)));
    for (const t of list) if (g.hasNode(t.a) && g.hasNode(t.b))
      g.addEdge(t.a, t.b, t.relation
        ? { color: attColor(t.relation.attitude), size: 2.4, relation: true, label: focus ? t.relation.label || t.relation.attitude : undefined }
        : focus ? { color: pale(spoke(t) ? (steps > 1 ? 0.35 : 0.75) : steps > 1 ? 0.06 : 0.16), size: spoke(t) ? 1.5 : 1 } : { color: pale(quiet), size: 1 });
    g.forEachNode((n) => g.setNodeAttribute(n, 'size', n === focus ? 15 : focus ? 8 : 3 + Math.min(13, Math.sqrt(g.degree(n)) * 1.7)));
    if (!spots) settle(g);

    const paper = theme('--bg-raised') || '#fff', text = theme('--ink') || '#222';
    const few = g.order <= 70;
    renderer = new Sigma(g, host, {
      labelColor: { color: text },
      labelFont: 'system-ui, Segoe UI, sans-serif',
      labelSize: app.prefs.webNames,
      // The best connected notes are named first, and the rest as you come closer.
      labelRenderedSizeThreshold: few ? 0 : 9,
      labelDensity: 0.6,
      labelGridCellSize: 130,
      renderEdgeLabels: !!focus,
      edgeLabelSize: 11,
      edgeLabelColor: { color: '#fff6e4' },
      zIndex: true,
      stagePadding: focus ? 130 : 90,
      zoomingRatio: 1 + 0.16 * (readTable(app.settings.vttV1).zoomSpeed / 100),
      nodeReducer: (id, a) => {
        if (!pointed) return few ? { ...a, forceLabel: true } : a;
        if (id === pointed) return { ...a, forceLabel: true, zIndex: 2, size: a.size + 2 };
        if (g.areNeighbors(id, pointed)) return { ...a, forceLabel: g.degree(pointed) <= 40, zIndex: 1 };
        return { ...a, color: clear(70, 66, 56, 0.5), label: null, zIndex: 0 };
      },
      edgeReducer: (id, a) => !pointed ? a : g.hasExtremity(id, pointed)
        ? { ...a, color: a.relation ? a.color : pale(0.95), size: Math.max(1.8, a.size), zIndex: 1 }
        : { ...a, hidden: true },
      // A name on its own slip of paper, readable over any scenery.
      defaultDrawNodeLabel: (pen, node, set) => {
        if (!node.label) return;
        const main = node.key === focus || node.key === pointed;
        pen.font = `${main ? '600 ' : ''}${set.labelSize}px ${set.labelFont}`;
        const wide = pen.measureText(node.label).width + 10;
        // Around a focused note, names point outwards.
        const x = found && node.outward ? node.x - node.size - 4 - wide : node.x + node.size + 4;
        pen.fillStyle = paper;
        pen.beginPath();
        pen.roundRect(x, node.y - 9, wide, 18, 3);
        pen.fill();
        pen.fillStyle = text;
        pen.fillText(node.label, x + 5, node.y + 4);
      },
      // The pointed note keeps its ordinary name slip instead of sigma's white one.
      defaultDrawNodeHover: () => {},
    });
    const r = renderer;
    if (spots) {
      // Keep the focused note in the middle, however few notes surround it.
      const x = Math.max(15, ...[...spots.values()].map((p) => Math.abs(p.x))), y = Math.max(8, ...[...spots.values()].map((p) => Math.abs(p.y)));
      r.setCustomBBox({ x: [-x, x], y: [-y, y] });
      r.refresh();
    }
    r.on('afterRender', () => {
      const at = r.graphToViewport({ x: 0, y: 0 });
      if (at.x !== corner.x || at.y !== corner.y) corner = at;
    });

    // Pull a note to move it; a plain click opens it.
    let held: string | undefined, from = { x: 0, y: 0 }, pulled = false;
    const point = (id?: string) => {
      if (held) return;
      pointed = id;
      host.style.cursor = id ? 'pointer' : '';
      r.refresh({ skipIndexation: true });
    };
    r.on('enterNode', ({ node }) => point(node));
    r.on('leaveNode', () => point());
    r.on('downNode', ({ node, event }) => {
      if ((event.original as MouseEvent).button) return;
      held = node; pulled = false; from = { x: event.x, y: event.y };
      if (!r.getCustomBBox()) r.setCustomBBox(r.getBBox());
    });
    r.on('moveBody', ({ event }) => {
      if (!held) return;
      event.preventSigmaDefault();
      event.original.preventDefault();
      if (!pulled && Math.hypot(event.x - from.x, event.y - from.y) < 5) return;
      pulled = true;
      const at = r.viewportToGraph(event);
      g.mergeNodeAttributes(held, at);
      if (!focus) kept.spots.set(held, at);
    });
    const drop = () => (held = undefined);
    r.on('upNode', drop);
    r.on('upStage', drop);
    r.on('clickNode', ({ node, event }) => { if (!pulled) app.openPage(node, event.original as MouseEvent); });
    r.on('rightClickNode', ({ node, event }) => {
      event.preventSigmaDefault();
      showMenu(event.original as MouseEvent, [
        ...(node === focus ? [] : [{ label: 'Focus on this', icon: 'crosshair', run: () => lookAt(node) }]),
        { label: 'Show as a relation tree', icon: 'git-fork', run: () => app.go({ name: 'graph', tab: 'relations', focus: node }) },
        { sep: true },
        ...pageMenu(node).filter((it) => it.label !== 'Show connections'), // this is that screen
      ]);
    });
  }

  const lookAt = (id?: string) => app.go({ name: 'graph', tab: 'all', focus: id });

  onMount(() => {
    void Promise.all([api.graph(), api.listRelations()]).then(([data, relations]) => (list = ties(app.pages, data.edges, relations)));
    return () => renderer?.kill();
  });
  $effect(() => {
    kept.hidden = hidden; kept.loose = loose; kept.steps = steps;
    void [list, shown, found];
    untrack(build);
  });
</script>

<div class="graph-screen">
  <Scenery x={corner.x} y={corner.y} />
  <div class="canvas" bind:this={host}></div>
  <div class="bar glass">
    <NoteFind pages={app.pages} placeholder="Focus on a note" onpick={lookAt} />
    {#if focus}
      <span>Links away</span>
      <div class="steps">{#each [1, 2, 3] as n}<button class:on={steps === n} aria-pressed={steps === n} onclick={() => (steps = n)}>{n}</button>{/each}</div>
      <button class="btn small" onclick={() => lookAt()}><Icon name="x" size={13} /> Show everything</button>
    {/if}
  </div>
  <div class="filters">
    {#each kinds as { t, n } (t.id)}
      <button class="chip" class:off={hidden[t.id]} aria-pressed={!hidden[t.id]} title={hidden[t.id] ? 'Show' : 'Hide'} onclick={() => (hidden = { ...hidden, [t.id]: !hidden[t.id] })}>
        <span class="dot" style:background={t.color}></span>{t.plural}<small>{n}</small>
      </button>
    {/each}
    {#if !focus && looseCount}
      <button class="chip" aria-pressed={loose} title="Notes that nothing links to" onclick={() => (loose = !loose)}>{loose ? 'Hide' : 'Show'} unlinked<small>{looseCount}</small></button>
    {/if}
  </div>
  {#if list && !shown.length}
    <div class="empty"><p class="glass">{app.pages.length && (kinds.length || looseCount) ? 'Nothing to show with these filters.' : 'Nothing to map yet. Notes appear here as you write and link them.'}
      {#if !app.pages.length}<button class="btn primary small" onclick={()=>app.quickCreate()}><Icon name="plus" size={14}/>Create a note</button>{/if}</p></div>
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
  .bar {
    position: absolute;
    z-index: 5;
    top: 70px;
    left: 18px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px;
    border-radius: 6px;
    font-size: 12.5px;
    color: var(--ink-2);
    white-space: nowrap;
  }
  .steps {
    display: flex;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-sm);
    overflow: hidden;
  }
  .steps button {
    width: 28px;
    height: 28px;
    color: var(--ink-2);
  }
  .steps button.on {
    color: var(--accent-ink);
    background: var(--accent);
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
    pointer-events: none;
  }
  .chip {
    height: 26px;
    font-size: 12px;
    padding: 0 9px;
    pointer-events: auto;
  }
  .chip small {
    color: var(--ink-3);
    font-size: 11px;
  }
  .chip.off {
    color: var(--ink-3);
    background: color-mix(in srgb, var(--bg-raised) 72%, transparent);
  }
  .chip.off .dot {
    background: var(--ink-3) !important;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  .empty p {
    display: grid;
    justify-items: center;
    gap: 12px;
    padding: 14px 20px;
  }
  .empty button {
    pointer-events: auto;
  }
  .empty {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    pointer-events: none;
  }
</style>
