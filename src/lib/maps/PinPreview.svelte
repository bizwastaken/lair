<script lang="ts">
  import PlaceHead from './PlaceHead.svelte';
  let {title,kind,icon,colour,picture,summary,x,y,size,marker}:{title:string;kind:string;icon:string;colour:string;picture:string;summary:string;x:number;y:number;size:{w:number;h:number};marker:number}=$props();
  let failed=$state(''),height=$state(0);
  const hasImage=$derived(!!picture&&failed!==picture);
  const width=$derived(Math.max(0,Math.min(268,size.w-24)));
  const gap=$derived(marker/2+16);
  const above=$derived(y>size.h/2);
  const fits=$derived(above?y-marker-44>height:size.h-y-42>height);
  const clamp=(v:number,max:number)=>Math.max(10,Math.min(v,max-10));
  const left=$derived(clamp(fits?x-width/2:x>size.w/2?x-width-gap:x+gap,size.w-width)-x);
  const top=$derived(clamp(fits?above?y-marker-44-height:y+42:y-height/2,size.h-height)-y);
</script>

  <span class="peek" aria-hidden="true" bind:offsetHeight={height} style:width={width+'px'} style:left={left+'px'} style:top={top+'px'}>
    {#if hasImage}<img src={picture} alt="" draggable="false" onerror={()=>failed=picture}/>{/if}
    <PlaceHead {title} {kind} {icon} {colour} preview/>
    {#if summary}<span class="summary">{summary}</span>{/if}
  </span>

<style>
  .peek{position:absolute;display:grid;pointer-events:none;overflow:hidden;text-align:left;color:var(--ink);
    background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  img{display:block;width:100%;aspect-ratio:2/1;object-fit:cover}
  .summary{margin:0 14px 12px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;line-clamp:4;
    font:400 13.5px/1.48 var(--font-ui);overflow:hidden;overflow-wrap:anywhere;white-space:normal}
</style>
