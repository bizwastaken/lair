<script lang="ts">
  import {tick} from 'svelte';
  import {app} from '../store.svelte';
  import {blankScene,sceneWords} from '../oneShot';
  import {askName} from '../naming.svelte';
  import {showMenu,type MenuItem} from '../contextmenu.svelte';
  import {emptyMap,mapKey,cleanMap,columns,canConnect,linearPaths,sceneMarks,type SceneMap} from '../sceneMap';
  import {createSceneNote,sceneMap,withRecaps,importOutline,outlineSteps,scenePlans} from '../sceneNotes';
  import type {Page} from '../types';
  import Icon from './Icon.svelte';

  let {page,locked,toggle,close,open}:{page:Page;locked:boolean;toggle:()=>void;close:()=>void;open:(id:string)=>void}=$props();
  const uid=$props.id();
  const saved=$derived(sceneMap(page.id));
  const map=$derived(saved??emptyMap());
  const outline=$derived(saved?[]:outlineSteps(page));
  const available=$derived(app.pages.filter(p=>p.parent_id===page.id&&p.subtype==='Scene'&&!columns(map).flat().includes(p.id)));
  let busy=$state(false),view=$state<HTMLDivElement>()!,board=$state<HTMLDivElement>()!;
  let marks=$state<Record<string,ReturnType<typeof sceneMarks>|null>>({});
  $effect(()=>{
    const ids=map.steps.flat();
    let alive=true;
    Promise.all(ids.map(async id=>{
      const note=await app.readNote(id);
      return [id,note&&sceneMarks(note)] as const;
    })).then(entries=>{if(alive)marks=Object.fromEntries(entries)}).catch(()=>app.notify('Could not load scene details.','error'));
    return ()=>{alive=false};
  });
  function hasEncounter(id:string){
    const links=app.settings.sessionEncountersV1 as Record<string,string[]>|undefined;
    const encounters=app.settings.encountersV1 as {id:string}[]|undefined;
    return marks[id]?.encounter||encounters?.some(e=>links?.[id]?.includes(e.id)||scenePlans()[id]?.some(p=>p.encounter===e.id));
  }
  const title=(id:string)=>app.pageById.get(id)?.title??'';
  async function update(change:(world:string|null)=>SceneMap|Promise<SceneMap>,focus?:()=>string){
    if(locked||busy)return;
    cancel();
    busy=true;
    const world=app.worldPath,key=mapKey(page.id),before=app.settings[key];
    try{
      const next=await withRecaps(page,await change(world),world);
      if(world!==app.worldPath||!app.pageById.has(page.id))return;
      try{await app.setSetting(key,cleanMap(next,()=>true))}
      catch(err){if(world===app.worldPath)app.settings={...app.settings,[key]:before};throw err}
      await tick();
      if(focus&&view?.isConnected){
        const target=cards.find(c=>c.id===focus());
        if(target)view.scrollTo({left:target.x+width/2-view.clientWidth/2,behavior:'smooth'});
      }
    }catch{app.notify('Could not save the scene map. Check the notes under this session before trying again.','error')}
    finally{busy=false}
  }
  async function add(index=map.steps.length,parallel=false,existing=''){
    const world=app.worldPath;
    const name=existing?title(existing):await askName({kind:'scene',icon:'clapperboard',note:true});
    if(!name||world!==app.worldPath||!view?.isConnected)return;
    let id=existing;
    await update(async w=>{
      const template=app.templatesFor(page.type_id).find(t=>t.id==='scene');
      const body=page.subtype==='One-shot'?sceneWords(blankScene()):template?.body??'';
      id ||= await createSceneNote(page,name,body,w);
      const steps=map.steps.map(g=>[...g]);
      if(parallel)steps[index].push(id);
      else steps.splice(index,0,[id]);
      return {...map,steps};
    },()=>id);
  }
  function shift(index:number,by:number){
    const steps=[...map.steps];
    steps.splice(index+by,0,...steps.splice(index,1));
    return update(()=>({...map,steps}));
  }
  function options(e:MouseEvent,id:string,index:number){
    if(locked||busy)return;
    cancel();
    const items:MenuItem[]=[
      {head:title(id),icon:'clapperboard'},
      {label:'Insert scene after',icon:'plus',run:()=>add(index+1)},
      {label:'Add parallel scene',icon:'columns-2',run:()=>add(index,true)},
      {label:'Move step earlier',icon:'arrow-left',disabled:index===0,run:()=>shift(index,-1)},
      {label:'Move step later',icon:'arrow-right',disabled:index===map.steps.length-1,run:()=>shift(index,1)}
    ];
    for(const route of map.routes){
      if(!route.includes(id))continue;
      const [a,b]=route;
      items.push({label:'Remove path '+(a===id?'to '+title(b):'from '+title(a)),icon:'x',run:()=>removePath(a,b)});
    }
    items.push({sep:true},{label:'Remove from map and keep note',icon:'trash-2',confirm:true,
      run:()=>update(()=>cleanMap(map,key=>key!==id))});
    showMenu(e,items);
  }
  function removePath(a:string,b:string){
    return update(()=>({...map,routes:map.routes.filter(([x,y])=>x!==a||y!==b)}));
  }

  const width=196,height=126,dx=252,dy=158;
  let viewport=$state(0),zoom=$state(1);
  let pan:{x:number;scroll:number}|undefined;
  function beginPan(e:PointerEvent){
    if(e.button!==0||(e.target as Element).closest('button,ol'))return;
    cancel();
    if(view.scrollWidth<=view.clientWidth)return;
    view.setPointerCapture(e.pointerId);
    pan={x:e.clientX,scroll:view.scrollLeft};
  }
  const cols=$derived(columns(map));
  const rows=$derived(Math.max(1,...cols.map(c=>c.length)));
  const pad=$derived(54+map.routes.length*24);
  const natural=$derived(cols.length*dx);
  const normal=$derived(Math.max(.76,Math.min(1,viewport/natural)));
  const scale=$derived(Math.max(.08,normal*zoom));
  const wide=$derived(Math.max(viewport/scale,natural));
  const tall=$derived(Math.max(360,pad+rows*dy+54));
  const cards=$derived(cols.flatMap((group,i)=>group.map((id,j)=>({
    id,i,j,x:(wide-natural+dx-width)/2+i*dx,
    y:(tall+pad-54-height)/2+(j-(group.length-1)/2)*dy
  }))));
  const byId=$derived(new Map(cards.map(c=>[c.id,c])));
  function path(a:string,b:string,lane=-1){
    const from=byId.get(a)!,to=byId.get(b)!;
    const x=from.x+width,y=from.y+height/2,u=to.x-6,v=to.y+height/2;
    if(lane<0)return ['M',x,y,'C',x+29,y,u-29,v,u,v].join(' ');
    const h=pad-22-lane*24;
    return ['M',x,y,'h',8,'Q',x+22,y,x+22,y-14,'V',h+14,'Q',x+22,h,x+36,h,
      'H',u-32,'Q',u-18,h,u-18,h+14,'V',v-14,'Q',u-18,v,u-4,v,'H',u].join(' ');
  }
  let source=$state(''),hover=$state(''),preview=$state(''),dragging=false;
  let point={x:0,y:0},frame=0;
  function cancel(){
    source='';hover='';preview='';dragging=false;cancelAnimationFrame(frame);
  }
  $effect(()=>()=>cancelAnimationFrame(frame));
  function connect(id:string){
    const a=source;
    cancel();
    if(canConnect(map,a,id))void update(()=>({...map,routes:[...map.routes,[a,id]]}));
  }
  function track(e:PointerEvent){
    if(!dragging)return;
    point={x:e.clientX,y:e.clientY};
    draw();
  }
  function draw(){
    cancelAnimationFrame(frame);
    const r=view.getBoundingClientRect();
    const delta=point.x>r.right-36?10:point.x<r.left+36?-10:0;
    if(delta){const left=view.scrollLeft;view.scrollLeft+=delta;if(view.scrollLeft!==left)frame=requestAnimationFrame(draw)}
    const b=board.getBoundingClientRect();
    const x=(point.x-b.left)/scale,y=(point.y-b.top)/scale;
    const from=byId.get(source);
    if(!from)return cancel();
    hover=cards.find(c=>x>=c.x-5&&x<=c.x+width+5&&y>=c.y&&y<=c.y+height&&canConnect(map,source,c.id))?.id??'';
    preview=hover?path(source,hover,map.routes.length):['M',from.x+width,from.y+height/2,'L',x,y].join(' ');
  }
</script>

<svelte:window onkeydown={e=>{if(source&&e.key==='Escape')cancel()}}/>
<section class="scene-board" aria-label="Scene map">
  <header>
    <div class="heading"><small>Scene map</small><h2>{page.title}</h2></div>
    <button class="btn ghost" onclick={close} disabled={busy}><Icon name="file-text" size={15}/>Session note</button>
    <button class="btn ghost icon" title={locked?'Unlock map':'Lock map'} onclick={()=>{cancel();toggle()}} disabled={busy}><Icon name={locked?'lock':'lock-open'} size={15}/></button>
    {#if !locked}
      {#if available.length}<button class="btn" disabled={busy} onclick={e=>showMenu(e,available.map(p=>({label:p.title,run:()=>add(map.steps.length,false,p.id)})))}>Restore scene</button>{/if}
      <button class="btn primary" disabled={busy} onclick={()=>add()}><Icon name="plus" size={15}/>Add scene</button>
    {/if}
  </header>
  <div class="surface" role="region" aria-label="Scene paths" bind:this={view} bind:clientWidth={viewport} class:movable={wide*scale>viewport+1}
    onpointerdown={beginPan} onpointermove={e=>{if(pan)view.scrollLeft=pan.scroll+pan.x-e.clientX}}
    onlostpointercapture={()=>pan=undefined}>
    {#if !map.start||!map.finish}
      <div class="empty">
        {#if saved}
          <h3>A recap note is missing</h3>
          {#if !locked}<button class="btn" disabled={busy} onclick={()=>update(()=>map)}>Restore missing recap boxes</button>{/if}
        {:else}
          <Icon name="clapperboard" size={32}/>
          {#if outline.length}
            <h3>Build from your scenes</h3>
            <ol>{#each outline as group}<li>{group.map(s=>s.name).join(' or ')}</li>{/each}</ol>
            <p>Create a note for each scene and keep the original session note intact.</p>
            {#if !locked}<button class="btn primary" disabled={busy} onclick={()=>update(w=>importOutline(page,w))}>Use existing scenes</button>{/if}
          {:else}
            <h3>Start with a scene</h3>
            <p>Each scene opens as a note. Your first scene adds a recap at each end of the map.</p>
          {/if}
        {/if}
      </div>
    {:else}
      <div style:width={wide*scale+'px'} style:height={tall*scale+'px'} class="frame">
        <div class="board" bind:this={board} style:width={wide+'px'} style:height={tall+'px'} style:transform={'scale('+scale+')'}>
          <svg width={wide} height={tall} aria-hidden="true">
            <defs><marker id={uid} markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="var(--accent)"/></marker></defs>
            {#each linearPaths(map) as [a,b]}<path class="line" d={path(a,b)} marker-end={'url(#'+uid+')'}/>{/each}
            {#each map.routes as [a,b],i}<path class="line extra" d={path(a,b,i)} marker-end={'url(#'+uid+')'}/>{/each}
            {#if preview}<path class="line preview" d={preview} marker-end={'url(#'+uid+')'}/>{/if}
          </svg>
          {#each map.routes as [a,b],i}
            {#if !locked}<button class="remove" disabled={busy} style:left={(byId.get(a)!.x+width+byId.get(b)!.x)/2+'px'} style:top={pad-22-i*24+'px'} title={'Remove path from '+title(a)+' to '+title(b)} onclick={()=>removePath(a,b)}><Icon name="x" size={13}/></button>{/if}
          {/each}
          {#each cards as c (c.id)}
            {@const recap=c.i===0||c.id===map.finish}
            {@const label=recap?(c.i===0?'Last session':'This session'):title(c.id)}
            {@const target=!!source&&canConnect(map,source,c.id)}
            <div class="box" class:recap class:target class:over={hover===c.id||source===c.id}
              style:left={c.x+'px'} style:top={c.y+'px'} style:width={width+'px'} style:height={height+'px'}>
              <button class="note" disabled={busy||!!source&&!target} onclick={()=>source?connect(c.id):open(c.id)}
                title={source?'Connect to '+label:title(c.id)} oncontextmenu={e=>{if(!recap&&!locked)options(e,c.id,c.i-1)}}>
                <small>{#if recap}<Icon name="book-open" size={13}/>Recap{:else}Scene {c.i}{cols[c.i].length>1?String.fromCharCode(65+c.j):''}{/if}</small>
                <strong>{label}</strong>
                <span class="details">
                  {#if hasEncounter(c.id)}<span title="Encounter" aria-label="Encounter"><Icon name="swords" size={15}/></span>{/if}
                  {#if marks[c.id]?.treasure}<span title="Treasure" aria-label="Treasure"><Icon name="gem" size={15}/></span>{/if}
                  <span class="summary">{app.pageById.get(c.id)?.summary}</span>
                </span>
              </button>
              {#if !locked&&!recap}
                <button class="options" title={'Options for '+label} onclick={e=>options(e,c.id,c.i-1)}><Icon name="ellipsis" size={16}/></button>
              {/if}
              {#if !locked&&c.i<cols.length-2}
                <button class="port" title={'Add path from '+label} disabled={busy}
                  onpointerdown={e=>{if(e.button!==0)return;cancel();source=c.id;dragging=true;e.currentTarget.setPointerCapture(e.pointerId)}}
                  onpointermove={track} onpointercancel={cancel}
                  onpointerup={e=>{if(!dragging)return;track(e);dragging=false;cancelAnimationFrame(frame);preview='';if(hover)connect(hover)}}
                  onclick={e=>{if(e.detail===0)source=c.id}}><Icon name="arrow-right" size={13}/></button>
              {/if}
            </div>
          {/each}
        </div>
      </div>
    {/if}
  </div>
  {#if saved}
    <footer>
      {#if source}<span>Choose a highlighted destination.</span><button class="btn small" onclick={cancel}>Cancel</button>
      {:else if !locked&&map.steps.length}<span>Drag an arrow to a later box to add a path.</span>{/if}
      <div class="zoom">
        <button title="Zoom out" disabled={zoom<=.65} onclick={()=>zoom-=.15}><Icon name="minus" size={14}/></button>
        <button onclick={()=>zoom=Math.min(1,viewport/natural)/normal}>Fit</button>
        <button title="Zoom in" disabled={zoom>=1.9} onclick={()=>zoom+=.15}><Icon name="plus" size={14}/></button>
      </div>
    </footer>
  {/if}
</section>

<style>
  .scene-board{padding:clamp(12px,3cqw,40px);max-width:1760px;margin:auto;color:var(--ink)}
  header,footer,.zoom,.details,small{display:flex;align-items:center;gap:8px}
  header,footer{flex-wrap:wrap;padding:12px 0}
  .heading{margin-right:auto;min-width:0}
  small{font:600 11px var(--font-ui);color:var(--accent);letter-spacing:.1em;text-transform:uppercase}
  h2,h3,strong{font:600 28px/1.1 var(--font-display);margin:6px 0 0;overflow-wrap:anywhere}
  h3{font-size:23px}
  footer,.empty{font:13px/1.5 var(--font-ui);color:var(--ink-2)}
  .empty ol{text-align:left;margin:14px 0;padding:10px 12px 10px 32px;max-height:210px;overflow:auto;border-block:1px solid var(--line)}
  .empty li{padding:4px;overflow-wrap:anywhere}
  .empty li::marker{color:var(--accent)}
  .empty button{margin-top:14px}
  .surface{overflow:auto;border:1px solid var(--line-strong);border-radius:var(--radius);background-color:var(--bg-app);background-image:radial-gradient(circle,var(--line-strong) .9px,transparent 1px);background-size:21px 21px;min-height:clamp(360px,58vh,780px);display:grid;align-items:center}
  .movable{cursor:grab;touch-action:pan-y}
  .movable:active{cursor:grabbing}
  .empty{padding:30px 18px;max-width:360px;margin:auto;text-align:center;background:var(--bg-note);border:1px solid var(--line);border-radius:var(--radius)}
  .empty p{margin:10px 0 0}
  .frame{position:relative;overflow:clip}
  .board{position:absolute;transform-origin:0 0}
  .line{stroke:var(--accent);stroke-width:2;fill:none}
  .preview{stroke-dasharray:6 4}
  .box{position:absolute;border:1px solid var(--line-strong);border-radius:var(--radius);background:var(--bg-raised);box-shadow:0 3px 8px color-mix(in srgb,var(--ink) 5%,transparent)}
  .box:not(.recap){border-top:3px solid var(--accent)}
  .recap{background:var(--bg-note)}
  .recap small{color:var(--ink-2)}
  .box:has(.note:enabled:hover),.target,.over{border-color:var(--accent)}
  .target,.over{outline:1px solid var(--accent)}
  .over{outline-offset:3px}
  button{color:inherit}
  .note{display:flex;flex-direction:column;align-items:start;width:100%;height:100%;padding:15px;text-align:left}
  strong{font-size:20px;display:-webkit-box;line-clamp:2;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:11px}
  .details{color:var(--accent);max-width:100%;margin-top:auto}
  .summary{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:var(--ink-2)}
  .port,.options,.remove{position:absolute;display:grid;place-items:center;width:24px;height:24px;color:var(--ink-2);border-radius:50%}
  .port,.remove{border:1px solid var(--accent);color:var(--accent);background:var(--bg-note);transform:translate(-50%,-50%)}
  .port{top:50%;left:100%;touch-action:none;cursor:crosshair}
  .remove{width:18px;height:18px}
  .options{right:8px;top:8px}
  .zoom{margin-left:auto;gap:0;border:1px solid var(--line);border-radius:var(--radius)}
  .zoom button{height:30px;padding:0 10px;display:grid;place-items:center}
  .port:hover,.remove:hover,.options:hover,.zoom button:enabled:hover{background:var(--accent);color:var(--accent-ink)}
  @container(max-width:540px){.heading{flex-basis:100%}}
</style>
