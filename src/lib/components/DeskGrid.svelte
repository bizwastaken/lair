<script lang="ts">
  // Lays out the Dashboard's widgets, and lets the DM rearrange and resize them while `editing`.
  import {tick,untrack,type Snippet} from 'svelte';
  import {app} from '../store.svelte';
  import {moduleTools} from '../toolkit.svelte';
  import {community} from '../modules/community.svelte';
  import {ADDED,ADDED_SIZES,DESK_KEY,DESK_WIDGETS,GAP,OLD_DESK_KEY,PICTURE,ROW,SIZES,STARTS,changeWidget,columnsFor,kindOf,newPlaced,putWidget,readDesk,removeWidget,spanOf,stepWidget,
    type Desk,type DeskWidget,type Placed,type Size} from '../deskLayout';
  import {deskTimers} from '../deskTimers.svelte';
  import Icon from './Icon.svelte';
  let {widget,members=0,editing=$bindable()}:{widget:Snippet<[DeskWidget,Placed,(c:Partial<Placed>)=>void]>;members?:number;editing:boolean}=$props();
  const SIZE_NAMES:Record<Size,string>={S:'Small',M:'Medium',L:'Large'};
  const catalog=$derived<DeskWidget[]>([
    ...DESK_WIDGETS.filter(w=>(!w.only||w.only===app.kind)&&(!w.module||app.moduleOn(w.module))),
    ...moduleTools.map(t=>({id:ADDED+t.module,name:t.name,icon:t.icon,tool:true,...ADDED_SIZES,
      text:community.installed.find(m=>m.manifest?.id===t.module)?.manifest?.description??''}))
  ]);
  const byId=$derived(new Map(catalog.map(w=>[w.id,w])));
  const desk=$derived(readDesk(app.settings[DESK_KEY],app.kind,app.settings[OLD_DESK_KEY]));
  const visible=(p:Placed)=>byId.has(kindOf(p.id));
  const shown=$derived(desk.filter(visible));
  const spare=$derived(catalog.filter(w=>w.many||!desk.some(p=>p.id===w.id)));
  const sizesOf=(w:DeskWidget)=>SIZES.filter(s=>w.sizes[s]);
  /** Several timers or notes need telling apart. */
  const label=(p:Placed)=>(kindOf(p.id)==='note'&&p.page?app.pageById.get(p.page)?.title:p.name)||byId.get(kindOf(p.id))!.name;
  let width=$state(0);
  const columns=$derived(columnsFor(width));

  let before:unknown;
  $effect(()=>{if(editing)before=untrack(()=>app.settings[DESK_KEY]??null)});
  async function save(next:Desk|unknown){
    if(next===desk)return;
    // A timer that is put on the page starts fresh, whatever an earlier one with its place was doing.
    for(const p of readDesk(next,app.kind,app.settings[OLD_DESK_KEY]))if(kindOf(p.id)==='timer'&&!desk.some(d=>d.id===p.id))deskTimers.reset(p.id);
    try{await app.setSetting(DESK_KEY,next)}catch{app.notify('Could not save the Dashboard.','error')}
  }
  function finish(){
    editing=false;
    // Pictures nobody shows any more.
    for(const key of Object.keys(app.settings))if(key.startsWith(PICTURE)&&app.settings[key]&&!desk.some(p=>p.src===key))void app.setSetting(key,null).catch(()=>{});
  }
  async function add(w:DeskWidget){
    const item=newPlaced(w.id,desk);
    await save(putWidget(desk,item));
    await tick();
    cell(item.id)?.scrollIntoView({block:'nearest'});
  }

  // Picking a widget up. Pointer events, like the tabs, so a press that doesn't move stays a click.
  let root:HTMLDivElement;
  const cell=(id:string)=>root.querySelector<HTMLElement>(`[data-widget="${CSS.escape(id)}"]`);
  /** `before` is the widget it would land in front of, or null for the end. `mark` is where the line is drawn. */
  let held=$state<{item:Placed;x:number;y:number;to?:{before:string|null;mark:string|null;after:boolean}}>();
  function over(x:number,y:number,id:string){
    const under=document.elementFromPoint(x,y);
    if(!under||!root.contains(under))return;
    const rest=shown.filter(p=>p.id!==id),el=under.closest<HTMLElement>('[data-widget]');
    if(!el)return under===root||!rest.length?{before:null,mark:rest.at(-1)?.id??null,after:true}:undefined;
    const at=rest.findIndex(p=>p.id===el.dataset.widget);
    if(at<0)return;
    const r=el.getBoundingClientRect(),after=x>r.left+r.width/2;
    return {before:after?rest[at+1]?.id??null:rest[at].id,mark:rest[at].id,after};
  }
  function grab(e:PointerEvent,item:Placed,click?:()=>void){
    if(e.button!==0||(e.target as HTMLElement).closest('.tools'))return;
    const el=e.currentTarget as HTMLElement,sx=e.clientX,sy=e.clientY;
    const scroller=root.closest('article');
    const move=(ev:PointerEvent)=>{
      if(!held&&Math.hypot(ev.clientX-sx,ev.clientY-sy)<6)return;
      if(!held)try{el.setPointerCapture(ev.pointerId)}catch{/* The window still hears the pointer. */}
      held={item,x:ev.clientX,y:ev.clientY,to:over(ev.clientX,ev.clientY,item.id)};
      const box=scroller?.getBoundingClientRect();
      if(box&&scroller)scroller.scrollTop+=ev.clientY<box.top+50?-14:ev.clientY>box.bottom-50?14:0;
    };
    const stop=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',cancel);removeEventListener('keydown',key,true);held=undefined};
    const up=()=>{
      const h=held;stop();
      if(!h)click?.();
      else if(h.to)void save(putWidget(desk,item,h.to.before));
    };
    const cancel=()=>stop();
    const key=(ev:KeyboardEvent)=>{if(ev.key==='Escape'&&held){ev.preventDefault();ev.stopPropagation();stop()}};
    addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',cancel);addEventListener('keydown',key,true);
  }
  /** The arrow keys do what dragging does. */
  function nudge(e:KeyboardEvent,id:string){
    let next:Desk;
    if(e.key==='ArrowUp'||e.key==='ArrowLeft')next=stepWidget(desk,id,-1,visible);
    else if(e.key==='ArrowDown'||e.key==='ArrowRight')next=stepWidget(desk,id,1,visible);
    else if(e.key==='Delete')next=removeWidget(desk,id);
    else return;
    e.preventDefault();
    void save(next).then(()=>cell(id)?.querySelector<HTMLElement>('.cover')?.focus());
  }
</script>
<svelte:window onkeydown={e=>{if(editing&&e.key==='Escape'&&!e.defaultPrevented)finish()}}/>

{#if editing}
  <div class="tray" role="region" aria-label="Customise the Dashboard">
    <header>
      <div><h2>Customise the Dashboard</h2><small>Drag widgets where you want them. Click one below to add it.</small></div>
      <button class="btn small ghost" onclick={()=>{void save(before);editing=false}}>Cancel</button>
      <button class="btn small primary" onclick={finish}><Icon name="check" size={14}/>Done</button>
    </header>
    <div class="starts"><b>Start from</b>{#each STARTS as s (s.name)}<button class="btn small" title={s.text} onclick={()=>save(s.desk(app.kind))}>{s.name}</button>{/each}</div>
    <div class="spare">
      {#each spare as w (w.id)}
        <button class="add" title={w.text} onpointerdown={e=>grab(e,newPlaced(w.id,desk),()=>void add(w))} onkeydown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();void add(w)}}}>
          <Icon name={w.icon} size={16}/><b>{w.name}</b><small>{sizesOf(w).length>1?sizesOf(w).join(' '):'One size'}</small>
        </button>
      {:else}<p>Every widget is on your Dashboard.</p>{/each}
    </div>
  </div>
{/if}
<div class="board" class:editing bind:this={root} bind:clientWidth={width} style:grid-template-columns={`repeat(${columns},minmax(0,1fr))`} style:grid-auto-rows={ROW+'px'} style:gap={GAP+'px'}>
  {#each shown as p (p.id)}
    {@const w=byId.get(kindOf(p.id))!}
    {@const [cols,rows]=spanOf(p,width,members)}
    {@const sizes=sizesOf(w)}
    <div class="widget" class:lifted={held?.item.id===p.id} class:before={held?.to?.mark===p.id&&!held.to.after} class:after={held?.to?.mark===p.id&&held.to.after} data-widget={p.id} style:grid-area={`span ${rows} / span ${cols}`}>
      <div class="content" inert={editing}>{@render widget(w,p,c=>void save(changeWidget(desk,p.id,c)))}</div>
      {#if editing}
        <div class="cover" role="button" tabindex="0" aria-label={label(p)+'. Arrow keys move it, Delete takes it off.'} onpointerdown={e=>grab(e,p)} onkeydown={e=>{if(e.target===e.currentTarget)nudge(e,p.id)}}>
          <span class="tag"><Icon name={w.icon} size={14}/><b>{label(p)}</b>
            <span class="tools"><button title="Take off the Dashboard" aria-label={'Remove '+label(p)} onclick={()=>save(removeWidget(desk,p.id))}><Icon name="x" size={15}/></button></span></span>
          <span class="foot">
            <span class="tools box"><button title="Earlier" aria-label={'Move '+label(p)+' earlier'} onclick={()=>save(stepWidget(desk,p.id,-1,visible))}><Icon name="chevron-left" size={15}/></button><button title="Later" aria-label={'Move '+label(p)+' later'} onclick={()=>save(stepWidget(desk,p.id,1,visible))}><Icon name="chevron-right" size={15}/></button></span>
          {#if sizes.length>1}
            <span class="tools box" role="group" aria-label={'Size of '+label(p)}>
              {#each sizes as s (s)}<button title={SIZE_NAMES[s]} aria-label={SIZE_NAMES[s]} aria-pressed={p.size===s} onclick={()=>save(changeWidget(desk,p.id,{size:s}))}>{s}</button>{/each}
            </span>
          {/if}
          </span>
        </div>
      {/if}
    </div>
  {/each}
</div>
{#if !shown.length}<p class="none">{#if editing}Click a widget above to add it.{:else}Your Dashboard is empty. <button onclick={()=>editing=true}>Add widgets</button>{/if}</p>{/if}
{#if held}<div class="carried" style:left={held.x+'px'} style:top={held.y+'px'}><Icon name={byId.get(kindOf(held.item.id))?.icon??'box'} size={15}/>{label(held.item)}</div>{/if}

<style>
  .board{display:grid;grid-auto-flow:row dense}
  .widget{position:relative;min-width:0}
  .content{height:100%}
  .none{color:var(--ink-2)}
  .none button{color:var(--link);text-decoration:underline}

  /* Somewhere to drop past the last widget. */
  .editing:not(:empty){padding-bottom:70px}
  .editing,.tray{user-select:none}
  .editing .content{overflow:hidden;opacity:.4}
  .cover{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;cursor:grab;touch-action:none;border:1px solid var(--line-strong);border-radius:var(--radius);overflow:hidden}
  .cover:hover,.cover:focus-visible{border-color:var(--accent);outline:0;box-shadow:0 0 0 1px var(--accent)}
  .tag{display:flex;align-items:center;gap:7px;width:100%;height:32px;padding:0 4px 0 11px;font:600 13px var(--font-ui);color:var(--ink);background:var(--bg-embed);border-bottom:1px solid var(--line-strong)}
  .tag b{flex:1;min-width:0;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .tag>:global(svg),.carried :global(svg),.add :global(svg){flex:none;color:var(--accent)}
  .tools{display:flex;gap:3px;cursor:default}
  .tools button{display:grid;place-items:center;width:26px;height:24px;font:600 12px var(--font-ui);color:var(--ink);border-radius:var(--radius-sm)}
  .tools button:hover{color:var(--accent);background:var(--accent-soft)}
  .foot{display:flex;justify-content:space-between;width:100%;padding:6px}
  .box{padding:3px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .box [aria-pressed=true],.box [aria-pressed=true]:hover{color:var(--accent-ink);background:var(--accent)}
  .lifted{opacity:.35}
  .before::before,.after::before{content:'';position:absolute;z-index:1;inset:0 auto 0 -9px;width:4px;border-radius:3px;background:var(--accent)}
  .after::before{inset:0 -9px 0 auto}
  .carried{position:fixed;z-index:60;display:flex;align-items:center;gap:7px;padding:8px 13px;translate:-50% -130%;pointer-events:none;font:600 13px var(--font-ui);color:var(--ink);background:var(--bg-raised);border:1px solid var(--accent);border-radius:var(--radius);box-shadow:var(--shadow)}

  .tray{position:sticky;top:0;z-index:20;display:grid;gap:11px;margin-bottom:14px;padding:13px 15px;border:1px solid var(--line-strong);border-radius:var(--radius);background:var(--bg-raised);box-shadow:var(--shadow)}
  .tray header{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
  .tray header div{flex:1;min-width:200px}
  h2{margin:0;font:600 19px/1.2 var(--font-display);color:var(--h1)}
  small{font-size:12px;color:var(--ink-2)}
  .starts{display:flex;flex-wrap:wrap;align-items:center;gap:7px;font-size:13px}
  .starts b{margin-right:4px;font-weight:600}
  .spare{display:flex;flex-wrap:wrap;gap:6px;max-height:min(118px,22vh);overflow-y:auto}
  .spare p{margin:4px 0;font-size:13px;color:var(--ink-2)}
  .add{display:flex;align-items:center;gap:8px;height:34px;padding:0 11px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-note);touch-action:none}
  .add:hover,.add:focus-visible{border-color:var(--accent);background:var(--accent-soft)}
  .add b{font:500 13px var(--font-ui);color:var(--ink)}
</style>
