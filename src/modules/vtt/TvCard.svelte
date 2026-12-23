<script lang="ts">
  // A picture or handout over the map. Players see this, so secrets, links and file names stay out.
  import {app} from '../../lib/store.svelte';
  import {render} from '../../lib/markdown';
  import MovingMap from '../../lib/components/MovingMap.svelte';
  import {tv,type TvCard} from './tv.svelte';

  let {card}:{card:TvCard}=$props();
  let paper=$state<HTMLElement>();
  const turned=$derived(tv.setup.cardTurn%180!==0);
  const width=$derived(turned?tv.window.height:tv.window.width);
  const height=$derived(turned?tv.window.width:tv.window.height);
  const html=$derived(card.kind==='handout'?render(card.body,{
    resolve:()=>undefined,showSecrets:false,asset:s=>new URL(app.asset(s),document.baseURI).href
  }):'');

  // Nobody can scroll the TV, so use the largest type that fits.
  function fit(){
    if(!paper)return;
    let low=10,high=Math.max(low,Math.min(width,height)/16);
    const fits=(size:number)=>{
      paper!.style.fontSize=size+'px';
      return paper!.offsetHeight<=height*.94&&paper!.scrollWidth<=paper!.clientWidth+1;
    };
    if(!fits(high)){
      for(let i=0;i<9;i++){const mid=(low+high)/2;if(fits(mid))low=mid;else high=mid}
      tv.crowded=!fits(low);
    }else tv.crowded=false;
  }
  $effect(()=>{
    void html;void width;void height;
    if(!paper)return;
    fit();
    const el=paper;
    // Pictures and fonts arrive after the text.
    el.addEventListener('load',fit,true);
    el.ownerDocument.fonts?.addEventListener('loadingdone',fit);
    return ()=>{
      el.removeEventListener('load',fit,true);
      el.ownerDocument.fonts?.removeEventListener('loadingdone',fit);
    };
  });
</script>
<div class="card" style:width={width+'px'} style:height={height+'px'} style:transform={`translate(-50%,-50%) rotate(${tv.setup.cardTurn}deg)`}>
  {#if card.kind==='picture'}
    {#if card.under}
      {@const {image,width:w,height:h,light}=card.under}
      {@const fit=Math.min(width*.96/w,height*.96/h)}
      <div class="film" style:width={w*fit+'px'} style:height={h*fit+'px'}>
        <MovingMap {image}/>
        {#if light}<img class="light" src={light} alt=""/>{/if}
        <img src={card.src} alt=""/>
      </div>
    {:else}<img src={card.src} alt=""/>{/if}
  {:else}
    <article class="paper folio" bind:this={paper}>
      {#if card.title}<h1>{card.title}</h1>{/if}
      <div class="prose">{@html html}</div>
    </article>
  {/if}
</div>
<style>
.card{position:absolute;left:50%;top:50%;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;overflow:hidden}
img{width:96%;height:96%;min-width:0;min-height:0;object-fit:contain}
/* A world map that moves: the video, its light, then everything drawn on it. */
.film{position:relative;isolation:isolate}
.film img{position:absolute;inset:0;width:100%;height:100%}
.light{mix-blend-mode:multiply}
/* Paper keeps its own colours in every palette, like the parchment folio. */
.paper{box-sizing:border-box;width:min(92%,38em);padding:2em 2.4em;background:#f1e2bf;color:#2e2519;border-radius:3px;overflow-wrap:anywhere;font-family:var(--font-display),Georgia,serif;line-height:1.45}
h1{font:600 1.7em/1.15 var(--font-display),Georgia,serif;text-align:center;margin:0 0 .7em;color:#1d160d}
.prose{font:inherit;color:inherit;max-width:none}
.prose :global(:is(table,code)){font-size:1em}
.prose :global(h1){font-size:1.5em}
.prose :global(h2){font-size:1.35em}
.prose :global(:is(h3,h4,h5,h6)){font-size:1.15em}
.prose :global(a){color:inherit;text-decoration:none;border:0}
.prose :global(.embed-pending){display:none}
.prose :global(img){display:block;width:auto;height:auto;max-width:100%;max-height:18em;margin:.6em auto}
/* Nothing to click on the TV. */
.prose :global(.callout-title){pointer-events:none}
.prose :global(.callout-chevron){display:none}
</style>
