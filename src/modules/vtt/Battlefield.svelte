<script lang="ts">
  import {untrack} from 'svelte';
  import {app} from '../../lib/store.svelte';
  import {api} from '../../lib/api';
  import {initiative, CONDITIONS, type Combatant} from '../../lib/tools/initiative.svelte';
  import {detached} from '../../lib/panes.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import type {BattleMap} from '../../lib/types';
  import {newScene,place,calibrate,distance,squareCenter,squares,pathCells,templateEnd,type Scene,type Point,type Token,type Stroke} from './scene';
  import {sightOutline,outlinePath,crosses,cutWalls} from './sight';
  import {tvBox} from './tvView';
  import {tv} from './tv.svelte';
  import Mist from './Mist.svelte';

  let {map}:{map?:BattleMap}=$props();
  const key=untrack(()=>'battle.'+(map?.id??'blank'));
  let scene=$state<Scene>({...newScene(),...structuredClone($state.snapshot(app.settings[key] as Scene|undefined))});
  initiative.sync();
  let height=$state(800), zoom=$state(1), pan=$state({x:0,y:0});
  let board:SVGSVGElement;
  let panel:HTMLElement;
  let current=$state(''), name=$state(''), foe=$state(true), query=$state('');
  const selected=$derived(scene.tokens.find(t=>t.id===current));
  const combat=$derived(initiative.combat.list.find(c=>c.id===selected?.combat));
  const size=$derived(1200/scene.grid);
  const roster=$derived(app.pages.filter(p=>['character','creature'].includes(p.type_id) && p.title.toLowerCase().includes(query.trim().toLowerCase())).slice(0,12));
  const tools=['Move','Party','Measure','Radius','Cone','Wall','Door','Reveal','Hide'] as const;
  const icons={Move:'move',Party:'users',Door:'door-open',Measure:'ruler',Radius:'circle',Cone:'triangle',Wall:'brick-wall',Reveal:'eye',Hide:'eye-off'};
  let hover=$state<Point>();
  let tool=$state<typeof tools[number]>('Move');
  let line=$state<{a:Point;b:Point}>(), brush=$state<Stroke>();
  let box=$state<{a:Point;b:Point}>(), boxing=$state(false);
  let drag=$state.raw<{start:Point;origin?:Point;party?:Point;frame?:Point;pointer:number;pan:boolean}>();
  let failed=$state(false), aligning=$state(false), span=$state(5), brushSize=$state(1.4);
  let amount=$state(1);
  $effect(()=>{if(current)amount=1});
  let past=$state.raw<Scene[]>([]), future=$state.raw<Scene[]>([]);
  let saved=untrack(()=>$state.snapshot(scene));
  let revision=0;
  // The picture sets the map's height, so nothing goes to the TV before it loads.
  let ready=$state(untrack(()=>!map?.image));
  const onTv=$derived(tv.open&&tv.key===key);
  $effect(()=>{
    if(!onTv||!ready)return;
    tv.scene=scene;tv.height=height;tv.image=map?.image?app.asset(map.image):'';
    tv.live=drag?.party?brush:undefined;
    tv.shape=line&&(tool==='Measure'||tool==='Radius'||tool==='Cone')?{tool,...line,label:readout(line.a,line.b)}:undefined;
  });
  $effect(()=>()=>{if(tv.key===key){tv.live=undefined;tv.shape=undefined}});
  const frame=$derived.by(()=>{
    if(!onTv||tv.setup.mode!=='real')return;
    const {center,width,height:h}=tvBox(tv.setup,tv.window,tv.screen,scene.grid,height,tv.center[key]);
    const [w,t]=tv.setup.rotation%180?[h,width]:[width,h];
    return {x:center.x-w/2,y:center.y-t/2,width:w,height:t,center};
  });
  const glance=(p:Point)=>outlinePath(sightOutline(p,scene.walls,height,scene.sight/scene.feet*size));
  const sighting=(path:string):Stroke=>({path,radius:size*.12,reveal:true,area:true});
  // Clear the fog from where the party stands. The caller saves.
  function look(){
    if(!scene.fog||!scene.party)return;
    const path=glance(scene.party);
    if(path)scene.strokes.push(sighting(path));
  }
  function setParty(p:Point){
    const first=!scene.party;
    scene.party=place(p,scene,height);
    if(first&&!scene.fog&&!scene.strokes.length)scene.fog=true;
    look();save();
  }
  function step(x:number,y:number){
    if(!scene.party)return;
    const to=place({x:scene.party.x+x*size,y:scene.party.y+y*size},scene,height);
    if(to.x===scene.party.x&&to.y===scene.party.y||crosses(scene.party,to,scene.walls))return;
    scene.party=to;look();save();
  }
  function persist(){
    const n=++revision;
    app.setSetting(key,saved).then(()=>{if(n===revision)failed=false}).catch(()=>{if(n===revision)failed=true});
  }
  function save(){
    past=[...past.slice(-29),saved];
    future=[];
    saved=$state.snapshot(scene);
    persist();
  }
  function restore(redo=false){
    const stack=redo?future:past;
    if(drag||!stack.length)return;
    if(redo){past=[...past,saved];future=stack.slice(0,-1)}
    else{future=[...future,saved];past=stack.slice(0,-1)}
    saved=stack[stack.length-1];
    scene=structuredClone(saved);
    line=undefined;
    aligning=false;
    persist();
  }
  function mode(t:typeof tool){
    cancel();
    tool=t;aligning=false;gridOpen=false;line=undefined;
  }
  $effect(()=>{
    void detached.vtt;
    const win=board?.ownerDocument.defaultView??window;
    win.addEventListener('keydown',keys);
    return ()=>win.removeEventListener('keydown',keys);
  });
  function keys(e:KeyboardEvent){
    if(e.defaultPrevented||(!detached.vtt&&(document.querySelector('aside.wide:not([hidden])')||(e.target as Element)?.closest('.combat-sidebar')))||app.paletteOpen||app.gallery||document.querySelector('dialog[open]')||
      (e.target as Element)?.closest('input,textarea,select,[contenteditable]'))return;
    const key=e.key.toLowerCase();
    if(key==='escape'){mode('Move');return}
    if(drag)return;
    if(e.ctrlKey||e.metaKey){
      if(key==='z'||key==='y'){e.preventDefault();restore(key==='y'||e.shiftKey)}
      return;
    }
    if(e.altKey||e.repeat)return;
    if(key==='delete'&&selected&&tool==='Move'&&!aligning)remove(selected);
    if(key==='f')fit();
    const arrow={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key];
    if(arrow&&tool==='Party'&&scene.party){e.preventDefault();step(arrow[0],arrow[1])}
  }
  function point(e:MouseEvent){
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM()!.inverse());
    return {x:p.x,y:p.y};
  }
  function fit(){zoom=1;pan={x:0,y:0};}
  function scale(factor:number,p:Point={x:pan.x+600/zoom,y:pan.y+height/2/zoom}){
    const before=zoom;
    zoom=Math.max(1,Math.min(10,zoom*factor));
    pan=zoom===1?{x:0,y:0}:{x:p.x-(p.x-pan.x)*before/zoom,y:p.y-(p.y-pan.y)*before/zoom};
  }
  function add(label:string,enemy:boolean,page?:string,c?:Combatant,at?:Point,cells=1){
    if(!label.trim())return;
    const id=crypto.randomUUID();
    let p=place(at??{x:pan.x+600/zoom,y:pan.y+height/2/zoom},scene,height,cells);
    const center=p;
    for(let i=0;i<Math.min(800,scene.grid*height/size) && scene.tokens.some(t=>Math.hypot(t.x-p.x,t.y-p.y)<size*((t.cells??1)+cells)*.46);i++){
      const ring=Math.floor(Math.sqrt(i))+1;
      const angle=i*2.4;
      p=place({x:center.x+Math.round(ring*Math.cos(angle))*size,y:center.y+Math.round(ring*Math.sin(angle))*size},scene,height,cells);
    }
    scene.tokens.push({...p,id,cells,name:label.trim(),foe:enemy,page,combat:c?.id});
    current=id;name='';mode('Move');panel.scrollTop=0;save();
  }
  function drop(e:DragEvent){
    e.preventDefault();
    const title=e.dataTransfer?.getData('text/lair-page');
    if(!title)return;
    const page=app.pageByTitle.get(title.toLowerCase());
    if(page)add(page.title,page.type_id==='creature',page.id,undefined,point(e));
  }
  function duplicate(t:Token){
    let i=2;
    const base=t.name.replace(/ #\d+$/,'');
    while(scene.tokens.some(t=>t.name===base+' #'+i))i++;
    add(base+' #'+i,t.foe,t.page,undefined,t,t.cells);
  }
  function resize(t:Token,cells:number){
    t.cells=cells;Object.assign(t,place(t,scene,height,cells));save();
  }
  function attach(t:Token,c:Combatant){
    // Map history should never unlink a combatant or roll back their live stats.
    t.combat=c.id;
    for(const entry of [...past,...future]){
      const token=entry.tokens.find(v=>v.id===t.id);
      if(token)token.combat=c.id;
    }
    saved=$state.snapshot(scene);persist();
  }
  function focusToken(t:Token){
    mode('Move');current=t.id;panel.scrollTop=0;
    if(zoom>1)pan={x:t.x-600/zoom,y:t.y-height/2/zoom};
  }
  async function link(t:Token){
    if(t.page){
      const world=app.worldPath;
      const p=await api.getPage(t.page);
      if(world!==app.worldPath||!scene.tokens.includes(t)||t.combat && initiative.combat.list.some(c=>c.id===t.combat))return;
      if(p){
        const party=p.subtype==='Party member';
        const existing=party?initiative.combat.list.find(c=>c.page===p.id):undefined;
        const c=existing??initiative.addFromPage(p,party?'party':t.foe?'foe':'ally');
        attach(t,c);return;
      }
    }
    initiative.addCustom(t.name,t.foe?'foe':'ally');
    const c=initiative.combat.list.at(-1)!;
    
    attach(t,c);
  }
  function corner(p:Point){
    function axis(n:number,offset:number,max:number){
      const o=offset/100;
      return Math.min(max,Math.max(0,scene.snap?(Math.round(n/size-o)+o)*size:n));
    }
    return {x:axis(p.x,scene.dx,1200),y:axis(p.y,scene.dy,height)};
  }
  function readout(a:Point,b:Point){
    if (tool==='Move' && selected && !scene.snap) {
      const grid={...scene,snap:true};
      a=place(a,grid,height,selected.cells);
      b=place(b,grid,height,selected.cells);
    }
    const shape=tool==='Radius'||tool==='Cone';
    const count=shape?Math.round(Math.hypot(b.x-a.x,b.y-a.y)/size):squares(a,b,scene);
    const feet=shape?+(count*scene.feet).toFixed(4):distance(a,b,scene);
    return count+' sq · '+feet+' ft';
  }
  function down(e:PointerEvent){
    if(drag || (e.button!==0&&e.button!==1))return;
    const p=point(e);
    const id=(e.target as Element).closest('[data-token]')?.getAttribute('data-token')??'';
    const handles=!aligning&&e.button===0&&(tool==='Move'||tool==='Party');
    const door=handles?(e.target as Element).closest('[data-door]')?.getAttribute('data-door'):undefined;
    if(door){
      const w=scene.walls[+door];
      w.open=!w.open;
      if(w.open)look();
      save();return;
    }
    const party=handles&&scene.party&&(e.target as Element).closest('[data-party]')?{...scene.party}:undefined;
    const framing=handles&&frame&&(e.target as Element).closest('[data-frame]')?frame.center:undefined;
    const panning=e.button===1||(!aligning&&tool==='Move'&&!id&&!party&&!framing);
    if(!panning&&(p.x<0||p.x>1200||p.y<0||p.y>height))return;
    e.preventDefault();
    if(tool==='Party'&&!party&&!framing&&!panning&&!aligning){setParty(p);return}
    board.setPointerCapture(e.pointerId);
    if(party||framing){
      drag={pointer:e.pointerId,start:p,party,frame:framing,pan:false};
      if(party&&scene.fog)brush=sighting(glance(party));
      return;
    }
    if(tool==='Move'&&!aligning&&e.button===0){current=id;if(id)panel.scrollTop=0}
    const origin=!panning&&!aligning&&tool==='Move'&&selected?{x:selected.x,y:selected.y}:undefined;
    drag={pointer:e.pointerId,start:p,origin,pan:panning};
    if(panning)return;
    if(aligning)line={a:p,b:p};
    else if(tool==='Measure'||tool==='Radius'||tool==='Cone'){
      const a=squareCenter(p,scene,height);
      line={a,b:a};
    }
    if(tool==='Wall'||tool==='Door')line={a:corner(p),b:corner(p)};
    if((tool==='Reveal'||tool==='Hide')&&boxing)box={a:p,b:p};
    else if(tool==='Reveal'||tool==='Hide')brush={path:'M'+p.x+' '+p.y+' l0.01 0',radius:size*brushSize,reveal:tool==='Reveal'};
  }
  function move(e:PointerEvent){
    if(tool==='Reveal'||tool==='Hide')hover=point(e);
    if(!drag||drag.pointer!==e.pointerId)return;
    const p=point(e);
    if(drag.pan){
      if(zoom>1)pan={x:pan.x+drag.start.x-p.x,y:pan.y+drag.start.y-p.y};
    }else if(drag.party&&scene.party){
      const to=place(p,scene,height);
      // Walls hold the marker back, so a slip never uncovers the next room.
      if((to.x!==scene.party.x||to.y!==scene.party.y)&&!crosses(scene.party,to,scene.walls)){
        scene.party=to;
        const path=brush?glance(to):'';
        if(brush&&path&&!brush.path.includes(path))brush.path+=' '+path;
      }
    }else if(drag.frame)tv.center[key]={x:Math.max(0,Math.min(1200,drag.frame.x+p.x-drag.start.x)),y:Math.max(0,Math.min(height,drag.frame.y+p.y-drag.start.y))};
    else if(box)box.b={x:Math.max(0,Math.min(1200,p.x)),y:Math.max(0,Math.min(height,p.y))};
    else if(brush)brush.path+=' L'+p.x.toFixed(1)+' '+p.y.toFixed(1);
    else if(line){
      if(aligning)line.b=p;
      else if(tool==='Wall'||tool==='Door')line.b=corner(p);
      else if(tool==='Measure')line.b=squareCenter(p,scene,height);
      else line.b=templateEnd(line.a,p,scene);
    }
    else if(drag.origin && selected){
      const x=drag.origin.x+p.x-drag.start.x,y=drag.origin.y+p.y-drag.start.y;
      Object.assign(selected,place({x,y},scene,height,selected.cells));
    }
  }
  function up(e:PointerEvent){
    if(!drag||drag.pointer!==e.pointerId)return;
    if(line&&!drag.pan)move(e);
    const {origin,party,frame:framing,pan:panning}=drag;
    drag=undefined;
    if(panning||framing)return;
    if(party){
      const seen=brush,moved=scene.party&&(party.x!==scene.party.x||party.y!==scene.party.y);
      brush=undefined;
      if(moved){if(seen)scene.strokes.push(seen);save()}
      return;
    }
    if(box){
      const {a,b}=box;
      box=undefined;
      if(Math.abs(a.x-b.x)>2&&Math.abs(a.y-b.y)>2){
        scene.strokes.push({path:`M${a.x.toFixed(1)} ${a.y.toFixed(1)} H${b.x.toFixed(1)} V${b.y.toFixed(1)} H${a.x.toFixed(1)} Z`,radius:0,reveal:tool==='Reveal',area:true});
        save();
      }
      return;
    }
    if(aligning&&line){
      const grid=calibrate(line.a,line.b,span);
      if(grid){
        Object.assign(scene,grid);scene.show=true;aligning=false;save();
      }else app.notify('Trace a longer span or adjust the square count. Use 2–200 columns.','error');
      line=undefined;
    }else if((tool==='Wall'||tool==='Door')&&line){
      if(Math.hypot(line.a.x-line.b.x,line.a.y-line.b.y)>1){
        if(tool==='Door'){
          const door={...line,door:true,open:false};
          scene.walls=[...cutWalls(scene.walls,door,size*.2),door];
        }else scene.walls.push(line);
        save();
      }
      line=undefined;
    }else if(brush){scene.strokes.push(brush);brush=undefined;save();}
    else if(origin&&selected&&(origin.x!==selected.x||origin.y!==selected.y))save();
  }
  function cancel(){
    if(drag?.origin&&selected)Object.assign(selected,drag.origin);
    if(drag?.party)scene.party=drag.party;
    if(drag?.frame)tv.center[key]=drag.frame;
    drag=undefined;brush=undefined;line=undefined;box=undefined;
  }
  function remove(t:Token){scene.tokens=scene.tokens.filter(v=>v.id!==t.id);current='';save();}
  function fog(on:boolean){
    // Undo brings the old fog back, so there is nothing to confirm.
    scene.fog=on;scene.strokes=[];look();save();
  }
  function eraseWall(e:MouseEvent){
    const wall=(e.target as Element).closest('[data-wall]')?.getAttribute('data-wall');
    if(!wall||tool!=='Wall'&&tool!=='Door')return;
    e.preventDefault();e.stopPropagation();
    cancel();
    scene.walls.splice(+wall,1);save();
  }
  let gridOpen=$state(false);
  let tokensOpen=$state(untrack(()=>!!scene.tokens.length));
  let unreadable=$state(false);
</script>


<div class="field">
  <div class="surface">
    <nav aria-label="Battle tools">
      {#each tools as t}
        <button class:chosen={tool===t&&!aligning} aria-pressed={tool===t&&!aligning} onclick={()=>mode(t)}><Icon name={icons[t]} size={14}/>{t}</button>
      {/each}
      <button class:chosen={gridOpen} aria-expanded={gridOpen} onclick={()=>{const open=!gridOpen;mode('Move');gridOpen=open}}><Icon name="grid-2x2" size={14}/>Grid</button>
      <button class="undo" title="Undo map edit (Ctrl+Z)" disabled={!past.length} onclick={()=>restore()}><Icon name="undo-2" size={15}/></button>
      <button title="Redo map edit (Ctrl+Shift+Z)" disabled={!future.length} onclick={()=>restore(true)}><Icon name="redo-2" size={15}/></button>
    </nav>
    {#if gridOpen}
      <div class="config">
        <label>Columns <input type="range" min="2" max="200" step="any" value={scene.grid} oninput={e=>scene.grid=Math.round(+e.currentTarget.value)} onchange={save}/>{+scene.grid.toFixed(2)}</label>
        <label>X <input type="range" min="-50" max="50" step="any" bind:value={scene.dx} onchange={save}/></label>
        <label>Y <input type="range" min="-50" max="50" step="any" bind:value={scene.dy} onchange={save}/></label>
        <label>Ink <input type="range" min="5" max="100" bind:value={scene.opacity} onchange={save}/></label>
        <label><input type="checkbox" bind:checked={scene.show} onchange={save}/> Visible</label>
        <label><input type="checkbox" bind:checked={scene.snap} onchange={save}/> Snap</label>
      </div>
    {/if}
    {#if gridOpen||tool==='Measure'}
      <div class="config">
        <label>Feet per square <input type="number" min="0.1" step="any" value={scene.feet} onchange={e=>{
          if(+e.currentTarget.value>=.1){scene.feet=+e.currentTarget.value;save()}
          else e.currentTarget.value=String(scene.feet)
        }}/></label>
        <label>Diagonal
          <select class="input" value={scene.diagonal} onchange={e=>{
            scene.diagonal=e.currentTarget.value==='alternating'?'alternating':'single';save();
          }}>
            <option value="single">1 square</option>
            <option value="alternating">1 then 2 squares</option>
          </select>
        </label>
        {#if gridOpen}
        <label>Squares to trace <input type="number" min="1" max="200" bind:value={span}/></label>
        <button class="btn small" class:primary={aligning} disabled={!Number.isInteger(span)||span<1||span>200} onclick={()=>aligning=!aligning}>{aligning?'Cancel':'Align grid'}</button>
        {/if}
      </div>
    {:else if tool==='Reveal'||tool==='Hide'}
      <div class="config"><label>Brush radius <input type="range" min=".2" max="5" step=".1" bind:value={brushSize}/> {+(brushSize*scene.feet).toFixed(2)} ft</label><label><input type="checkbox" bind:checked={boxing}/> Drag a box</label></div>
    {:else if tool==='Wall'||tool==='Door'}
      <div class="config"><span>{tool==='Door'?'Draw a door along a wall. In Move, click it to open or close it.':'Drag along each wall.'} Right-click one to remove it.</span></div>
    {:else if tool==='Party'}
      <div class="config">
        <span>{scene.party?'Drag the marker or use the arrow keys. Click elsewhere to place it there.':'Click where the party stands. The map is covered except for what they see.'}</span>
        <label>Sees <input type="number" min="0" step="5" value={scene.sight} onchange={e=>{scene.sight=Math.max(0,+e.currentTarget.value||0);look();save()}}/> ft (0 = no limit)</label>
        {#if scene.party}<button class="btn small" onclick={()=>{scene.party=undefined;save()}}>Remove marker</button>{/if}
      </div>
    {/if}
    {#if map?.image}
      <img hidden alt="" src={app.asset(map.image)} onerror={()=>unreadable=true} onload={e=>{unreadable=false;ready=true;height=1200*(e.currentTarget as HTMLImageElement).naturalHeight/(e.currentTarget as HTMLImageElement).naturalWidth;fit()}}/>
    {/if}
    {#if unreadable}<span>Map image unavailable. Replace the image in battlemap settings.</span>{/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <svg class="mat" class:aim={tool!=='Move'||aligning} bind:this={board} viewBox={[pan.x,pan.y,1200/zoom,height/zoom].join(' ')}
      onpointerleave={()=>hover=undefined} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={cancel} onlostpointercapture={e=>{if(drag?.pointer===e.pointerId)cancel()}}
      oncontextmenu={eraseWall} ondragover={e=>e.preventDefault()} ondrop={drop}
      onwheel={e=>{e.preventDefault();if(!drag)scale(Math.exp(-e.deltaY*.0015),point(e))}}>
      <defs>
        <pattern id="squares" patternUnits="userSpaceOnUse" width={size} height={size} x={scene.dx*size/100} y={scene.dy*size/100}>
          <path d={'M0 '+size+' V0 H'+size} fill="none" stroke={map?.image?'var(--on-art)':'var(--ink)'} stroke-width={size*.046} opacity={scene.opacity/100}/>
        </pattern>
        <Mist id="mist" {scene} {height} live={brush}/>
      </defs>
      <rect width="1200" {height} fill="var(--bg-note)"/>
      {#if map?.image}<image href={app.asset(map.image)} width="1200" {height}/>{/if}
      {#if scene.show&&!aligning}<rect width="1200" {height} fill="url(#squares)"/>{/if}
      {#each scene.walls as wall,i}
        <g stroke-linecap="square" data-wall={i} data-door={wall.door?i:undefined} class:door={wall.door&&tool==='Move'}>
          <line x1={wall.a.x} y1={wall.a.y} x2={wall.b.x} y2={wall.b.y} stroke="transparent" stroke-width={size*.45} pointer-events={wall.door||tool==='Wall'||tool==='Door'?'stroke':'none'}/>
          {#if wall.door}
            <title>{wall.open?'Open door':'Closed door'}</title>
            <line x1={wall.a.x} y1={wall.a.y} x2={wall.b.x} y2={wall.b.y} stroke="var(--ink)" stroke-width={size*.25} opacity={wall.open?.35:1}/>
            <line x1={wall.a.x} y1={wall.a.y} x2={wall.b.x} y2={wall.b.y} stroke="var(--brass)" stroke-width={size*.13} stroke-linecap="butt" stroke-dasharray={wall.open?size*.14+' '+size*.2:undefined}/>
          {:else}
          <line x1={wall.a.x} y1={wall.a.y} x2={wall.b.x} y2={wall.b.y} stroke="var(--ink)" stroke-width={size*.21}/>
          <line x1={wall.a.x} y1={wall.a.y} x2={wall.b.x} y2={wall.b.y} stroke="var(--bg-note)" stroke-width={size*.09} stroke-dasharray={size*.3+' '+size*.05}/>
          {/if}
        </g>
      {/each}
      <rect width="1200" {height} mask="url(#mist)" pointer-events="none" fill="var(--mat-dark)" opacity=".84"/>
      {#if box}<rect x={Math.min(box.a.x,box.b.x)} y={Math.min(box.a.y,box.b.y)} width={Math.abs(box.a.x-box.b.x)} height={Math.abs(box.a.y-box.b.y)} fill="var(--brass)" fill-opacity=".25" stroke="var(--brass)" stroke-width={3/zoom}/>{/if}
      {#if hover&&!boxing&&(tool==='Reveal'||tool==='Hide')}
        <circle cx={hover.x} cy={hover.y} r={size*brushSize} fill="none" stroke="var(--mat-dark)" stroke-width={4/zoom}/>
        <circle cx={hover.x} cy={hover.y} r={size*brushSize} fill="none" stroke="var(--on-art)" stroke-width={2/zoom}/>
      {/if}
      {#if tool==='Measure'&&line}
        <g class="measured" pointer-events="none" stroke="var(--accent)" stroke-width={size*.04}>
          <circle cx={line.a.x} cy={line.a.y} r={size*.13} fill="var(--bg-note)"/>
          {#each pathCells(line.a,line.b,scene) as p}
            <rect x={p.x-size/2} y={p.y-size/2} width={size} height={size} fill="var(--brass)" fill-opacity=".5"/>
          {/each}
        </g>
      {/if}
      {#each scene.tokens as t (t.id)}
        {@const c=t.combat?initiative.combat.list.find(v=>v.id===t.combat):undefined}
        {@const active=!!c && c.id===initiative.current?.id}
        {@const portrait=t.page?app.pageById.get(t.page)?.banner:undefined}
        {@const d=size*(t.cells??1)}
        <g transform={'translate('+t.x+','+t.y+')'} data-token={t.id}>
          <title>{t.name}{c?' · HP '+c.hp+' · AC '+c.ac+' '+c.conditions.join(', '):''}</title>
          {#if active||current===t.id}<circle r={d*.51} fill="none" stroke={active?'var(--brass)':'var(--accent)'} stroke-width={size*.07}/>{/if}
          <circle r={d*.46} fill="var(--mat-dark)" stroke="var(--on-art)" stroke-width={size*.02}/>
          <circle r={d*.4} fill={t.foe?'var(--foe)':'var(--ally)'} stroke="var(--brass)" stroke-width={size*.04}/>
          <text text-anchor="middle" y={d*.13} font-size={d*.39} font-weight="600" fill="var(--on-art)">{t.name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()}</text>
          {#if portrait}
            <clipPath id={'portrait-'+t.id}><circle r={d*.34}/></clipPath>
            <image href={app.asset(portrait)} x={-d*.34} y={-d*.34} width={d*.68} height={d*.68} preserveAspectRatio="xMidYMid slice" clip-path={'url(#portrait-'+t.id+')'}/>
          {/if}
          {#if c&&c.max>0}
            <rect x={-d*.34} y={d*.32} width={d*.68} height={size*.09} fill="var(--mat-dark)"/>
            <rect x={-d*.34} y={d*.32} width={d*.68*Math.max(0,Math.min(1,c.hp/c.max))} height={size*.09} fill={c.hp*2<=c.max?'var(--foe)':'var(--brass)'}/>
          {/if}
          {#if c?.conditions.length}<circle cx={d*.33} cy={-d*.33} r={size*.105} fill="var(--brass)" stroke="var(--mat-dark)" stroke-width={size*.035}/>{/if}
          {#if scene.labels}
            <text pointer-events="none" text-anchor="middle" y={d*.49+size*.22} font-size={size*.26} font-weight="600" fill="var(--on-art)" stroke="var(--mat-dark)" paint-order="stroke" stroke-width={size*.08}>{t.name}</text>
          {/if}
        </g>
      {/each}
      {#if frame}
        <g data-frame class="grab">
          <title>What the TV shows. Drag the edge to move it.</title>
          <rect x={frame.x} y={frame.y} width={frame.width} height={frame.height} fill="none" stroke="var(--mat-dark)" stroke-width={7/zoom}/>
          <rect x={frame.x} y={frame.y} width={frame.width} height={frame.height} fill="none" stroke="var(--brass)" stroke-width={3.5/zoom} stroke-dasharray={14/zoom+' '+7/zoom}/>
          <rect x={frame.x} y={frame.y} width={frame.width} height={frame.height} fill="none" stroke="transparent" stroke-width={22/zoom} pointer-events="stroke"/>
        </g>
      {/if}
      {#if scene.party}
        <g data-party class="grab" transform={'translate('+scene.party.x+','+scene.party.y+')'}>
          <title>The party. Players don't see this marker.</title>
          <circle r={size*.44} fill="var(--accent)" stroke="var(--on-art)" stroke-width={size*.07}/>
          <g transform={`translate(${-size*.27} ${-size*.27}) scale(${size*.54/24})`} fill="none" stroke="var(--on-art)" stroke-width="2.4" stroke-linecap="round">
            <circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8M22 21v-2a4 4 0 0 0-3-3.9"/>
          </g>
        </g>
      {/if}
      {#if drag?.origin&&selected}
        <line x1={drag.origin.x} y1={drag.origin.y} x2={selected.x} y2={selected.y} stroke="var(--brass)" stroke-width={4/zoom}/>
      {/if}
      {#if line}
        {@const dist=Math.hypot(line.b.x-line.a.x,line.b.y-line.a.y)}
        {#if tool==='Cone'}
          {@const x=(line.b.y-line.a.y)/2}
          {@const y=(line.a.x-line.b.x)/2}
          <polygon points={[line.a.x,line.a.y,line.b.x+x,line.b.y+y,line.b.x-x,line.b.y-y].join(' ')} fill="var(--brass)" fill-opacity=".35" stroke="var(--brass)" stroke-width={3/zoom}/>
        {/if}
        {#if tool==='Radius'}<circle cx={line.a.x} cy={line.a.y} r={dist} fill="var(--brass)" fill-opacity=".28" stroke="var(--brass)" stroke-width={3/zoom}/>{/if}
        <line x1={line.a.x} x2={line.b.x} y1={line.a.y} y2={line.b.y} stroke="var(--accent)" stroke-width={5/zoom}/>
      {/if}
      {#if !aligning&&tool!=='Wall'&&tool!=='Door'&&(line||drag?.origin&&selected)}
        {@const a=line?.a??drag!.origin!}
        {@const b=line?.b??selected!}
        {@const label=readout(a,b)}
        {@const width=Math.max(148,13*label.length)}
        <g pointer-events="none" transform={'translate('+b.x+','+b.y+') scale('+1/zoom+')'}>
          <rect x={-width/2} y="-59" {width} height="35" rx="4" fill="var(--mat-dark)" stroke="var(--brass)" stroke-width="2"/>
          <text x="0" y="-34" text-anchor="middle" font-size="21" font-weight="600" fill="var(--on-art)">{label}</text>
        </g>
      {/if}
    </svg>
    <footer>
      <button title="Zoom out" onclick={()=>scale(.8)}>−</button>
      <button onclick={fit}>Fit</button>
      <button title="Zoom in" onclick={()=>scale(1.25)}>+</button>
      {#if aligning}<b>Drag from a grid corner across {span} squares in one row or column.</b>
      {:else if drag?.origin&&selected}<b>{readout(drag.origin,selected)} moved</b>
      {:else if line&&tool!=='Wall'&&tool!=='Door'}<b>{readout(line.a,line.b)} {tool==='Radius'?'radius':tool==='Cone'?'cone':''}</b>
      {:else}<span>{scene.feet} ft per square · {tool==='Move'?(zoom>1?'Drag to pan':'Scroll to zoom'):'Drag on the map · Esc to move'}</span>{/if}
      {#if failed}<button onclick={persist}>Save failed · Retry</button>{/if}
    </footer>
  </div>
  <aside bind:this={panel}>
    {#if initiative.combat.list.length}
      <section>
        <h3><Icon name="swords" size={15}/> {initiative.current?'Round '+initiative.combat.round:'Initiative'}</h3>
        {#if initiative.current}
          {@const active=scene.tokens.find(t=>t.combat===initiative.current?.id)}
          {#if active}<button class="entry chosen" title="Find active token" onclick={()=>focusToken(active)}><Icon name="compass" size={16}/>{initiative.current.name}</button>
          {:else}<strong>{initiative.current.name}</strong>{/if}
        {/if}
        <button class="btn primary" onclick={()=>initiative.next()}>{initiative.combat.paused?'Resume combat':initiative.current?'Next turn':'Start combat'}</button>
      </section>
    {/if}
    {#if selected}
      {@const token=selected}
      <section>
        <h3>{token.name}</h3>
        <div class="actions">
          <select class="input" aria-label="Token size" value={token.cells??1} onchange={e=>resize(token,+e.currentTarget.value)}>
            {#each [1,2,3,4] as n}<option value={n}>{n} × {n}</option>{/each}
          </select>
          <button class="btn small" onclick={()=>duplicate(token)}><Icon name="copy" size={14}/>Duplicate</button>
        </div>
        {#if combat}
          {@const c=combat}
          <div class="stats">
            <label>HP<input type="number" min="0" aria-label="Current HP" value={c.hp} onchange={e=>initiative.update(c.id,{hp:Math.max(0,+e.currentTarget.value)})}/></label>
            <label>Max<input type="number" min="0" aria-label="Maximum HP" value={c.max} onchange={e=>initiative.update(c.id,{max:Math.max(0,+e.currentTarget.value)})}/></label>
            <label>AC<input type="number" min="0" aria-label="Armor class" value={c.ac} onchange={e=>initiative.update(c.id,{ac:Math.max(0,+e.currentTarget.value)})}/></label>
          </div>
          {#if c.temp}<span>{c.temp} temp HP</span>{/if}
          <select class="input" aria-label="Toggle condition" onchange={e=>{initiative.toggleCondition(c.id,e.currentTarget.value);e.currentTarget.value=''}}>
            <option value="" disabled selected>Conditions</option>
            {#each CONDITIONS as cond}<option value={cond}>{c.conditions.includes(cond)?'Remove ':'Add '}{cond}</option>{/each}
          </select>
          {#if c.conditions.length}<span>{c.conditions.join(', ')}</span>{/if}
          <div class="actions">
            <button class="btn small" disabled={!amount||amount<1} onclick={()=>initiative.hurt(c.id,amount)}>−{amount} HP</button>
            <input type="number" aria-label="Damage or healing" min="1" bind:value={amount}/>
            <button class="btn small" disabled={!amount||amount<1} onclick={()=>initiative.hurt(c.id,-amount)}>+{amount} HP</button>
          </div>
        {:else}
          <label><input type="checkbox" bind:checked={token.foe} onchange={save}/> Hostile token</label>
          <button class="btn" onclick={()=>link(token)}>Add to initiative</button>
        {/if}
        {#if token.page&&app.pages.some(p=>p.id===token.page)}<button class="entry" onclick={()=>app.go({name:'page',id:token.page!})}>Open notes</button>{/if}
        <button class="entry" onclick={()=>remove(token)}>Remove from map</button>
      </section>
    {/if}
    <section>
      <h3><Icon name="eye-closed" size={16}/> Fog of war</h3>
      <div><button class="btn" onclick={()=>fog(true)}>Cover</button> <button class="btn" onclick={()=>fog(false)}>Clear</button></div>
      <button class="entry" disabled={!scene.strokes.length} onclick={()=>{scene.strokes.pop();save()}}>Undo last stroke</button>
    </section>
    <details bind:open={tokensOpen}>
      <summary>Creature tokens{scene.tokens.length?' · '+scene.tokens.length:''}</summary>
      <section>
      <span>Only you see these. The TV never shows them.</span>
      <div class="reserves">
        {#each initiative.combat.list as c}
          {#if !scene.tokens.some(t=>t.combat===c.id)}<button class="entry" onclick={()=>add(c.name,c.side==='foe',c.page,c)}>+ {c.name}</button>{/if}
        {/each}
      </div>
      <label><input type="checkbox" bind:checked={scene.labels} onchange={save}/> Show names on map</label>
      {#each scene.tokens as t}
        <button class="entry" class:chosen={current===t.id} onclick={()=>focusToken(t)}>
          <i style:background={t.foe?'var(--foe)':'var(--ally)'}></i>{t.name}
        </button>
      {/each}
      <form onsubmit={e=>{e.preventDefault();add(name,foe)}}>
        <input class="input" required placeholder="Token name" bind:value={name}/>
        <label><input type="checkbox" bind:checked={foe}/> Hostile</label>
        <button class="btn primary" disabled={!name.trim()}>Place</button>
      </form>
      <input class="input" placeholder="Find character or creature" title="Or drag a note from the sidebar onto the map" bind:value={query}/>
      {#if query.trim()}
        {#each roster as p}<button class="entry" onclick={()=>{add(p.title,p.type_id==='creature',p.id);query=''}}>+ {p.title}</button>
        {:else}<span>No matching pages</span>{/each}
      {/if}
      </section>
    </details>
  </aside>
</div>
<style>
.field{--foe:#892e24;--ally:#264866;--mat-dark:#211912;min-height:0;flex:1;display:grid;grid-template-columns:minmax(0,1fr) clamp(218px,23%,292px)}
.surface{min-height:0;display:flex;flex-direction:column;background:var(--bg-app)}
.mat{flex:1;width:100%;min-height:0;touch-action:none;cursor:grab;user-select:none;border:1px solid var(--line-strong);background:color-mix(in srgb,var(--mat-dark) 91%,var(--brass))}
.mat.aim{cursor:crosshair}
nav,footer,.config{display:flex;align-items:center;gap:4px;flex-wrap:wrap;padding:7px 10px;background:var(--bg-raised)}
button{font:inherit;color:inherit}
nav button,footer button,.entry{padding:6px 8px;border-radius:var(--radius-sm)}
nav button:hover,footer button:hover,.entry:hover,.chosen{background:color-mix(in srgb,var(--accent) 12%,transparent);color:var(--accent)}
nav{container-type:inline-size}
nav button{display:inline-flex;gap:5px;align-items:center}
nav button :global(svg){color:var(--accent)}
@container (max-width:695px){nav button[aria-pressed] :global(svg),nav button[aria-expanded] :global(svg){display:none}}
@container (max-width:530px){nav button{padding-inline:4px}}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.stats label{min-width:0;align-items:start;flex-direction:column}
.stats input[type=number]{width:100%}
.reserves{max-height:110px;overflow:auto}
.reserves:empty{display:none}
nav .undo{margin-left:auto}
.actions{display:flex;align-items:center;gap:5px}
.actions input,.actions select{flex:1;min-width:0}
.actions button{white-space:nowrap}
.config{gap:10px;font-size:12px;border-top:1px solid var(--line)}
.config select.input{width:auto;font-size:12px;padding:4px}
.config input[type=number]{width:55px}
.grab{cursor:grab}
.door{cursor:pointer}
details{border-bottom:1px solid var(--line-strong)}
details section{border:0;padding-top:0}
summary{padding:13px 15px;cursor:pointer;color:var(--ink-2)}
nav .chosen {box-shadow:inset 0 -2px var(--accent)}
footer span,footer b{margin-left:auto}
aside{padding-bottom:var(--pet-clearance,0px);overflow:auto;border-left:1px solid var(--line-strong);background:var(--bg-note)}
section{display:grid;gap:8px;padding:15px;border-bottom:1px solid var(--line-strong);grid-template-columns:minmax(0,1fr);overflow-wrap:anywhere}
h3{display:flex;gap:8px;align-items:center;font:600 20px var(--font-display);margin:0 0 5px;color:var(--accent)}
.field{font:13px var(--font-ui);color:var(--ink)}
.entry{text-align:left;display:flex;align-items:center;gap:9px}
i{height:10px;width:10px;border-radius:50%;flex:none}
form{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between}
input{accent-color:var(--accent);min-width:0}
input.input{width:100%;font-size:13px}
input[type=number]{width:70px;background:var(--bg-input);color:inherit;border:1px solid var(--line);padding:4px}
input[type=range]{width:72px}
label{display:flex;align-items:center;gap:5px}
button:disabled{opacity:.5}
</style>
