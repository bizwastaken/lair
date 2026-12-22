<script lang="ts">
  // A slider drawn as a string. It swings with the music, and gives a little when you brush it.
  import { app } from '../store.svelte';
  import { sound } from '../tools/audio.svelte';
  let { id, label, value, max = 1, step = 0.01, thick = 1.5, live = () => {}, set }:
    { id: string; label: string; value: number; max?: number; step?: number; thick?: number; live?: (v: number) => void; set: (v: number) => void } = $props();
  // Three humps, pinned at both ends.
  const shape = 'M0 0' + Array.from({ length: 60 }, (_, i) => {
    const x = (i + 1) / 60;
    return `L${(x * 100).toFixed(1)} ${(Math.sin(x * Math.PI * 3) * 8).toFixed(2)}`;
  }).join('');
  let path: SVGPathElement;
  let brushed = 0;
  $effect(() => {
    if (app.prefs.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0, swing = 0;
    const move = (t: number) => {
      swing += (Math.max(sound.swing(id), brushed) - swing) * 0.15;
      brushed *= 0.94;
      path.style.transform = `scaleY(${(swing * Math.cos(t / 34)).toFixed(3)})`;
      frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame);
  });
</script>

<div class="string" role="presentation" onpointerenter={() => (brushed = 0.8)}>
  <svg viewBox="0 -10 100 20" preserveAspectRatio="none" aria-hidden="true"><path bind:this={path} d={shape} stroke-width={thick} /></svg>
  <input type="range" aria-label={label} title={label} min="0" {max} {step} {value} oninput={(e) => live(e.currentTarget.valueAsNumber)} onchange={(e) => set(e.currentTarget.valueAsNumber)} />
</div>

<style>
  .string { position: relative; height: 20px; min-width: 0; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  path { fill: none; stroke: var(--brass); vector-effect: non-scaling-stroke; transform: scaleY(0); }
  input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; appearance: none; -webkit-appearance: none; background: none; cursor: pointer; }
  input::-webkit-slider-runnable-track { height: 20px; background: none; }
  input::-webkit-slider-thumb { -webkit-appearance: none; width: 10px; height: 16px; margin-top: 2px; border-radius: 4px; border: 1px solid var(--binding); background: var(--on-art); }
  input:focus-visible { outline: 2px solid var(--brass); outline-offset: 1px; border-radius: 4px; }
</style>
