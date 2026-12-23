<script lang="ts">
  // Scenery behind a battlemap, out of focus, so the map seems to lie somewhere. The dots move with the map.
  let {picture,blur,dots,tint='',strength=0,x=0,y=0}:{picture:string;blur:number;dots:boolean;/** The map's light. */ tint?:string;strength?:number;x?:number;y?:number}=$props();
</script>
<div class="scenery" aria-hidden="true">
  <img alt="" src={picture} style:--blur={blur*.09+'cqmax'}/>
  {#if tint}<div class="tint" style:background={tint} style:opacity={strength/100}></div>{/if}
  <div class="shade"></div>
  {#if dots}<div class="dots" style:background-position={`${x%22}px ${y%22}px`}></div>{/if}
</div>
<style>
.scenery,.scenery>div{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.scenery{container-type:size;background:#26302a;isolation:isolate}
/* Larger than the room, so the blur never fades at the edges. */
img{--over:calc(var(--blur)*2.5);position:absolute;left:calc(var(--over)*-1);top:calc(var(--over)*-1);width:calc(100% + var(--over)*2);height:calc(100% + var(--over)*2);max-width:none;object-fit:cover;filter:blur(var(--blur)) brightness(1.12) saturate(1.1);will-change:transform}
.tint{mix-blend-mode:multiply}
.shade{background:radial-gradient(ellipse at center,#0000 60%,#0003)}
.dots{background-image:radial-gradient(circle at 2px 2px,#fff5 1.1px,#0000 1.6px);background-size:22px 22px}
</style>
