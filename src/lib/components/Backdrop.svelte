<script lang="ts" module>
  // Built-in painted-light backdrops, one palette per setting. Each palette is
  // [base, glow 1, glow 2, glow 3]. A world's own image replaces them.
  export const PALETTES: Record<string, [string, string, string, string]> = {
    Fantasy: ['#121a12', '#3f5a33', '#8a8f63', '#26382a'],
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
  {:else}
    <div class="glow g1"></div>
    <div class="glow g2"></div>
    <div class="glow g3"></div>
    <div class="glow g4"></div>
  {/if}
  <div class="grain"></div>
  <div class="dots"></div>
  <div class="veil"></div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    background: var(--b0);
    transition: background 1.2s ease;
  }
  .photo {
    position: absolute;
    inset: -40px;
    background-size: cover;
    background-position: center;
    filter: blur(22px) saturate(1.1);
    transform: scale(1.06);
  }
  .glow {
    position: absolute;
    border-radius: 50%;
    filter: blur(70px);
    opacity: 0.75;
    transition: background 1.2s ease;
    will-change: transform;
  }
  .g1 {
    width: 70vw;
    height: 70vh;
    left: -10vw;
    top: -15vh;
    background: radial-gradient(closest-side, var(--b1), transparent);
    animation: drift1 38s ease-in-out infinite alternate;
  }
  .g2 {
    width: 55vw;
    height: 60vh;
    right: -8vw;
    top: 10vh;
    background: radial-gradient(closest-side, var(--b2), transparent);
    opacity: 0.45;
    animation: drift2 46s ease-in-out infinite alternate;
  }
  .g3 {
    width: 80vw;
    height: 55vh;
    left: 10vw;
    bottom: -25vh;
    background: radial-gradient(closest-side, var(--b3), transparent);
    animation: drift3 52s ease-in-out infinite alternate;
  }
  .g4 {
    width: 30vw;
    height: 30vh;
    left: 40vw;
    top: 30vh;
    background: radial-gradient(closest-side, var(--b2), transparent);
    opacity: 0.25;
    animation: drift2 30s ease-in-out infinite alternate-reverse;
  }
  @keyframes drift1 {
    to {
      transform: translate(8vw, 6vh) scale(1.1);
    }
  }
  @keyframes drift2 {
    to {
      transform: translate(-10vw, 8vh) scale(0.92);
    }
  }
  @keyframes drift3 {
    to {
      transform: translate(-6vw, -8vh) scale(1.08);
    }
  }
  .grain {
    position: absolute;
    inset: 0;
    opacity: 0.07;
    background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
  }
  .dots {
    position: absolute;
    inset: 0;
    opacity: 0.35;
    background-image: radial-gradient(rgba(255, 255, 255, 0.09) 1px, transparent 1.2px);
    background-size: 22px 22px;
  }
  .veil {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse at center, transparent 30%, rgba(0, 0, 0, 0.55) 100%),
      rgba(0, 0, 0, var(--dim));
  }
</style>
