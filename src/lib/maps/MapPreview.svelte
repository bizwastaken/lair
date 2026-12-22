<script lang="ts">
  // A miniature of a nested map with its pins, and the party when they are inside.
  import {app} from '../store.svelte';
  import type {MapPin} from '../types';
  import PartyFlag from './PartyFlag.svelte';
  let {image,pins,party}:{image:string;pins:MapPin[];party?:{x:number;y:number}}=$props();
</script>

<span class="preview">
  <img src={app.asset(image)} alt="" draggable="false" loading="lazy"/>
  {#each pins as pin (pin.id)}<i style:left={pin.x*100+'%'} style:top={pin.y*100+'%'}></i>{/each}
  {#if party}<b style:left={party.x*100+'%'} style:top={party.y*100+'%'}><PartyFlag size={30}/></b>{/if}
</span>

<style>
  .preview,img{display:block;width:100%}
  .preview{position:relative;overflow:hidden}
  i,b{position:absolute}
  i{width:7px;height:7px;margin:-3.5px;border-radius:50%;background:var(--accent);border:1px solid var(--chart-paper)}
  b{transform:translate(-13%,-94%)}
</style>
