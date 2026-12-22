<script lang="ts">
  // The DM sees through the mist. Players don't.
  import {drawMist,type Dab} from './mist';
  let {dabs,aspect,tone}:{dabs:Dab[];aspect:number;tone:string}=$props();
  let canvas=$state<HTMLCanvasElement>();
  $effect(()=>{
    const pen=canvas?.getContext('2d'),now=dabs,colour=tone;
    if(!canvas||!pen)return;
    canvas.width=800;canvas.height=Math.max(1,Math.round(800*aspect));
    const frame=requestAnimationFrame(()=>drawMist(pen,canvas!.width,canvas!.height,now,colour));
    return ()=>cancelAnimationFrame(frame);
  });
</script>

<canvas class="mist" bind:this={canvas} aria-hidden="true"></canvas>

<style>canvas{position:absolute;inset:0;width:100%;height:100%;opacity:.62;pointer-events:none}</style>
