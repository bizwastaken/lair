<script lang="ts">
  import {mapStill} from '../../lib/mapFile';
  // Only the DM sees this: what is over the map on the TV, from any screen.
  import {tv} from './tv.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  let {offset=0}:{offset?:number}=$props();
  const small=$derived(tv.window.width<tv.screen.width-20||tv.window.height<tv.screen.height-90);
</script>
{#if tv.open&&tv.card}
  <div class="onair" role="group" aria-label="On the player screen" style:right={offset+16+'px'}>
    {#if tv.card.kind==='picture'}<img src={tv.card.under?mapStill(tv.card.under.image):tv.card.src} alt=""/>{:else}<Icon name="scroll-text" size={18}/>{/if}
    <span><strong>On the player screen</strong>{tv.card.title||(tv.card.kind==='picture'?'Picture':'Handout')}
      {#if tv.card.kind==='handout'&&tv.crowded}<em>Too long to fit. Split it into two handouts.</em>{/if}
    </span>
    <button class="btn small" title="Rotate towards the players" onclick={()=>tv.remember({cardTurn:(tv.setup.cardTurn+90)%360})}>Turn {tv.setup.cardTurn}°</button>
    {#if small}<button class="btn small" title="Fills the player display" onclick={()=>tv.fullscreen()}>Full screen</button>{/if}
    <button class="btn small primary" onclick={()=>tv.take()}>Stop showing</button>
  </div>
{/if}
<style>
.onair{position:fixed;bottom:16px;z-index:44;display:flex;flex-wrap:wrap;align-items:center;gap:8px;max-width:min(560px,calc(100vw - 32px));padding:8px 10px;background:var(--bg-raised);color:var(--ink);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow);font:13px var(--font-ui)}
img{width:40px;height:40px;object-fit:cover;border-radius:var(--radius-sm)}
span{display:grid;margin-right:auto;max-width:210px;overflow-wrap:anywhere}
strong{font-size:11px;color:var(--accent)}
em{color:var(--danger);font-style:normal}
</style>
