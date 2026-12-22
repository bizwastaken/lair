<script lang="ts" module>
  // One palette per setting: [base, accent, cool, moss]. Only the base is painted now
  // (flat, with faint contour lines); the others are kept for genre accents. A world's own image replaces it.
  export const PALETTES: Record<string, [string, string, string, string]> = {
    // Lantern-lit map table: night ink, a warm lantern glow, cool moonlight, moss.
    Fantasy: ['#10151d', '#a8692a', '#36506e', '#2a4436'],
    'Sci-Fi': ['#0b1020', '#1d3b6b', '#5aa0c8', '#1a2140'],
    Modern: ['#141414', '#3a3a40', '#7d7466', '#22252b'],
    Horror: ['#100b0b', '#4a1c1c', '#5d4a3a', '#1b1414'],
    Historical: ['#17130d', '#5a4528', '#a08a5c', '#2a2116'],
    Grimdark: ['#0e0e0e', '#3b2f2a', '#585048', '#1a1716'],
    'Dark Fantasy': ['#100c14', '#3a2442', '#6b5577', '#1b1424'],
    Mythology: ['#15120b', '#6a5428', '#c2a35d', '#2a2010'],
    'Alternate History': ['#14110e', '#4c3b2d', '#8f7a5c', '#221b15'],
    Dystopian: ['#0f1112', '#2f3a3d', '#6c7a74', '#1a1f20'],
    'Post-Apocalyptic': ['#16110b', '#5d4423', '#a3763b', '#241a10'],
    Survival: ['#0f130f', '#304030', '#6f7f5f', '#1a221a'],
    Western: ['#1a120b', '#6e4324', '#c48a4f', '#2b1c10'],
    Cyberpunk: ['#0d0a16', '#4b1d63', '#e0468f', '#11204a'],
    Solarpunk: ['#0f160f', '#3e6b3a', '#d3c26a', '#1d3a2a'],
    Steampunk: ['#140f0a', '#5b3d1f', '#b38646', '#26190e'],
    Cozy: ['#16110d', '#5b4a35', '#c9a36b', '#2c2219'],
    'Dark Academia': ['#120e0c', '#4a2e22', '#8a6a4a', '#1f1612'],
    Gaslamp: ['#0f0f12', '#3a3442', '#b0925a', '#1a1a22'],
  };
</script>

<script lang="ts">

  let { genre = 'Fantasy', image = '', dim = 0.35 }: { genre?: string; image?: string; dim?: number } = $props();
  const p = $derived(PALETTES[genre] ?? PALETTES.Fantasy);
</script>

<div class="backdrop" style:--b0={p[0]} style:--b1={p[1]} style:--b2={p[2]} style:--b3={p[3]} style:--dim={dim}>
  {#if image}
    <div class="photo" style:background-image={`url("${image}")`}></div>
  {/if}
  {#if image}<div class="veil"></div>{/if}
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    background: var(--bg-note);
  }
  .photo {
    position: absolute;
    inset: -40px;
    background-size: cover;
    background-position: center;
    filter: blur(22px) saturate(1.1);
    transform: scale(1.06);
  }
  .veil {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb,var(--bg-note) calc(100% - 45% * var(--dim)),transparent);
  }
</style>
