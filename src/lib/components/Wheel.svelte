<script lang="ts">
  // The right-click wheel: every map tool one flick away, so the map itself stays clear.
  import {fan,middle,rings,seat,slice,type Choice} from '../wheel';
  let {at,room,choices,hub,extra,title,onclose,onagain}:{
    at:{x:number;y:number};room:{w:number;h:number};choices:Choice[];hub:Choice;
    /** Something under the pointer that can be taken off the map. */ extra?:Choice;
    /** What the wheel is about, when that isn't the whole map. */ title?:string;
    onclose:()=>void;onagain:(e:MouseEvent)=>void;
  }=$props();
  let open=$state(-1);
  const spot=$derived(seat(at,room));
  const n=$derived(choices.length);
  const moved=$derived(Math.hypot(spot.x-at.x,spot.y-at.y)>6);
  function choose(c:Choice,index=-1){
    if(c.sub&&(open!==index||!c.run)){open=index;return}
    onclose();c.run?.();
  }
  const press=(e:KeyboardEvent,c:Choice,index=-1)=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();choose(c,index)}
  };
  const focus=(el:SVGGElement)=>el.focus({preventScroll:true});
</script>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="scrim" onpointerdown={onclose} oncontextmenu={onagain}></div>
{#if moved}<i style:left={at.x+'px'} style:top={at.y+'px'}></i>{/if}
<!-- The glass lies under the words, one piece for each ring. -->
{#snippet glass(shape:string)}
  <div class="frost" style:left={spot.x-rings.size+'px'} style:top={spot.y-rings.size+'px'} style:width={2*rings.size+'px'} style:height={2*rings.size+'px'} style:scale={spot.scale} style:clip-path={shape}></div>
{/snippet}
<div class="under" style:left={spot.x+'px'} style:top={spot.y+'px'} style:width={2*rings.inner[1]*spot.scale+'px'}></div>
{@render glass('circle('+rings.inner[1]+'px)')}
{#if open>=0&&choices[open]?.sub}
  {@const turns=fan(open,n,choices[open].sub!.length)}
  {#key open}{@render glass("path('"+slice(turns[0][0],turns.at(-1)![1],[rings.inner[1]+3,rings.outer[1]],rings.size)+"')")}{/key}
{/if}
<svg role="menu" aria-label="Map tools" tabindex="-1" viewBox="-196 -196 392 392" style:left={spot.x+'px'} style:top={spot.y+'px'} style:width={2*rings.size*spot.scale+'px'}
  oncontextmenu={e=>{e.preventDefault();e.stopPropagation();onclose()}}>
  {#each choices as c,i (c.label)}
    {@const from=(i-.5)/n}
    {@const p=middle(from,from+1/n,rings.inner)}
    <g role="menuitem" tabindex="0" aria-haspopup={c.sub?'menu':undefined} aria-expanded={c.sub?open===i:undefined} class:on={c.on} class:open={open===i}
      onpointerenter={e=>{if(e.pointerType==='mouse')open=c.sub?i:-1}} onclick={()=>choose(c,i)} onkeydown={e=>press(e,c,i)}>
      <path d={slice(from+.003,from+1/n-.003,rings.inner)}/>
      <text x={p.x} y={p.y+5} text-anchor="middle">{c.label}</text>
    </g>
  {/each}
  {#if open>=0&&choices[open]?.sub}
    {@const sub=choices[open].sub!}
    {@const turns=fan(open,n,sub.length)}
    {#key open}
      <g class="fan">
        {#each sub as c,i (c.label)}
          {@const p=middle(turns[i][0],turns[i][1],rings.outer)}
          <g role="menuitem" tabindex="0" class="small" class:on={c.on} onclick={()=>choose(c)} onkeydown={e=>press(e,c)}>
            <path d={slice(turns[i][0]+.002,turns[i][1]-.002,rings.outer)}/>
            <text x={p.x} y={p.y+4} text-anchor="middle">{c.label}</text>
          </g>
        {/each}
      </g>
    {/key}
  {/if}
  <g role="menuitem" tabindex="0" class="hub" class:on={hub.on} use:focus onpointerenter={()=>open=-1} onclick={()=>choose(hub)} onkeydown={e=>press(e,hub)}>
    <circle r={rings.hub}/><text y="5" text-anchor="middle">{hub.label}</text>
  </g>
</svg>
{#if title&&!extra}<span class="extra title" style:left={spot.x+'px'} style:top={Math.min(room.h-20,spot.y+(rings.size+2)*spot.scale)+'px'}>{title}</span>{/if}
{#if extra}
  <button class="extra" style:left={spot.x+'px'} style:top={Math.min(room.h-20,spot.y+(rings.size+2)*spot.scale)+'px'} onclick={()=>choose(extra)}>{extra.label}</button>
{/if}
<style>
.scrim{position:absolute;inset:0;z-index:7}
svg{position:absolute;z-index:8;translate:-50% -50%;overflow:visible;pointer-events:none;outline:0;animation:turn .16s cubic-bezier(.2,.8,.3,1)}
@keyframes turn{from{opacity:0;scale:.82;rotate:-14deg}}
.fan{animation:fan .12s ease-out}
@keyframes fan{from{opacity:0;scale:.93}}
.frost{position:absolute;z-index:7;pointer-events:none;backdrop-filter:blur(9px) saturate(1.3);animation:clear .14s ease-out}
.under{position:absolute;z-index:7;aspect-ratio:1;translate:-50% -50%;border-radius:50%;pointer-events:none;box-shadow:0 10px 34px #0006,0 0 0 1px color-mix(in srgb,var(--ink) 14%,transparent);animation:clear .14s ease-out}
@keyframes clear{from{opacity:0}}
@media (prefers-reduced-motion:reduce){svg,.fan,.frost,.under{animation:none}}
g[role]{pointer-events:auto;cursor:pointer;outline:0}
path,circle{fill:color-mix(in srgb,var(--bg-raised) 50%,transparent);stroke:color-mix(in srgb,var(--ink) 16%,transparent);stroke-width:1;transition:fill .1s}
text{font:600 15px var(--font-display);fill:var(--ink);pointer-events:none;user-select:none}
.small text{font:500 12.5px var(--font-ui)}
.on>path,.on>circle{fill:color-mix(in srgb,color-mix(in srgb,var(--accent) 34%,var(--bg-raised)) 58%,transparent)}
.on>text{fill:var(--accent)}
/* A soft highlight, like the right-click menu's. The words keep their colour. */
.open>path,g[role]:hover>path,g[role]:hover>circle,g[role]:focus-visible>path{fill:color-mix(in srgb,color-mix(in srgb,var(--accent) 22%,var(--bg-raised)) 80%,transparent);stroke:color-mix(in srgb,var(--accent) 45%,transparent)}
.on:is(.open,:hover,:focus-visible)>:is(path,circle){fill:color-mix(in srgb,color-mix(in srgb,var(--accent) 34%,var(--bg-raised)) 80%,transparent)}
.hub:focus-visible:not(:hover)>circle{stroke:var(--accent);stroke-width:2}
.extra{position:absolute;z-index:8;translate:-50% -50%;padding:6px 14px;font:600 13px var(--font-ui);color:var(--ink);background:color-mix(in srgb,var(--bg-raised) 72%,transparent);backdrop-filter:blur(9px) saturate(1.3);border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);border-radius:20px;box-shadow:0 6px 16px #0005}
.title{pointer-events:none;max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.extra:not(.title):hover{color:var(--danger)}
i{position:absolute;z-index:7;width:10px;height:10px;translate:-50% -50%;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px #fff8}
</style>
