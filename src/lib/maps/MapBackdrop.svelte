<script lang="ts">
  // Behind a map: its own picture, blurred until only the colours are left, under a field of dots.
  let {picture,x=0,y=0}:{picture?:HTMLImageElement;x?:number;y?:number}=$props();
  let canvas=$state<HTMLCanvasElement>();
  // A tiny copy blurs for free, where blurring a 4096 px painting on every pan would not.
  $effect(()=>{
    const pen=canvas?.getContext('2d');
    if(!canvas||!pen||!picture?.naturalWidth)return;
    canvas.width=48;canvas.height=Math.max(1,Math.round(48*picture.naturalHeight/picture.naturalWidth));
    pen.drawImage(picture,0,0,canvas.width,canvas.height);
  });
</script>

<div class="backdrop" aria-hidden="true">
  <canvas bind:this={canvas}></canvas>
  <div class="dots" style:transform={`translate(${x%22}px,${y%22}px)`}></div>
</div>

<style>
  .backdrop,.dots{position:absolute;inset:0;overflow:hidden;pointer-events:none}
  .backdrop{background:var(--bg-app)}
  canvas{position:absolute;inset:-12%;width:124%;height:124%;object-fit:cover;filter:blur(46px) saturate(1.25);opacity:.5}
  .dots{background-image:radial-gradient(circle at 2px 2px,color-mix(in srgb,var(--ink) 34%,transparent) 1.15px,transparent 1.6px);background-size:22px 22px}
  /* Slides without being drawn again, so it reaches one dot past every edge. */
  .dots{inset:-22px;will-change:transform}
</style>
