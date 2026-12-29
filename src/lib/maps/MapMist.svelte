<script lang="ts">
  // The DM sees through the mist. Players don't.
  import {finishes} from './cartography';
  import {drawMist,type Dab} from './mist';
  let {dabs,aspect,tone}:{dabs:Dab[];aspect:number;tone:string}=$props();
  let canvas=$state<HTMLCanvasElement>();
  $effect(()=>{
    const pen=canvas?.getContext('2d'),now=dabs,colour=tone;
    if(!canvas||!pen)return;
    const view=canvas.ownerDocument.defaultView!,surface=canvas;
    const w=Math.max(1,Math.min(1440,Math.round(2400/aspect))),h=Math.max(1,Math.round(w*aspect));
    const [r,g,b]=colour.match(/\d+/g)?.map(Number)??[];
    const dark=.21*r+.72*g+.07*b<122;
    const frame=view.requestAnimationFrame(()=>{
      if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h}
      const pale=finishes.clear.ink,deep=finishes.midnight.paper;
      drawMist(pen,w,h,now,dark?pale:deep);
      // Hatch only covered areas. The separate player display keeps its solid cloud cover.
      pen.save();
      pen.globalCompositeOperation='source-atop';
      pen.strokeStyle=dark?deep:pale;
      pen.globalAlpha=.48;
      pen.beginPath();
      for(let x=-h;x<w;x+=16){pen.moveTo(x,0);pen.lineTo(x+h,h)}
      pen.stroke();
      pen.restore();
    });
    return ()=>view.cancelAnimationFrame(frame);
  });
</script>

<canvas class="mist" bind:this={canvas} aria-hidden="true"></canvas>

<style>canvas{position:absolute;inset:0;width:100%;height:100%;opacity:.62;pointer-events:none}</style>
