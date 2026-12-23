<script lang="ts">
  // Draws the weather over whatever it is put in. The TV has its own window, so the clock and sizes come from there.
  import {blow,paint,scatter,type Sky,type Travel} from './weather';
  let {kind,strength,wind}:{kind:Sky;strength:number;/** -100 blows left, 100 blows right. */ wind:number}=$props();
  let canvas=$state<HTMLCanvasElement>();
  $effect(()=>{
    const el=canvas,win=el?.ownerDocument.defaultView,ctx=el?.getContext('2d');
    if(!el||!win||!ctx)return;
    const sky=kind,flakes=scatter(sky);
    let w=0,h=0,frame=0,last=0,t=40,to:Travel={x:0,y:0},puff:HTMLCanvasElement|undefined;
    if(sky==='mist'||sky==='wind'||sky==='blizzard'){
      const ink=sky==='wind'?'214,192,150':sky==='blizzard'?'240,245,250':'228,232,230';
      puff=el.ownerDocument.createElement('canvas');puff.width=puff.height=256;
      const c=puff.getContext('2d')!,g=c.createRadialGradient(128,128,0,128,128,128);
      g.addColorStop(0,`rgba(${ink},.8)`);g.addColorStop(.5,`rgba(${ink},.36)`);g.addColorStop(1,`rgba(${ink},0)`);
      c.fillStyle=g;c.fillRect(0,0,256,256);
    }
    const draw=()=>{if(w&&h)paint(ctx,sky,flakes,w,h,t,to,wind,strength/100,puff)};
    const measure=()=>{
      w=el.clientWidth;h=el.clientHeight;
      // Sharp enough for falling things, without asking too much of a 4K screen.
      const fine=Math.min(win.devicePixelRatio||1,Math.sqrt(2.8e6/Math.max(1,w*h)));
      el.width=Math.round(w*fine);el.height=Math.round(h*fine);
      ctx.setTransform(fine,0,0,fine,0,0);draw();
    };
    const step=(now:number)=>{
      const dt=last?Math.min(.05,(now-last)/1000):0;
      last=now;t+=dt;to=blow(sky,wind,t,dt,to);draw();
      frame=win.requestAnimationFrame(step);
    };
    const sizes=new (win as unknown as typeof globalThis).ResizeObserver(measure);
    sizes.observe(el);measure();
    if(!win.matchMedia('(prefers-reduced-motion:reduce)').matches)frame=win.requestAnimationFrame(step);
    return ()=>{win.cancelAnimationFrame(frame);sizes.disconnect()};
  });
</script>
<canvas class="weather" data-kind={kind} bind:this={canvas} aria-hidden="true"></canvas>
<style>.weather{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}</style>
