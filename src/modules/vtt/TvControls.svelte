<script lang="ts">
  import {tv} from './tv.svelte';
  import {pickImage} from '../../lib/image';
  import Icon from '../../lib/components/Icon.svelte';
  let {id,name}:{id:string;name:string}=$props();
  const here=$derived(tv.key===id);
  let sizing=$state(false),measured=$state<number|undefined>();
  function send(){
    tv.clear();
    tv.key=id;
  }
  async function choose(){
    const src=await pickImage(3840);
    if(src)tv.push({kind:'picture',src,title:''});
  }
  function correct(){
    if(!measured||measured<1)return;
    tv.remember({calibration:tv.setup.calibration*152.4/measured});
    measured=undefined;tv.ruler=false;
  }
</script>
<div class="tvbar" role="group" aria-label="Player screen">
  <strong class:live={!!tv.card||here&&!tv.black}><Icon name="monitor" size={15}/>{tv.card?(tv.card.kind==='picture'?'Picture on the TV':'Handout on the TV'):tv.black||!tv.key?'TV is black':here?'On the TV now':'TV shows another map'}</strong>
  {#if here}
    <button class="btn small" class:primary={tv.black} title="B on the player screen does the same" onclick={()=>tv.black?tv.showMap():tv.blackout()}>{tv.black?'Show map':'Blackout'}</button>
  {:else}
    <button class="btn small primary" title="Puts this map on the TV, black until you show it" onclick={send}>Put {name} on TV</button>
    {#if tv.key&&!tv.black}<button class="btn small" onclick={()=>tv.blackout()}>Blackout</button>{/if}
  {/if}
  <span class="seg" role="group" aria-label="TV scale">
    <button aria-pressed={tv.setup.mode==='full'} title="Fit the whole map on the TV" onclick={()=>tv.remember({mode:'full'})}>Full map</button>
    <button aria-pressed={tv.setup.mode==='real'} title="One map square matches a mini's base" onclick={()=>tv.remember({mode:'real'})}>Mini scale</button>
  </span>
  <button class="btn small" title="Turn the picture on the TV" onclick={()=>tv.remember({rotation:(tv.setup.rotation+90)%360})}>Turn {tv.setup.rotation}°</button>
  <label title="Darken the TV to cut glare">Dim <input type="range" min="0" max=".8" step=".05" value={tv.setup.dim} oninput={e=>tv.remember({dim:+e.currentTarget.value})}/></label>
  <button class="btn small" title="Show a picture file over the map" onclick={choose}>Show picture</button>
  <button class="btn small" title="Or double-click the player screen" onclick={()=>tv.fullscreen()}>Full screen</button>
  <button class="btn small" aria-expanded={sizing} onclick={()=>{sizing=!sizing;tv.ruler=false}}>TV size</button>
  <button class="btn small ghost close" onclick={()=>tv.close()}>Close TV</button>
</div>
{#if sizing}
  <div class="tvbar">
    <label>Screen diagonal <input type="number" min="10" max="120" step=".1" value={tv.setup.diagonal} onchange={e=>{
      const n=+e.currentTarget.value;
      if(n>=10&&n<=120)tv.remember({diagonal:n,calibration:1});else e.currentTarget.value=String(tv.setup.diagonal);
    }}/> inches</label>
    <label>One square <select class="input" value={String(tv.setup.square)} onchange={e=>tv.remember({square:+e.currentTarget.value})}>
      <option value="25.4">1 inch</option><option value="25">25 mm</option><option value="30">30 mm</option>
    </select></label>
    <button class="btn small" aria-pressed={tv.ruler} onclick={()=>tv.ruler=!tv.ruler}>{tv.ruler?'Hide test bar':'Show test bar'}</button>
    {#if tv.ruler}
      <form onsubmit={e=>{e.preventDefault();correct()}}><label>The bar measures <input type="number" min="1" step="any" bind:value={measured}/> mm</label><button class="btn small primary" disabled={!measured||measured<1}>Correct</button></form>
    {/if}
  </div>
{/if}
<style>
.tvbar,form{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.tvbar{padding:7px 15px;background:var(--bg-raised);border-bottom:1px solid var(--line-strong);font:13px var(--font-ui);color:var(--ink)}
strong{display:inline-flex;gap:6px;align-items:center;min-width:148px;color:var(--ink-2)}
strong.live{color:var(--accent)}
.seg{display:inline-flex;border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden}
.seg button{font:inherit;color:inherit;padding:4px 9px}
.seg button[aria-pressed=true]{background:color-mix(in srgb,var(--accent) 15%,transparent);color:var(--accent);font-weight:600}
.close{margin-left:auto}
label{display:inline-flex;align-items:center;gap:6px}
input{accent-color:var(--accent)}
input[type=range]{width:80px}
input[type=number]{width:70px;background:var(--bg-input);color:inherit;border:1px solid var(--line);padding:4px}
select.input{width:auto;font-size:13px;padding:4px}
</style>
