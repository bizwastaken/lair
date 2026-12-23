<script lang="ts">
  // Who stands with whom: factions (or everyone) on a ring, joined by their relationships.
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { Relation } from '../types';
  import PanZoom from './PanZoom.svelte';
  import Scenery from '../components/Scenery.svelte';
  import { cardTypeIds } from '../seed';
  import NodeCard from './NodeCard.svelte';
  import { ATTITUDE_COLORS, attColor } from './attitudes';

  const W = 180;
  const H = 52;
  let rels = $state<Relation[]>([]);
  api.listRelations().then((r) => (rels = r));
  // Factions count whatever the DM has renamed them to.
  const factionTypes = $derived(app.types.filter((t) => t.id === cardTypeIds(app.types).get('faction') || /faction|organi[sz]ation|guild|group|house|clan/i.test(t.name + ' ' + t.plural)).map((t) => t.id));
  let everyone = $state(false);
  let hidden = $state<Record<string, boolean>>({});

  const members = $derived.by(() => {
    const linked = new Set(rels.flatMap((r) => [r.a, r.b]));
    return app.pages.filter((p) => linked.has(p.id) && (everyone || factionTypes.includes(p.type_id)));
  });
  const ids = $derived(new Set(members.map((p) => p.id)));
  const links = $derived.by(() => {
    const seen = new Set<string>();
    return rels.filter((r) => {
      if (!ids.has(r.a) || !ids.has(r.b) || r.a === r.b || hidden[r.attitude]) return false;
      const k = [r.a, r.b].sort().join('|') + r.attitude;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  });
  const layout = $derived.by(() => {
    const n = members.length;
    const radius = Math.max(220, (n * (W + 30)) / (2 * Math.PI));
    const pos = new Map<string, { x: number; y: number }>();
    members.forEach((p, i) => {
      const a = (i / Math.max(1, n)) * Math.PI * 2 - Math.PI / 2;
      pos.set(p.id, { x: radius + Math.cos(a) * radius, y: radius + Math.sin(a) * radius * 0.8 });
    });
    return { pos, size: radius * 2 };
  });
  const c = (id: string) => {
    const p = layout.pos.get(id)!;
    return { x: p.x + W / 2, y: p.y + H / 2 };
  };
  const mid = (size: number) => ({ x: size / 2 + W / 2, y: size / 2 + H / 2 });
</script>

<div class="pick">
  <button class="chip" class:on={!everyone} onclick={() => (everyone = false)}>Factions</button>
  <button class="chip" class:on={everyone} onclick={() => (everyone = true)}>Everyone with relationships</button>
</div>

{#if !members.length}
  <Scenery />
  <div class="empty glass">
    <h2 class="display">Nothing to map yet</h2>
    <p class="muted">
      {everyone ? 'Add relationships on your pages and they appear here.' : 'Add relationships between faction pages (Ally, Rival, Hostile and so on) and the web draws itself. Or show everyone with relationships.'}
    </p>
  </div>
{:else}
  <PanZoom width={layout.size + W} height={layout.size * 0.8 + H + 80}>
    <svg class="lines" width={layout.size + W} height={layout.size + H}>
      {#each links as l (l.id)}
        {@const a = c(l.a)}
        {@const b = c(l.b)}
        {@const m = mid(layout.size)}
        {@const qx = (a.x + b.x) / 2 + ((m.x - (a.x + b.x) / 2) * 0.35)}
        {@const qy = (a.y + b.y) / 2 + ((m.y * 0.8 - (a.y + b.y) / 2) * 0.35)}
        <path d={`M${a.x},${a.y} Q${qx},${qy} ${b.x},${b.y}`} stroke={attColor(l.attitude)} class:dash={l.attitude === 'rival' || l.attitude === 'neutral'} />
        {#if l.label}
          <text x={(a.x + b.x) / 4 + qx / 2} y={(a.y + b.y) / 4 + qy / 2}>{l.label}</text>
        {/if}
      {/each}
    </svg>
    {#each members as p (p.id)}
      {@const pt = layout.pos.get(p.id)!}
      <NodeCard page={p} x={pt.x} y={pt.y} w={W} h={H} />
    {/each}
  </PanZoom>
{/if}

<div class="legend">
  {#each Object.entries(ATTITUDE_COLORS) as [id, col]}
    <button class="chip sm" class:on={!hidden[id]} onclick={() => (hidden = { ...hidden, [id]: !hidden[id] })}>
      <span class="sw" style:background={col}></span>{id[0].toUpperCase() + id.slice(1)}
    </button>
  {/each}
</div>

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
    stroke-width: 2.2;
  }
  path.dash {
    stroke-dasharray: 7 6;
  }
  text {
    font: italic 13px var(--font-display, serif);
    text-anchor: middle;
    paint-order: stroke;
    fill: var(--ink);
    stroke: var(--bg-raised);
    stroke-width: 6px;
    stroke-linejoin: round;
  }
  .pick {
    position: absolute;
    top: 74px;
    left: 18px;
    z-index: 5;
    display: flex;
    gap: 6px;
  }
  .legend {
    position: absolute;
    bottom: 14px;
    left: 18px;
    display: flex;
    gap: 6px;
    z-index: 5;
  }
  .sw {
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }
  .empty {
    margin: auto;
    max-width: 460px;
    padding: 24px 30px;
    position: relative;
    text-align: center;
  }
</style>
