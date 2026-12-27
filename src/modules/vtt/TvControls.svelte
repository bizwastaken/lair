<script lang="ts">
  import {tv} from './tv.svelte';
  import {pickImage} from '../../lib/image';
  import Icon from '../../lib/components/Icon.svelte';
  import TvSize from './TvSize.svelte';
  import TvScreen from './TvScreen.svelte';
  import Switch from '../../lib/settings/Switch.svelte';
  let {id,name,toParty,onclose}:{id:string;name:string;/** Bring the TV to the party. Missing when there is nowhere to go. */ toParty?:()=>void;onclose:()=>void}=$props();
  const here=$derived(tv.key===id);
  let wide=$state(0);
  function send(){
    tv.clear();
    tv.key=id;
  }
  async function choose(){
    const src=await pickImage(3840);
    if(src)tv.push({kind:'picture',src,title:''});
  }
</script>
<div class="tvcard" role="group" aria-label="Player screen">
  <header><strong class:live={tv.open&&(!!tv.card||here&&!tv.black)}>{!tv.open?'Player screen':tv.card?(tv.card.kind==='picture'?'Showing a picture':'Showing a handout'):tv.black||!tv.key?'Map hidden':here?'Map live':'Showing another map'}</strong>
    <button class="shut" title="Close" aria-label="Close" onclick={onclose}><Icon name="x" size={15}/></button></header>
  {#if tv.open&&(tv.scene||tv.card)}
    <div class="peek" bind:clientWidth={wide} style:aspect-ratio={tv.window.width+'/'+tv.window.height} title="What the players see">
      <div style:width={tv.window.width+'px'} style:height={tv.window.height+'px'} style:transform={`scale(${wide/tv.window.width})`}><TvScreen peek/></div>
      {#if tv.black&&!tv.card}<span>Hidden until you select Show map</span>{/if}
    </div>
  {/if}
  {#if !tv.open}
    <button class="btn primary" onclick={()=>{tv.show();if(tv.open)tv.key=id}}>Open player screen</button>
  {:else if here}
    <button class="btn" class:primary={tv.black} title="Shortcut: B" onclick={()=>tv.black?tv.showMap():tv.blackout()}>{tv.black?'Show map':'Hide map'}</button>
  {:else}
    <button class="btn primary" title="The map stays hidden until you select Show map" onclick={send}>Show {name} to players</button>
    {#if tv.key&&!tv.black}<button class="btn" onclick={()=>tv.blackout()}>Hide map</button>{/if}
  {/if}
  <span class="seg" role="group" aria-label="Player screen scale">
    <button aria-pressed={tv.setup.mode==='full'} title="Show the whole map" onclick={()=>tv.remember({mode:'full'})}>Whole map</button>
    <button aria-pressed={tv.setup.mode==='real'} title="One square matches a miniature’s base" onclick={()=>tv.remember({mode:'real'})}>Miniature scale</button>
  </span>
  {#if toParty}<button class="btn" title="Moves the view by whole squares to keep miniatures aligned" onclick={toParty}>Centre on the party</button>{/if}
  <button class="line" aria-expanded={tv.sizing} onclick={()=>{tv.sizing=!tv.sizing;tv.ruler=false}}>Screen size <span>{tv.setup.diagonal}″</span></button>
  {#if tv.sizing}<TvSize/>{/if}
  <div class="line">Grid lines <Switch label="Show the grid on the player screen" on={tv.setup.grid} change={grid=>tv.remember({grid})}/></div>
  {#if tv.open}
    <button class="line" title="Rotate the player screen" onclick={()=>tv.remember({rotation:(tv.setup.rotation+90)%360})}>Rotate <span>{tv.setup.rotation}°</span></button>
    <label class="line" title="Reduce the player screen brightness">Dim <input type="range" min="0" max=".8" step=".05" value={tv.setup.dim} oninput={e=>tv.remember({dim:+e.currentTarget.value})}/></label>
    <button class="line" title="Show a picture in place of the map" onclick={choose}>Show picture</button>
    <button class="line" title="Or double-click the player screen" onclick={()=>tv.fullscreen()}>Full screen</button>
    <button class="line" onclick={()=>tv.close()}>Close player screen</button>
  {/if}
</div>
<style>
.tvcard{position:absolute;z-index:6;top:12px;right:12px;width:min(288px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;display:grid;gap:8px;padding:14px;background:var(--bg-note);border:1px solid var(--line-strong);box-shadow:0 10px 30px #0005;font:13px var(--font-ui);color:var(--ink)}
header{display:flex;align-items:center;justify-content:space-between}
strong{font:600 20px var(--font-display);color:var(--ink)}
strong.live{color:var(--accent)}
button{font:inherit;color:inherit}
.peek{position:relative;overflow:hidden;background:#000;border:1px solid var(--line-strong);border-radius:var(--radius-sm)}
/* The TV's own drawing, made small. The scale also keeps its fixed layer inside this box. */
.peek div{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none}
.peek span{position:absolute;inset:auto 0 0;padding:4px 8px;color:#fff;background:#000b;font-size:12px;text-align:center}
.shut{padding:5px;color:var(--ink-2)}
.seg{display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--line-strong)}
.seg button{padding:6px}
.seg button[aria-pressed=true]{background:color-mix(in srgb,var(--accent) 15%,transparent);color:var(--accent);font-weight:600}
.line{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 4px;text-align:left}
.line span{color:var(--ink-2)}
.line:hover,.shut:hover{color:var(--accent)}
input[type=range]{width:120px;accent-color:var(--accent)}
</style>
