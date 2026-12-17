<script lang="ts">
  // A pannable, zoomable stage (drag to pan, scroll or pinch to zoom) for the webs.
  import type { Snippet } from 'svelte';

  let { width, height, children }: { width: number; height: number; children: Snippet } = $props();
  let el = $state<HTMLDivElement>();
  let size = $state({ w: 800, h: 600 });
  let view = $state({ x: 0, y: 0, k: 1 });
  let fitted = '';

  $effect(() => {
    const key = `${width}x${height}x${size.w}x${size.h}`;
    if (key === fitted || !size.w) return;
    fitted = key;
    const k = Math.min(1.4, Math.max(0.15, Math.min((size.w - 80) / Math.max(1, width), (size.h - 80) / Math.max(1, height))));
    view = { k, x: (size.w - width * k) / 2, y: (size.h - height * k) / 2 };
  });

  function wheel(e: WheelEvent) {
    e.preventDefault();
    const r = el!.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      const k = Math.min(3, Math.max(0.1, view.k * Math.exp(-e.deltaY * 0.0022)));
      view = { k, x: px - ((px - view.x) / view.k) * k, y: py - ((py - view.y) / view.k) * k };
    }
  }
  function down(e: PointerEvent) {
    if ((e.target as HTMLElement).closest('button, a, select, input')) return;
    const sx = e.clientX, sy = e.clientY, ox = view.x, oy = view.y;
    const move = (ev: PointerEvent) => (view = { ...view, x: ox + ev.clientX - sx, y: oy + ev.clientY - sy });
    const up = () => (window.removeEventListener('pointermove', move), window.removeEventListener('pointerup', up));
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="stage" bind:this={el} bind:clientWidth={size.w} bind:clientHeight={size.h} onwheel={wheel} onpointerdown={down}
  style:background-size={`${24 * view.k}px ${24 * view.k}px`} style:background-position={`${view.x}px ${view.y}px`}>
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
    background-color: color-mix(in srgb, var(--bg-app) 55%, transparent);
    background-image: radial-gradient(circle, color-mix(in srgb, var(--ink) 13%, transparent) 1px, transparent 1.3px);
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
