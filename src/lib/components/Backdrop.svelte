<script lang="ts" module>
  // Built-in painted-light backdrops, one palette per setting. Each palette is
  // [base, glow 1, glow 2, glow 3]. A world's own image replaces them.
  export const PALETTES: Record<string, [string, string, string, string]> = {
    // Lantern-lit map table: night ink, a warm lantern glow, cool moonlight, moss.
    Fantasy: ['#0d121a', '#a8692a', '#36506e', '#2a4436'],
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
  // Contour lines like a surveyor's map, generated once (seeded, so they never jump).
  function contours(seed: number) {
    let x = seed;
    const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    const out: string[] = [];
    const hills = [
      [260, 220, 9],
      [1180, 640, 11],
      [820, 120, 6],
      [140, 860, 7],
    ];
    for (const [cx, cy, rings] of hills) {
      const wob = Array.from({ length: 7 }, () => rnd() * Math.PI * 2);
      for (let r = 1; r <= rings; r++) {
        const R = r * 38 + rnd() * 6;
        const pts: string[] = [];
        for (let i = 0; i <= 72; i++) {
          const a = (i / 72) * Math.PI * 2;
          const k = 1 + 0.16 * Math.sin(a * 2 + wob[0]) + 0.09 * Math.sin(a * 3 + wob[1] + r * 0.15) + 0.05 * Math.sin(a * 5 + wob[2]);
          pts.push(`${(cx + Math.cos(a) * R * k * 1.25).toFixed(1)},${(cy + Math.sin(a) * R * k).toFixed(1)}`);
        }
        out.push(`M${pts.join('L')}Z`);
      }
    }
    return out;
  }
  const CONTOURS = contours(7);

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
  <svg class="contours" viewBox="0 0 1440 960" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {#each CONTOURS as d, i}<path {d} class:index={i % 5 === 4} />{/each}
  </svg>
  <div class="grain"></div>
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
  .contours {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .contours path {
    fill: none;
    stroke: rgba(239, 230, 210, 0.045);
    stroke-width: 1;
  }
  .contours path.index {
    stroke: rgba(233, 169, 78, 0.07);
    stroke-width: 1.4;
  }
  .veil {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse at 20% 0%, transparent 35%, rgba(0, 0, 0, 0.5) 100%),
      rgba(0, 0, 0, var(--dim));
  }
</style>
