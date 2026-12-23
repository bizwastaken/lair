<script lang="ts">
  import {tick} from 'svelte';
  import Icon from './Icon.svelte';
  import {middle,rings,seat,slice,type Choice} from '../wheel';
  let {at,room,choices,hub,extra,title,onclose,onagain}:{
    at:{x:number;y:number};room:{w:number;h:number};choices:Choice[];hub:Choice;
    extra?:Choice;title?:string;onclose:()=>void;onagain:(e:MouseEvent)=>void;
  }=$props();
  const icons:Record<string,string>={
    Place:'map-pin',Draw:'pencil',Measure:'ruler',Party:'flag',Roll:'dices',Mist:'cloud-fog',TV:'monitor',Map:'map',
    Open:'file-text',Beside:'columns-2','Go in':'door-open','Add map':'image-plus',Route:'route',Edit:'pencil',Players:'eye',Remove:'trash-2',
    Reveal:'eye',Hide:'eye-off',Area:'flame',Build:'brick-wall',Note:'notebook-text'
  };
  const captions:Record<string,string>={Place:'Add pin',TV:'Display',Mist:'Fog',Map:'Map',Beside:'Split', 'Go in':'Enter'};
  let menu:HTMLDivElement,open=$state(-1);
  const spot=$derived(seat(at,room));
  const n=$derived(choices.length);
  const group=$derived(choices[open]);
  const moved=$derived(Math.hypot(spot.x-at.x,spot.y-at.y)>6);
  function choose(c:Choice){
    onclose();c.run?.();
  }
  async function enter(i:number){
    const c=choices[i];
    if(!c.sub)return choose(c);
    open=i;await tick();menu?.querySelector<HTMLButtonElement>('.list button')?.focus({preventScroll:true});
  }
  async function back(){
    const i=open;open=-1;await tick();
    menu?.querySelectorAll<SVGGElement>('g[role]')[i]?.focus({preventScroll:true});
  }
  function keys(e:KeyboardEvent){
    if(e.key==='Escape'){e.stopPropagation();e.preventDefault();if(group)void back();else onclose();return}
    const dir=({ArrowDown:1,ArrowRight:1,ArrowLeft:-1,ArrowUp:-1,Tab:e.shiftKey?-1:1} as Record<string,number>)[e.key];
    if(!dir)return;
    e.preventDefault();e.stopPropagation();
    const items=Array.from(menu.querySelectorAll<HTMLElement>('g[role],button'));
    items[(items.indexOf(e.target as HTMLElement)+dir+items.length)%items.length]?.focus({preventScroll:true});
  }
  function focus(el:HTMLButtonElement){if(open<0)el.focus({preventScroll:true})}
</script>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="scrim" onpointerdown={onclose} oncontextmenu={onagain}></div>
{#if moved}<i style:left={at.x+'px'} style:top={at.y+'px'}></i>{/if}
<div class="wheel" bind:this={menu} role="menu" tabindex="-1" aria-label="Map tools" style:left={spot.x+'px'} style:top={spot.y+'px'}
  style:scale={spot.scale} style:width={2*rings.size+'px'} onkeydown={keys}
  oncontextmenu={e=>{e.preventDefault();e.stopPropagation();if(group)void back();else onclose()}}>
  {#if group}
    <div class="list" style:max-height={Math.max(120,(room.h-24)/spot.scale)+'px'}>
      <button class="back" onclick={back}><Icon name="chevron-left" size={15}/>{captions[group.label]??group.label}</button>
      {#each group.sub??[] as c}
        <button class:on={c.on} onclick={()=>choose(c)}>{c.label}{#if c.on}<Icon name="check" size={15}/>{/if}</button>
      {/each}
    </div>
  {:else}
    <svg class="ring" viewBox={[-rings.size,-rings.size,2*rings.size,2*rings.size].join(" ")} aria-label="Actions">
      {#each choices as c,i (c.label)}
        {@const from=(i-.5)/n}
        {@const p=middle(from,from+1/n,rings.inner)}
        <g role="menuitem" tabindex="0" aria-label={captions[c.label]??c.label} aria-haspopup={c.sub?'menu':undefined} class:on={c.on}
          onclick={()=>enter(i)} onkeydown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();void enter(i)}}}>
          <path d={slice(from+.002,from+1/n-.002,rings.inner)}/>
          <g transform={'translate('+(p.x-10)+' '+(p.y-18)+')'} aria-hidden="true"><Icon name={icons[c.label]} size={20}/></g>
          <text x={p.x} y={p.y+16} text-anchor="middle" aria-hidden="true">{captions[c.label]??c.label}</text>
          {#if c.sub}<polyline points="-4,-126 0,-130 4,-126" transform={'rotate('+360*i/n+')'}/>{/if}
        </g>
      {/each}
    </svg>
    <button class="hub" use:focus aria-label={hub.label} onclick={()=>choose(hub)}>
      <Icon name={hub.label==='Close'?'x':'check'} size={17}/>
      {hub.label}
    </button>
    {#if extra}<button class="extra" onclick={()=>choose(extra)}>{extra.label}</button>
    {:else if title}<span class="extra">{title}</span>{/if}
  {/if}
</div>
<style>
  .scrim{position:absolute;inset:0;z-index:7}
  .wheel,i{position:absolute;z-index:8;translate:-50% -50%}
  i{pointer-events:none;width:9px;height:9px;border-radius:50%;background:var(--accent);outline:2px solid var(--bg-raised)}
  .wheel{display:grid;place-items:center;color:var(--ink);font:600 13px/1.3 var(--font-ui)}
  .ring,.list,.extra{background:color-mix(in srgb,var(--bg-raised) 93%,transparent);backdrop-filter:blur(10px);box-shadow:var(--shadow);border:1px solid var(--line-strong)}
  .ring{display:block;width:100%;border-radius:50%}
  g[role]{cursor:pointer;outline:0;color:var(--ink)}
  g[role]>path{fill:var(--bg-raised);stroke:var(--line);stroke-width:.8;transition:fill .12s}
  g[role] g,text,polyline{pointer-events:none}
  text{font:550 12px var(--font-ui);fill:currentColor}
  polyline{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
  g.on{color:var(--accent)}
  .on>path{fill:var(--accent-soft)}
  g[role]:is(:hover,:focus-visible){color:var(--accent-ink)}
  g[role]:is(:hover,:focus-visible)>path{fill:var(--accent)}
  .hub{position:absolute;width:86px;height:86px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;background:var(--bg-note);color:var(--ink)}
  .list{width:90%;overflow:auto;overscroll-behavior:contain;border-radius:var(--radius);padding:5px}
  .list button{display:flex;align-items:center;gap:8px;justify-content:space-between;padding:8px 11px;width:100%;text-align:left;border-radius:var(--radius-sm)}
  .list .back{justify-content:flex-start;border-bottom:1px solid var(--line);font:600 17px var(--font-display)}
  .list button:hover,.list .on,.hub:hover{color:var(--accent);background:var(--accent-soft)}
  .extra{position:absolute;top:calc(100% + 5px);max-width:100%;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;padding:5px 12px;border-radius:var(--radius)}
  button.extra{color:var(--danger)}
  @media(prefers-reduced-motion:no-preference){.ring,.list{animation:show .12s ease-out}@keyframes show{from{opacity:0;transform:scale(.95)}}}
</style>
