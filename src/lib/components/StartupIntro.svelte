<script lang="ts">
  import {onMount} from 'svelte';

  let {ready,reduced}:{ready:boolean;reduced:boolean}=$props();
  let visible=$state(true),elapsed=$state(false),skip=$state(false);
  const systemReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still=$derived(reduced||systemReduced);
  const leaving=$derived(ready&&(elapsed||skip||still));

  onMount(()=>{
    const timer=setTimeout(()=>elapsed=true,1550);
    return ()=>clearTimeout(timer);
  });
  $effect(()=>{
    if(!visible)return;
    function key(event:KeyboardEvent){
      if(event.ctrlKey||event.metaKey||event.altKey||['Control','Meta','Alt','Shift'].includes(event.key))return;
      event.stopImmediatePropagation();
      event.preventDefault();
      skip=true;
    }
    window.addEventListener('keydown',key,true);
    return ()=>window.removeEventListener('keydown',key,true);
  });
  $effect(()=>{
    if(!leaving||!visible)return;
    if(skip||still){visible=false;return}
    const timer=setTimeout(()=>visible=false,280);
    return ()=>clearTimeout(timer);
  });
</script>

{#if visible}
  <button class="intro" class:leaving class:still aria-label="Gamemaster. Skip introduction" onclick={()=>skip=true}>
    <span class="landscape"></span>
    <span class="rule" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    <span class="brand">
      <span class="seal">
        <img src="/wayfarer-logo.png" width="112" height="112" alt=""/>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="73"/>
          <circle cx="100" cy="100" r="78" stroke-dasharray="1 5.126"/>
          {#each [0,90,180,270] as angle}
            <path transform={'rotate('+angle+' 100 100)'} d="M100 5 Q101 20 110 22 Q101 24 100 39 Q99 24 90 22 Q99 20 100 5Z"/>
          {/each}
        </svg>
      </span>
      <span class="wordmark">Gamemaster</span>
      <span class="ornament" aria-hidden="true"><i></i><b></b><i></i></span>
    </span>
  </button>
{/if}

<style>
  .intro{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;overflow:hidden;width:100%;height:100%;padding:0;border:0;border-radius:0;background:var(--binding);color:var(--on-art);cursor:pointer;isolation:isolate}
  .landscape{position:absolute;inset:0;z-index:-1;background:url('/art/sierra.jpg') center 54% / cover;opacity:.45;animation:arrive 2s ease-out both}
  .rule{position:absolute;inset:clamp(16px,3.3vmin,50px);border:1px solid color-mix(in srgb,var(--art-accent) 60%,transparent);outline:1px solid color-mix(in srgb,var(--art-accent) 26%,transparent);outline-offset:5px}
  .rule i,.ornament i,.ornament b{display:block;transform:rotate(45deg);background:var(--art-accent);width:6px;height:6px}
  .rule i{position:absolute;top:-3px;left:-3px}
  .rule i:nth-child(even){left:auto;right:-3px}
  .rule i:nth-child(n+3){top:auto;bottom:-3px}
  .brand{display:grid;justify-items:center;gap:1.5vmin;padding-bottom:6vmin}
  .seal{display:grid;place-items:center;width:clamp(116px,23vmin,215px);aspect-ratio:1;position:relative;animation:reveal .5s ease-out both}
  .seal img{border-radius:50%;width:61%;height:auto;border:3px solid var(--art-accent);box-shadow:var(--shadow)}
  svg{position:absolute;inset:0;stroke:var(--art-accent);fill:none;width:100%;height:100%}
  path{fill:var(--art-accent);stroke:none}
  .wordmark{font:650 clamp(38px,min(10vmin,12vw),118px)/1.12 var(--font-display);letter-spacing:-.045em;text-shadow:0 3px 10px var(--binding);animation:reveal .55s .15s ease-out both}
  .ornament{display:flex;align-items:center;width:86%;gap:12px;animation:draw .67s .25s ease-out both}
  .ornament b{width:10px;height:10px;outline:1px solid var(--art-accent);outline-offset:3px}
  .ornament::before,.ornament::after{content:'';height:1px;flex:1;background:var(--art-accent)}
  .leaving{opacity:0;transition:opacity .26s ease-out}
  .still *{animation:none}
  @keyframes arrive{from{transform:scale(1.045);opacity:.24}}
  @keyframes reveal{from{opacity:0;transform:translateY(7px)}}
  @keyframes draw{from{opacity:0;transform:scaleX(.15)}}
</style>
