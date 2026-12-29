<script lang="ts">
  // A window inside Gamemaster, like Obsidian's. Drag its bar to move it and its edges to resize it, and keep
  // working behind it. Dragged off the app, or with its button, it becomes a real window for another screen.
  import {onMount,tick,type Snippet} from 'svelte';
  import {centred,kept,outside,pulled,readBox,type Box} from '../floatPlace';
  import {floating,floats,follow,onControl} from '../floating.svelte';
  import {menu} from '../contextmenu.svelte';
  import {detached,panes} from '../panes.svelte';
  import Icon from './Icon.svelte';
  import WindowPane from './WindowPane.svelte';
  let {id,title,close,children,width=900,height=700,least={w:380,h:300}}:{
    id:string;title:string;close:()=>void;children:Snippet;width?:number;height?:number;least?:{w:number;h:number}}=$props();
  const EDGES=['n','s','e','w','ne','nw','se','sw'];
  const saveKey=$derived('gm-window-'+id);
  let view=$state({w:innerWidth,h:innerHeight});
  let wanted=$state.raw<Box|null>(null);
  let leaving=$state<{x:number;y:number}|null>(null);
  let docking=false,closing=false;
  let frame:HTMLElement;
  const away=$derived(!!detached[id]);
  const box=$derived(kept(wanted??centred({w:width,h:height},view),view,least));
  const shut=()=>{closing=true;close();void tick().then(()=>closing=false)};
  const toFront=()=>{floating.front=id};

  function save(){
    try{if(wanted)localStorage.setItem(saveKey,JSON.stringify(wanted));else localStorage.removeItem(saveKey)}
    catch{/* It opens in the middle next time. */}
  }
  function drag(e:PointerEvent){
    if(onControl(e)||away)return;
    // It keeps its own size when the app has squeezed it, and grows back with the app.
    const from=box,before=wanted,{w,h}=wanted??{w:width,h:height};
    follow(e,{
      move:(dx,dy,ev)=>{
        wanted={...kept({...from,x:from.x+dx,y:from.y+dy},view,least),w,h};
        leaving=outside(ev.clientX,ev.clientY,view)?{x:ev.clientX,y:ev.clientY}:null;
      },
      end:(ev,left)=>{
        leaving=null;
        // Docked again later, it goes back to where it was picked up.
        if(left){wanted=before;panes.get(id)?.toggle({x:ev.screenX,y:ev.screenY})}
        else save();
      },
      cancel:()=>{leaving=null;wanted=before}
    });
  }
  function pull(e:PointerEvent,edge:string){
    const from=box,before=wanted;
    follow(e,{move:(dx,dy)=>{wanted=pulled(from,edge,dx,dy,view,least)},end:save,cancel:()=>{wanted=before}});
  }
  function pop(){
    if(away)docking=true;
    panes.get(id)?.toggle();
  }
  // Closing the separate window closes this. Its Dock button brings it back here instead.
  function returned(){
    if(docking){docking=false;toFront()}
    else if(!closing)shut();
  }
  function keys(e:KeyboardEvent){
    if(e.key==='Escape'&&!e.defaultPrevented&&!menu.open&&!document.querySelector(':popover-open')){e.preventDefault();shut()}
    // The page behind must not act on keys typed here.
    e.stopPropagation();
  }
  onMount(()=>{
    const before=document.activeElement as HTMLElement|null;
    wanted=readBox(localStorage.getItem(saveKey));
    floats.set(id,shut);
    toFront();
    void tick().then(()=>{
      if(!frame.contains(document.activeElement))frame.focus({preventScroll:true});
    });
    return ()=>{
      floats.delete(id);
      if(floating.front===id)floating.front=null;
      if(document.activeElement===document.body||frame.contains(document.activeElement))before?.focus?.({preventScroll:true});
    };
  });
</script>
<svelte:window onresize={()=>view={w:innerWidth,h:innerHeight}}
  onpointerdowncapture={e=>{if(frame.contains(e.target as Node))toFront();else if(floating.front===id)floating.front=null}}/>
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="float" class:away class:front={floating.front===id} class:leaving role="dialog" tabindex="-1" aria-label={title} bind:this={frame} onkeydown={keys}
  style:left={box.x+'px'} style:top={box.y+'px'} style:width={box.w+'px'} style:height={box.h+'px'}>
  <WindowPane {id} {title} width={box.w} height={box.h} onreturn={returned} onpop={()=>{if(floating.front===id)floating.front=null}}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="bar" class:still={away} onpointerdown={drag} ondblclick={e=>{if(!onControl(e)&&!away){wanted=null;save()}}}
      title={away?undefined:'Drag to move, or off the app to give it its own window. Double-click to centre.'}>
      <strong>{title}</strong>
      <button class="btn icon ghost" title={away?'Put back in Gamemaster':'Open in its own window'} aria-label={away?'Put back in Gamemaster':'Open in its own window'} onclick={pop}><Icon name={away?'panel-right':'popout'} size={15}/></button>
      <button class="btn icon ghost" title={'Close'+(away?'':' (Esc)')} aria-label={'Close '+title.toLowerCase()} onclick={shut}><Icon name="x" size={17}/></button>
    </div>
    <div class="body">{@render children()}</div>
  </WindowPane>
  {#each EDGES as edge (edge)}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <i class={edge} onpointerdown={e=>pull(e,edge)}></i>
  {/each}
</div>
{#if leaving}<div class="hint" style:left={Math.max(12,Math.min(leaving.x,view.w-250))+'px'} style:top={Math.max(12,Math.min(leaving.y,view.h-50))+'px'}>Let go to open it in its own window</div>{/if}
<style>
  .float{position:fixed;z-index:90;display:flex;flex-direction:column;outline:0;background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  .front{z-index:91}
  .away{display:none}
  .leaving{opacity:.55}
  .bar{flex:none;display:flex;align-items:center;gap:2px;height:40px;padding:0 8px 0 16px;border-bottom:1px solid var(--line);border-radius:var(--radius) var(--radius) 0 0;background:var(--bg-raised);color:var(--ink-2);cursor:grab;touch-action:none;user-select:none}
  .bar:active{cursor:grabbing}
  .still,.still:active{cursor:default;border-radius:0}
  strong{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 13px var(--font-ui)}
  .front strong{color:var(--ink)}
  .body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;border-radius:0 0 var(--radius) var(--radius);container:float / inline-size}
  i{position:absolute;touch-action:none}
  .n,.s{left:8px;right:8px;height:7px;cursor:ns-resize}
  .e,.w{top:8px;bottom:8px;width:7px;cursor:ew-resize}
  .n{top:-4px}.s{bottom:-4px}.e{right:-4px}.w{left:-4px}
  .ne,.nw,.se,.sw{width:14px;height:14px}
  .ne,.nw{top:-5px}.se,.sw{bottom:-5px}.ne,.se{right:-5px}.nw,.sw{left:-5px}
  .ne,.sw{cursor:nesw-resize}.nw,.se{cursor:nwse-resize}
  .hint{position:fixed;z-index:960;padding:7px 12px;pointer-events:none;background:var(--bg-raised);color:var(--ink);border:1px solid var(--accent);border-radius:var(--radius-sm);box-shadow:var(--shadow);font:500 12.5px var(--font-ui)}
  @media(prefers-reduced-motion:no-preference){.float{animation:rise .1s ease-out}}
  @keyframes rise{from{opacity:.5;transform:translateY(4px)}}
</style>
