<script lang="ts">
  import {tv} from './tv.svelte';
  import {pickImage} from '../../lib/image';
  import Icon from '../../lib/components/Icon.svelte';
  let {id,name}:{id:string;name:string}=$props();
  const here=$derived(tv.key===id);
  function send(){
    tv.clear();
    tv.key=id;
  }
  async function choose(){
    const src=await pickImage(3840);
    if(src)tv.push({kind:'picture',src,title:''});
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
  <button class="btn small ghost close" onclick={()=>tv.close()}>Close TV</button>
</div>
<style>
.tvbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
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
</style>
