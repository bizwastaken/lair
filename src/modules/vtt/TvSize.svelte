<script lang="ts">
  // How big the TV is, so a map square can match a mini's base. Works before the player screen is open.
  import {tv} from './tv.svelte';
  import {squaresShown} from './tvView';
  let measured=$state<number|undefined>();
  const fits=$derived(squaresShown(tv.setup,tv.fullSize,tv.screen));
  const sized=(diagonal:number)=>tv.remember({diagonal,calibration:1});
  function correct(){
    if(!measured||measured<1)return;
    tv.remember({calibration:tv.setup.calibration*152.4/measured});
    measured=undefined;tv.ruler=false;
  }
</script>
<div class="tvsize" role="group" aria-label="Screen size">
  <span class="seg">
    {#each [32,43,50,55,65,75] as n}<button aria-pressed={tv.setup.diagonal===n} onclick={()=>sized(n)}>{n}″</button>{/each}
  </span>
  <label>Other <input type="number" min="10" max="120" step=".1" aria-label="Screen diagonal in inches" value={tv.setup.diagonal} onchange={e=>{
    const n=+e.currentTarget.value;
    if(n>=10&&n<=120)sized(n);else e.currentTarget.value=String(tv.setup.diagonal);
  }}/> inches, corner to corner</label>
  <label>One square <select class="input" value={String(tv.setup.square)} onchange={e=>tv.remember({square:+e.currentTarget.value})}>
    <option value="25.4">1 inch</option><option value="25">25 mm</option><option value="30">30 mm</option>
  </select></label>
  {#if tv.open}
    <button class="btn small" aria-pressed={tv.ruler} onclick={()=>tv.ruler=!tv.ruler}>{tv.ruler?'Hide test bar':'Show test bar'}</button>
    {#if tv.ruler}
      <form onsubmit={e=>{e.preventDefault();correct()}}><label>The bar measures <input type="number" min="1" step="any" bind:value={measured}/> mm</label><button class="btn small primary" disabled={!measured||measured<1}>Correct</button></form>
    {/if}
  {/if}
  <span class="fits">Mini scale shows {fits.across} × {fits.down} squares: the dashed frame on the map.{#if tv.open&&tv.setup.mode==='full'}{' '}The TV is on Full map, which ignores the size.{/if}</span>
</div>
<style>
.tvsize,form{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.tvsize{padding:8px 15px;background:var(--bg-raised);border-bottom:1px solid var(--line-strong);font:13px var(--font-ui);color:var(--ink)}
.seg{display:inline-flex;border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden}
.seg button{font:inherit;color:inherit;padding:4px 9px}
.seg button[aria-pressed=true]{background:color-mix(in srgb,var(--accent) 15%,transparent);color:var(--accent);font-weight:600}
label{display:inline-flex;align-items:center;gap:6px}
input[type=number]{width:70px;background:var(--bg-input);color:inherit;border:1px solid var(--line);padding:4px}
select.input{width:auto;font-size:13px;padding:4px}
.fits{color:var(--ink-2)}
</style>
