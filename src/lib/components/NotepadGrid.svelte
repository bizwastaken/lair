<script lang="ts">
  // Lays out the Notepad's sections, and lets the DM rearrange them while `editing`.
  // Works like DeskGrid on the Dashboard, on one page instead of four places.
  import {untrack,type Snippet} from 'svelte';
  import {app} from '../store.svelte';
  import {EXTRA,LAYOUT_KEY,PRESETS,putSection,readLayout,removeSection,renameSection,resizeSection,section,spareSections,type Layout,type Pad,type Section} from '../notepad';
  import Icon from './Icon.svelte';
  let {part,pad,editing=$bindable()}:{part:Snippet<[string,string]>;pad:Pad;editing:boolean}=$props();
  const layout=$derived(readLayout(app.settings[LAYOUT_KEY],pad));
  const spare=$derived(spareSections(layout,pad.texts));
  const nameOf=(id:string)=>layout.names[id]??section(id).name;

  let before:unknown;
  $effect(()=>{if(editing)before=untrack(()=>app.settings[LAYOUT_KEY]??null)});
  async function save(next:Layout|unknown){
    if(next===layout)return;
    try{await app.setSetting(LAYOUT_KEY,next)}catch{app.notify('Could not save the Notepad layout.','error')}
  }
  const more=():Section=>({...section(EXTRA+crypto.randomUUID()),name:'Extra writing'});

  // Pointer events, like the Dashboard, so a press that doesn't move stays a click.
  let root:HTMLDivElement;
  let held=$state<{section:Section;x:number;y:number;on:boolean;before:string|null}>();
  function over(x:number,y:number,id:string){
    const box=root.getBoundingClientRect();
    if(x<box.left||x>box.right||y<box.top-40||document.elementFromPoint(x,y)?.closest('.tray'))return {on:false,before:null};
    const next=[...root.querySelectorAll<HTMLElement>('[data-part]')].filter(e=>e.dataset.part!==id).find(e=>{
      const r=e.getBoundingClientRect(),own=r.width>root.clientWidth*.7;
      return own?y<r.top+r.height/2:y<r.top||y<r.bottom&&x<r.left+r.width/2;
    });
    return {on:true,before:next?.dataset.part??null};
  }
  function grab(e:PointerEvent,s:Section,click?:()=>void){
    if(e.button!==0||(e.target as HTMLElement).closest('.tools'))return;
    const el=e.currentTarget as HTMLElement,sx=e.clientX,sy=e.clientY,scroller=root.closest('article,main');
    const move=(ev:PointerEvent)=>{
      if(!held&&Math.hypot(ev.clientX-sx,ev.clientY-sy)<6)return;
      if(!held)try{el.setPointerCapture(ev.pointerId)}catch{/* The window still hears the pointer. */}
      held={section:s,x:ev.clientX,y:ev.clientY,...over(ev.clientX,ev.clientY,s.id)};
      const box=scroller?.getBoundingClientRect();
      if(box&&scroller)scroller.scrollTop+=ev.clientY<box.top+50?-14:ev.clientY>box.bottom-50?14:0;
    };
    const stop=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',stop);removeEventListener('keydown',key,true);held=undefined};
    const up=()=>{
      const h=held;stop();
      if(!h)click?.();
      else if(h.on)void save(putSection(layout,s.id,h.before));
    };
    const key=(ev:KeyboardEvent)=>{if(ev.key==='Escape'&&held){ev.preventDefault();ev.stopPropagation();stop()}};
    addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',stop);addEventListener('keydown',key,true);
  }
  function nudge(e:KeyboardEvent,id:string){
    const list=layout.items,i=list.findIndex(p=>p.id===id);
    let next:Layout|undefined;
    if((e.key==='ArrowUp'||e.key==='ArrowLeft')&&i>0)next=putSection(layout,id,list[i-1].id);
    else if((e.key==='ArrowDown'||e.key==='ArrowRight')&&i<list.length-1)next=putSection(layout,id,list[i+2]?.id??null);
    else if(e.key==='Delete')next=removeSection(layout,id);
    else return;
    e.preventDefault();
    void save(next).then(()=>root.querySelector<HTMLElement>(`[data-part="${CSS.escape(id)}"] .cover`)?.focus());
  }
</script>
<svelte:window onkeydown={e=>{if(editing&&e.key==='Escape'&&!e.defaultPrevented)editing=false}}/>

<div class="grid" class:editing bind:this={root}>
  {#each layout.items as p (p.id)}
    {@const s=section(p.id)}
    <div class="section" class:half={p.w===2} class:lifted={held?.section.id===p.id} class:next={held?.on&&held.before===p.id} data-part={p.id}>
      <div class="content" inert={editing}>{@render part(p.id,nameOf(p.id))}</div>
      {#if editing}
        <div class="cover" role="button" tabindex="0" aria-label={nameOf(p.id)+'. Arrow keys move it, Delete takes it off.'} onpointerdown={e=>grab(e,s)} onkeydown={e=>{if(e.target===e.currentTarget)nudge(e,p.id)}}>
          <span class="tag"><Icon name={s.icon} size={14}/>{#if s.plain}{s.name}{/if}</span>
          <span class="tools">
            {#if !s.plain}<input aria-label={'Rename '+nameOf(p.id)} title="Rename" placeholder={s.name} value={nameOf(p.id)} onchange={e=>save(renameSection(layout,p.id,e.currentTarget.value===s.name?'':e.currentTarget.value))} onkeydown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>{/if}
            {#if !s.fixed}<button title={p.w?'Half width. Click for full':'Full width. Click for half'} aria-label={'Change width of '+nameOf(p.id)} onclick={()=>save(resizeSection(layout,p.id))}><Icon name="move-horizontal" size={14}/>{p.w?'½':'Full'}</button>{/if}
            <button title="Take off the Notepad. What you wrote is kept" aria-label={'Remove '+nameOf(p.id)} onclick={()=>save(removeSection(layout,p.id))}><Icon name="x" size={15}/></button>
          </span>
        </div>
      {/if}
    </div>
  {/each}
  {#if editing}<div class="end" class:next={held?.on&&!held.before}></div>{/if}
  {#if !editing&&!layout.items.length}<p class="none">Your Notepad is empty. <button onclick={()=>editing=true}>Add sections</button></p>{/if}
</div>

{#if editing}
  <div class="tray" role="dialog" aria-label="Customise the Notepad">
    <header>
      <div><h2>Customise the Notepad</h2><small>Drag sections where you want them. Click one below to add it.</small></div>
      <button class="btn small ghost" onclick={()=>{void save(before);editing=false}}>Cancel</button>
      <button class="btn small primary" onclick={()=>editing=false}><Icon name="check" size={14}/>Done</button>
    </header>
    <div class="spare">
      {#each spare as s (s.id)}{@render chip(s)}{/each}
      {@render chip(null)}
    </div>
    <div class="starts"><small>Or start from</small>
      {#each PRESETS as p}<button class="btn small ghost" onclick={()=>save({...layout,items:p.items})}>{p.name}</button>{/each}
    </div>
  </div>
{/if}
{#snippet chip(s:Section|null)}
  {@const at=s??section(EXTRA)}
  <button class="add" title={at.text} onpointerdown={e=>{const it=s??more();grab(e,it,()=>void save(putSection(layout,it.id)))}}
    onkeydown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();void save(putSection(layout,(s??more()).id))}}}>
    <span class="seal"><Icon name={s?at.icon:'plus'} size={16}/></span><b>{at.name}</b>
  </button>
{/snippet}
{#if held}<div class="carried" style:left={held.x+'px'} style:top={held.y+'px'}><Icon name={held.section.icon} size={15}/>{layout.names[held.section.id]??held.section.name}</div>{/if}

<style>
  .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:26px 32px;align-items:start}
  .section{position:relative;min-width:0;grid-column:1/-1}
  .half{grid-column:auto}
  .none{grid-column:1/-1;color:var(--ink-2)}
  .none button{color:var(--link);text-decoration:underline}

  .editing{padding-bottom:30px}
  .editing,.tray{user-select:none}
  .editing .section{padding:42px 10px 8px;border:1px solid var(--line-strong);border-radius:calc(var(--radius) + 2px);background:var(--bg-note)}
  .editing .content{max-height:190px;overflow:hidden;opacity:.62}
  .cover{position:absolute;inset:0;cursor:grab;touch-action:none;border-radius:calc(var(--radius) + 2px);transition:box-shadow .15s}
  .cover:hover,.cover:focus-visible{box-shadow:0 0 0 1px var(--accent);outline:0}
  .tag{position:absolute;left:11px;top:11px;display:flex;align-items:center;gap:7px;font:600 12.5px var(--font-ui);color:var(--ink)}
  .tag :global(svg),.carried :global(svg){flex:none;color:var(--accent)}
  .tools{position:absolute;top:6px;right:6px;left:32px;display:flex;justify-content:flex-end;gap:5px;pointer-events:none}
  .tools>*{pointer-events:auto}
  .tools button,.carried{display:flex;align-items:center;gap:6px;border:1px solid var(--line-strong);background:var(--bg-raised);color:var(--ink);font:600 12px var(--font-ui);border-radius:20px}
  .tools button{height:27px;padding:0 8px;flex:none}
  .tools button:hover{color:var(--accent);border-color:var(--accent)}
  .tools input{flex:0 1 230px;min-width:0;margin-right:auto;height:27px;padding:0 8px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--bg-input);color:var(--ink);font:600 12.5px var(--font-ui)}
  .tools input:focus{border-color:var(--accent);outline:0}
  .lifted{opacity:.35}
  .section.next::before{content:'';position:absolute;inset:-14px 0 auto;height:3px;border-radius:3px;background:var(--accent)}
  .half.next::before{inset:0 auto 0 -17px;width:3px;height:auto}
  .end{grid-column:1/-1;min-height:14px;border-radius:3px}
  .end.next{box-shadow:0 3px var(--accent) inset}
  .carried{position:fixed;z-index:60;padding:8px 14px;translate:-50% -130%;pointer-events:none;box-shadow:var(--shadow);border-color:var(--accent)}

  .tray{position:sticky;bottom:12px;z-index:20;padding:12px 14px;border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);border-radius:calc(var(--radius) + 6px);background:color-mix(in srgb,var(--bg-raised) 88%,transparent);backdrop-filter:blur(9px) saturate(1.3);box-shadow:var(--shadow);animation:up .24s cubic-bezier(.2,.8,.3,1)}
  @keyframes up{from{opacity:0;translate:0 26px}}
  .tray header{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:10px}
  .tray header div{flex:1;min-width:200px}
  .tray h2{margin:0;padding:0;border:0;font:600 19px/1.2 var(--font-display);color:var(--h1)}
  small{font-size:12.5px;color:var(--ink-2)}
  .spare,.starts{display:flex;flex-wrap:wrap;align-items:center;gap:7px}
  .spare{max-height:128px;overflow-y:auto}
  .starts{margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}
  .add{display:flex;align-items:center;gap:9px;padding:5px 13px 5px 6px;border:1px solid var(--line-strong);border-radius:24px;background:color-mix(in srgb,var(--bg-note) 60%,transparent);touch-action:none;transition:background .14s,border-color .14s}
  .add:hover,.add:focus-visible{border-color:var(--accent);background:var(--accent-soft)}
  .seal{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;color:var(--accent);background:var(--accent-soft)}
  .add b{font:600 14px var(--font-display);color:var(--ink)}
  @media(prefers-reduced-motion:reduce){.tray{animation:none}}
  @container(max-width:670px){.half{grid-column:1/-1}}
</style>
