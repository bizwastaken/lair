<script lang="ts">
  // Reference drawer: stat blocks, spells and rules open here as a card beside whatever you're doing.
  import { app } from '../store.svelte';
  import { drawer } from './reference.svelte';
  import ReferenceCard from './ReferenceCard.svelte';

  let {offset=0,pane}:{offset?:number;pane?:string}=$props();
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && !e.defaultPrevented && !pane && !drawer.owner && drawer.item && drawer.close()} />

{#if drawer.item && drawer.owner===pane && !app.playerView}
  {#key drawer.item.entry.slug}
    <aside style:--offset={offset+"px"} class="drawer" class:small={drawer.item.entry.kind!=='monster'}><ReferenceCard entry={drawer.item.entry} close={()=>drawer.close()}/></aside>
  {/key}
{/if}

<style>
  .drawer {
    position: fixed;
    top: 64px;
    right: calc(12px + var(--offset));
    z-index: 60;
    width: min(420px, calc(100vw - 24px));
    max-height: calc(100dvh - 84px);
    overflow: auto;
    box-shadow: var(--shadow);
  }
  .small{width:min(340px, calc(100vw - 24px))}
  @media(max-width:980px){.drawer{right:12px}}
</style>
