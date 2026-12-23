<script lang="ts">
  // A pannable, zoomable stage (drag to pan, scroll or pinch to zoom) for the webs.
  // It moves like the battlemap: scroll to zoom where the pointer is, drag to move.
  import type { Snippet } from 'svelte';
  import Scenery from '../components/Scenery.svelte';
  import {app} from '../store.svelte';
  import {readTable} from '../../modules/vtt/tablePrefs';

  let { width, height, children }: { width: number; height: number; children: Snippet } = $props();
  let el = $state<HTMLDivElement>();
  let size = $state({ w: 800, h: 600 });
  let view = $state({ x: 0, y: 0, k: 1 });
  let fitted = '';
  const speed = $derived(readTable(app.settings.vttV1).zoomSpeed / 100);

  $effect(() => {
    const key = `${width}x${height}x${size.w}x${size.h}`;
    if (key === fitted || !size.w) return;
    fitted = key;
    // Clear of the choices along the top and the key at the bottom.
    const top = 170, room = size.h - top - 70;
    const k = Math.min(1.4, Math.max(0.15, Math.min((size.w - 80) / Math.max(1, width), room / Math.max(1, height))));
    view = { k, x: (size.w - width * k) / 2, y: top + (room - height * k) / 2 };
  });

  function wheel(e: WheelEvent) {
    e.preventDefault();
    const r = el!.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    if (e.deltaY) {
      const k = Math.min(3, Math.max(0.1, view.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015) * speed)));
      view = { k, x: px - ((px - view.x) / view.k) * k, y: py - ((py - view.y) / view.k) * k };
    }
  }
  /** Whether the last press moved the web, so letting go over a card doesn't open it. */
  let dragged = false;
  function down(e: PointerEvent) {
    if (e.button > 1) return;
    dragged = false;
    const sx = e.clientX, sy = e.clientY, ox = view.x, oy = view.y;
    const move = (ev: PointerEvent) => {
      // A small slip while clicking a card still opens it.
      if (!dragged && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
      dragged = true;
      view = { ...view, x: ox + ev.clientX - sx, y: oy + ev.clientY - sy };
    };
    const up = () => (window.removeEventListener('pointermove', move), window.removeEventListener('pointerup', up));
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="stage" bind:this={el} bind:clientWidth={size.w} bind:clientHeight={size.h} onwheel={wheel} onpointerdown={down}
  onclickcapture={(e) => dragged && (e.stopPropagation(), e.preventDefault())}>
  <Scenery x={view.x} y={view.y} />
  <div class="layer" style:transform={`translate(${view.x}px, ${view.y}px) scale(${view.k})`} style:width={`${width}px`} style:height={`${height}px`}>
    {@render children()}
  </div>
</div>

<style>
  .stage {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
  }
  .stage:active {
    cursor: grabbing;
  }
  .layer {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
</style>
