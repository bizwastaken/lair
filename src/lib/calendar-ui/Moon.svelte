<script lang="ts">
  // A moon drawn at its phase: 0 is new, 0.5 is full.
  let { at, size = 16, title = '' }: { at: number; size?: number; title?: string } = $props();
  const waning = $derived(at > 0.5);
  const f = $derived(waning ? 1 - at : at);
  const rx = $derived(Math.abs(Math.cos(2 * Math.PI * f)) * 9);
</script>

<svg width={size} height={size} viewBox="-10 -10 20 20" role="img" aria-label={title}>
  {#if title}<title>{title}</title>{/if}
  <circle r="9" />
  <path transform={waning ? 'scale(-1,1)' : undefined} d="M0,-9A9,9 0 0 1 0,9A{rx},9 0 0 {f < 0.25 ? 0 : 1} 0,-9" />
</svg>

<style>
  svg { flex: none; display: block; }
  circle { fill: var(--parchment-ink); stroke: var(--ink-3); stroke-width: 1; }
  path { fill: var(--parchment); }
</style>
