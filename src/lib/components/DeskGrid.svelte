<script lang="ts">
  // Lays out the Dashboard's widgets, and lets the DM rearrange them while `editing`.
  import {untrack,type Snippet} from 'svelte';
  import {app} from '../store.svelte';
  import {moduleTools} from '../toolkit.svelte';
  import {community} from '../modules/community.svelte';
  import {ADDED,DESK_KEY,DESK_WIDGETS,ZONES,putWidget,readDesk,removeWidget,resizeWidget,wide,zoneOf,type Desk,type DeskWidget,type Zone} from '../deskLayout';
  import Icon from './Icon.svelte';
  let {widget,editing=$bindable()}:{widget:Snippet<[DeskWidget]>;editing:boolean}=$props();
  const PLACES={top:'Across the top',left:'Left',middle:'Middle',right:'Right'};
  const catalog=$derived<DeskWidget[]>([
    ...DESK_WIDGETS.filter(w=>(!w.only||w.only===app.kind)&&(!w.module||app.moduleOn(w.module))),
    ...moduleTools.map(t=>({id:ADDED+t.module,name:t.name,icon:t.icon,zone:'right' as const,tool:true,
      text:community.installed.find(m=>m.manifest?.id===t.module)?.manifest?.description??''}))
  ]);
  const byId=$derived(new Map(catalog.map(w=>[w.id,w])));
  const desk=$derived(readDesk(app.settings[DESK_KEY],app.kind));
  const shown=(z:Zone)=>desk[z].filter(p=>byId.has(p.id));
  const used=$derived(ZONES.filter(z=>editing||shown(z).length));
  const spare=$derived(catalog.filter(w=>!zoneOf(desk,w.id)));

  let before:unknown;
  $effect(()=>{if(editing)before=untrack(()=>app.settings[DESK_KEY]??null)});
  async function save(next:Desk|unknown){
    if(next===desk)return;
    try{await app.setSetting(DESK_KEY,next)}catch{app.notify('Could not save the Dashboard.','error')}
  }

  // Picking a widget up. Pointer events, like the tabs, so a press that doesn't move stays a click.
  let root:HTMLDivElement;
  let held=$state<{widget:DeskWidget;x:number;y:number;to:Zone|null;before:string|null}>();
  function over(x:number,y:number,id:string){
    const zone=document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-zone]');
    if(!zone||!root.contains(zone))return {to:null,before:null};
    // The first widget the pointer is ahead of: above its middle, or left of it in the same row.
    const next=[...zone.querySelectorAll<HTMLElement>('[data-widget]')].filter(e=>e.dataset.widget!==id).find(e=>{
      const r=e.getBoundingClientRect(),own=r.width>zone.clientWidth*.7;
      return own?y<r.top+r.height/2:y<r.top||y<r.bottom&&x<r.left+r.width/2;
    });
    return {to:zone.dataset.zone as Zone,before:next?.dataset.widget??null};
  }
  function grab(e:PointerEvent,w:DeskWidget,click?:()=>void){
    if(e.button!==0||(e.target as HTMLElement).closest('.tools'))return;
    const el=e.currentTarget as HTMLElement,sx=e.clientX,sy=e.clientY;
    const scroller=root.closest('article');
    const move=(ev:PointerEvent)=>{
      if(!held&&Math.hypot(ev.clientX-sx,ev.clientY-sy)<6)return;
      if(!held)try{el.setPointerCapture(ev.pointerId)}catch{/* The window still hears the pointer. */}
      held={widget:w,x:ev.clientX,y:ev.clientY,...over(ev.clientX,ev.clientY,w.id)};
      const box=scroller?.getBoundingClientRect();
      if(box&&scroller)scroller.scrollTop+=ev.clientY<box.top+50?-14:ev.clientY>box.bottom-50?14:0;
    };
    const stop=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',cancel);removeEventListener('keydown',key,true);held=undefined};
    const up=()=>{
      const h=held;stop();
      if(!h)click?.();
      else if(h.to)void save(putWidget(desk,w.id,h.to,h.before));
    };
    const cancel=()=>stop();
    const key=(ev:KeyboardEvent)=>{if(ev.key==='Escape'&&held){ev.preventDefault();ev.stopPropagation();stop()}};
    addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',cancel);addEventListener('keydown',key,true);
  }
  /** Arrow keys do what dragging does: up and down in a place, left and right between places. */
  function nudge(e:KeyboardEvent,id:string,zone:Zone){
    const list=shown(zone),i=list.findIndex(p=>p.id===id),z=ZONES.indexOf(zone);
    let next:Desk|undefined;
    if(e.key==='ArrowUp'&&i>0)next=putWidget(desk,id,zone,list[i-1].id);
    else if(e.key==='ArrowDown'&&i<list.length-1)next=putWidget(desk,id,zone,list[i+2]?.id??null);
    else if(e.key==='ArrowLeft'&&z>0)next=putWidget(desk,id,ZONES[z-1]);
    else if(e.key==='ArrowRight'&&z<3)next=putWidget(desk,id,ZONES[z+1]);
    else if(e.key==='Delete')next=removeWidget(desk,id);
    else return;
    e.preventDefault();
    void save(next).then(()=>root.querySelector<HTMLElement>(`[data-widget="${CSS.escape(id)}"] .cover`)?.focus());
  }
</script>
<svelte:window onkeydown={e=>{if(editing&&e.key==='Escape'&&!e.defaultPrevented)editing=false}}/>

{#snippet place(zone:Zone)}
  <div class="zone {zone}" class:wide={wide(zone)} class:aim={held?.to===zone} data-zone={zone}>
    {#if editing}<span class="where">{PLACES[zone]}</span>{/if}
    {#each shown(zone) as p (p.id)}
      {@const w=byId.get(p.id)!}
      <div class="widget w{p.w??1}" class:lifted={held?.widget.id===p.id} class:next={held?.to===zone&&held.before===p.id} data-widget={p.id}>
        <div class="content" inert={editing}>{@render widget(w)}</div>
        {#if editing}
          <div class="cover" role="button" tabindex="0" aria-label={w.name+', '+PLACES[zone].toLowerCase()+'. Arrow keys move it, Delete takes it off.'} onpointerdown={e=>grab(e,w)} onkeydown={e=>{if(e.target===e.currentTarget)nudge(e,p.id,zone)}}>
            <span class="tools">
              {#if wide(zone)}<button title={p.w===2?'Half width. Click for a third':p.w===3?'A third. Click for full width':'Full width. Click for half'} aria-label={'Change width of '+w.name} onclick={()=>save(resizeWidget(desk,p.id))}><Icon name="move-horizontal" size={14}/>{p.w===2?'½':p.w===3?'⅓':'Full'}</button>{/if}
              <button title="Take off the Dashboard" aria-label={'Remove '+w.name} onclick={()=>save(removeWidget(desk,p.id))}><Icon name="x" size={15}/></button>
            </span>
            <span class="tag"><Icon name={w.icon} size={14}/>{w.name}</span>
          </div>
        {/if}
      </div>
    {/each}
    {#if editing}<div class="end" class:next={held?.to===zone&&!held.before}>{#if !shown(zone).length}Drag a widget here{/if}</div>{/if}
  </div>
{/snippet}

<div class="board" class:editing bind:this={root}>
  {#if used.includes('top')}{@render place('top')}{/if}
  <div class="desk" class:pair={!used.includes('middle')} class:solo={used.filter(z=>z!=='top').length===1}
    style:--cols={[used.includes('left')?'minmax(260px,300px)':'','minmax(0,1fr)',used.includes('right')?used.includes('left')?'minmax(270px,320px)':'minmax(270px,360px)':''].join(' ')}>
    {#each ['left','middle','right'] as const as zone}{#if used.includes(zone)}{@render place(zone)}{/if}{/each}
  </div>
  {#if !editing&&!used.length}<p class="none">Your Dashboard is empty. <button onclick={()=>editing=true}>Add widgets</button></p>{/if}
</div>

{#if editing}
  <div class="tray" role="dialog" aria-label="Customise the Dashboard">
    <header>
      <div><h2>Customise the Dashboard</h2><small>Drag widgets where you want them. Click one below to add it.</small></div>
      <button class="btn small ghost" title="Go back to the layout this book started with" onclick={()=>save(null)}><Icon name="rotate-ccw" size={13}/>Original layout</button>
      <button class="btn small ghost" onclick={()=>{void save(before);editing=false}}>Cancel</button>
      <button class="btn small primary" onclick={()=>editing=false}><Icon name="check" size={14}/>Done</button>
    </header>
    <div class="spare">
      {#each spare as w (w.id)}
        <button class="add" title={w.text} onpointerdown={e=>grab(e,w,()=>void save(putWidget(desk,w.id,w.zone)))} onkeydown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();void save(putWidget(desk,w.id,w.zone))}}}>
          <span class="seal"><Icon name={w.icon} size={16}/></span><b>{w.name}</b>
        </button>
      {:else}<p>Every widget is on your Dashboard.</p>{/each}
    </div>
  </div>
{/if}
{#if held}<div class="carried" style:left={held.x+'px'} style:top={held.y+'px'}><Icon name={held.widget.icon} size={15}/>{held.widget.name}</div>{/if}

<style>
  .board{display:grid;gap:18px}
  .desk{display:grid;gap:18px;align-items:start;grid-template-columns:var(--cols)}
  .desk:empty{display:none}
  .desk.pair{grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))}
  .zone{display:grid;gap:18px;min-width:0;align-content:start;grid-template-columns:minmax(0,1fr)}
  .zone.wide{grid-template-columns:repeat(6,minmax(0,1fr));align-items:start}
  .wide>*{grid-column:1/-1}
  .wide>.w2{grid-column:span 3}
  .wide>.w3{grid-column:span 2}
  .widget{position:relative;min-width:0}
  .none{color:var(--ink-2)}
  .none button{color:var(--link);text-decoration:underline}

  .editing{padding-bottom:230px}
  .editing,.tray{user-select:none}
  .editing .zone{padding:9px;border:1px dashed var(--line-strong);border-radius:calc(var(--radius) + 4px);transition:background .15s,border-color .15s}
  .editing .zone.aim{border-color:var(--accent);background:var(--accent-soft)}
  .where{font:600 10px var(--font-ui);letter-spacing:.12em;text-transform:uppercase;color:var(--ink-2)}
  /* Each widget gets a title strip to hold, above a shortened view of what it shows. */
  .editing .widget{padding:35px 6px 6px;border:1px solid var(--line-strong);border-radius:calc(var(--radius) + 2px);background:var(--bg-note)}
  .editing .content{max-height:190px;overflow:hidden;border-radius:var(--radius);opacity:.62}
  .cover{position:absolute;inset:0;cursor:grab;touch-action:none;border-radius:calc(var(--radius) + 2px);transition:box-shadow .15s}
  .cover:hover,.cover:focus-visible{box-shadow:0 0 0 1px var(--accent);outline:0}
  .tools{position:absolute;top:5px;right:6px;display:flex;gap:4px;cursor:default}
  .tools button,.carried{display:flex;align-items:center;gap:6px;border:1px solid var(--line-strong);background:var(--bg-raised);color:var(--ink);font:600 12px var(--font-ui);border-radius:20px}
  .tools button{height:25px;padding:0 7px}
  .tools button:hover{color:var(--accent);border-color:var(--accent)}
  .tag{position:absolute;left:11px;top:9px;display:flex;align-items:center;gap:7px;max-width:calc(100% - 110px);overflow:hidden;white-space:nowrap;font:600 12.5px var(--font-ui);color:var(--ink)}
  .tag :global(svg),.carried :global(svg){flex:none;color:var(--accent)}
  .lifted{opacity:.35}
  .widget.next::before{content:'';position:absolute;inset:-11px 0 auto;height:3px;border-radius:3px;background:var(--accent)}
  .wide>.w2.next::before,.wide>.w3.next::before{inset:0 auto 0 -11px;width:3px;height:auto}
  .end{min-height:16px;font-size:12.5px;color:var(--ink-2);border-radius:3px}
  .end.next{box-shadow:0 3px var(--accent) inset}
  .carried{position:fixed;z-index:60;padding:8px 14px;translate:-50% -130%;pointer-events:none;box-shadow:var(--shadow);border-color:var(--accent)}

  /* The frosted glass of the right-click wheel and the Modules panel. */
  .tray{position:sticky;bottom:12px;z-index:20;margin-top:-218px;padding:12px 14px;border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);border-radius:calc(var(--radius) + 6px);background:color-mix(in srgb,var(--bg-raised) 80%,transparent);backdrop-filter:blur(9px) saturate(1.3);box-shadow:var(--shadow);animation:up .24s cubic-bezier(.2,.8,.3,1)}
  @keyframes up{from{opacity:0;translate:0 26px}}
  .tray header{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:10px}
  .tray header div{flex:1;min-width:200px}
  h2{margin:0;font:600 19px/1.2 var(--font-display);color:var(--h1)}
  small{font-size:12.5px;color:var(--ink-2)}
  .spare{display:flex;flex-wrap:wrap;gap:7px;max-height:128px;overflow-y:auto}
  .spare p{margin:4px 0;font-size:13px;color:var(--ink-2)}
  .add{display:flex;align-items:center;gap:9px;padding:5px 13px 5px 6px;border:1px solid var(--line-strong);border-radius:24px;background:color-mix(in srgb,var(--bg-note) 60%,transparent);touch-action:none;transition:background .14s,border-color .14s}
  .add:hover,.add:focus-visible{border-color:var(--accent);background:var(--accent-soft)}
  .seal{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;color:var(--accent);background:var(--accent-soft)}
  .add b{font:600 14px var(--font-display);color:var(--ink)}
  @media(prefers-reduced-motion:reduce){.tray{animation:none}}

  @container(max-width:1280px){
    .desk:not(.pair,.solo){grid-template-columns:minmax(0,1fr) minmax(250px,300px);grid-template-rows:auto 1fr}
    .desk:not(.pair,.solo) .middle{grid-area:1/1/3/2}
    .desk:not(.pair,.solo) :is(.left,.right){grid-column:2}
  }
  @container(max-width:820px){
    .desk,.desk:not(.pair,.solo){grid-template-columns:minmax(0,1fr);grid-template-rows:none}
    .desk:not(.pair,.solo) :is(.left,.middle,.right){grid-area:auto}
    .wide>.w3{grid-column:span 3}
  }
  @container(max-width:560px){.wide>.w2,.wide>.w3{grid-column:1/-1}}
</style>
