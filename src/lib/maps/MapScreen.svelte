<script lang="ts">
  // One map: pan and zoom the image, drop pins, link them to pages or to other maps.
  import './mapMarks.css';
  import MapAppearance from './MapAppearance.svelte';
  import Rose from './Rose.svelte';
  import PaneButton from '../components/PaneButton.svelte';
  import {detached} from '../panes.svelte';
  import MapBackdrop from './MapBackdrop.svelte';
  import SceneryBackdrop from '../../modules/vtt/SceneryBackdrop.svelte';
  import {sceneryPicture} from '../../modules/vtt/scenery';
  import {onPixel} from '../screenFit';
  import MapContents from './MapContents.svelte';
  import MapGridOptions from './MapGridOptions.svelte';
  import MapGrid from './MapGrid.svelte';
  import {forPlayers,playerMap} from './playerMap';
  import {readTable} from '../../modules/vtt/tablePrefs';
  import {tv} from '../../modules/vtt/tv.svelte';
  import {categories,chosen,finishes,mapLook,labelBox,labelLayout,distanceBar,gather,pinScale,inkOn,inRange,ranges,textEdge,textInk,textPale,textSizes,zoomLevel,type MapText,type Range,type Side,type TextSize} from './cartography';
  import {cardTypeIds} from '../seed';
  import PlaceLinks from './PlaceLinks.svelte';
  import {ancestors,blockedMaps,fitCamera,restoreCamera,validBorder,nameSpot,landmark,inks,type MapIndex,type Territory} from './atlas';
  import {journey,walking,validPace,type Pace} from './routes';
  import { onMount,untrack } from 'svelte';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { MapPin, MapSummary, WorldMap } from '../types';
  import Icon from '../components/Icon.svelte';
  import Switch from '../settings/Switch.svelte';
  import {zoomFactor} from '../wheel';
  import MapMist from './MapMist.svelte';
  import MapJourney from './MapJourney.svelte';
  import {eat,findWay,larder,outfit,watch,type Outfit} from './survival';
  import {dangers,dayOn,effort,landAt,roughAt,seasonOf,setOut,spotOn,walked,type Check,type Speed} from './journey';
  import {climates,encounterChoices,rollEncounter,rollFind,rollWeather} from './encounters';
  import {dab,toneOf} from './mist';
  import {catalogFor,tableKey,type Edits} from '../tools/tableLibrary';
  import {read} from '../tools/readTable';
  import {d,roll} from '../tools/dice';
  import {addDays,fmtIso,parseDate,sameDay} from '../calendar';
  import MapPreview from './MapPreview.svelte';
  import PartyPin from './PartyPin.svelte';
  import {overlays,territoryOverlays,showsRoute,showsTerritory,type Overlay} from './overlays';
  import PinPreview from './PinPreview.svelte';
  import PlaceHead from './PlaceHead.svelte';
  import {homePin,liveSpot,moveTo,nearest,snapPlace,partyOn,type Stop} from './whereabouts';
  import MapControls from './MapControls.svelte';
  import WorldMapLibrary from './WorldMapLibrary.svelte';
  import {createMap} from './createMap';
  import ToolBar from '../../modules/vtt/ToolBar.svelte';
  import ToolRail,{toolActions,type RailGroup} from '../../modules/vtt/ToolRail.svelte';
  import {showMenu,showMenuAt,type MenuItem} from '../contextmenu.svelte';
  import PinLink from './PinLink.svelte';
  import {allFields,hasValue,saysNothing} from '../props/fields';
  import {referenceRows} from '../props/reference';
  import type {PageSummary} from '../types';
  import {isPartyMember} from '../noteFolders';
  import {emptyParty,type Entry,type PartyDesk} from '../party';
  import { linkTitle, relinkPins } from '../links';
  import { beforeClosing } from '../unsaved';
  import {describe,scaleFor,lengthOf,linkStops,followPins,allRough,curve,trace,nameStretch,byRoad,smooth,step as stepOn,camps,dayReach,type Waypoint,type MapScale,type MapRoute} from './routes';
  import { mapStill,pickMap,pickMapFiles,readMap } from '../mapFile';
  import { askName } from '../naming.svelte';
  import { canBeMap,isMoving } from '../moving';
  import MovingMap from '../components/MovingMap.svelte';

  let { id,focus,place,via }: { id: string;via?:string[];focus?:string;place?:string } = $props();

  const placing=$derived(place?app.pageById.get(place):undefined);
  let map = $state<WorldMap | null>(null);
  let linking=$state(false),noteQuery=$state('');
  const linkedNote=$derived(app.pageById.get(map?.data.noteId??''));
  const noteResults=$derived.by(()=>{
    const q=noteQuery.trim().toLowerCase();
    return app.pages.filter(p=>p.title.toLowerCase().includes(q)).sort((a,b)=>
      Number(b.title===map?.name)-Number(a.title===map?.name)||Number(b.type_id==='location')-Number(a.type_id==='location')||a.title.localeCompare(b.title)).slice(0,32);
  });
  function linkNote(id?:string){
    if(!map)return;
    map.data.noteId=id;linking=false;noteQuery='';touch();
  }
  let all = $state<MapSummary[]>([]);
  let index=$state.raw<MapIndex>([]);
  const parents=$derived(ancestors(id,index,via).flatMap(key=>all.find(m=>m.id===key)??[]));
  const blocked=$derived(blockedMaps(id,index));
  const path=$derived(parents.map(m=>m.id));
  let creating=$state(false);
  const child=$derived(all.find(m=>m.id===selected?.map));
  const placed=$derived(new Map((map?.data.pins??[]).flatMap(pin=>{
    const page=pageOf(pin);
    return page?[[page.id,pin] as const]:[];
  })));
  // The next map opens at once and settles as it does.
  async function travel(target:string,via:string[],pin?:string){
    try{
      await save();
      if(app.cartography?.name==='map'&&app.cartography.id===id)app.go({name:'map',id:target,via,pin});
    }catch{app.notify('Save this map before travelling.','error')}
  }
  async function createInside(pin:MapPin,file?:File){
    if(creating||!map)return;
    const world=app.worldPath;
    creating=true;
    try{
      const picked=file??(await pickMapFiles(false))[0];
      // Named before it is read, since reading copies a moving map into the campaign.
      const name=picked&&(nameOf(pin)||await askName({kind:'Map',icon:'map'}));
      if(!name||world!==app.worldPath)return;
      const image=(await readMap(picked))?.url;
      if(!image||world!==app.worldPath||app.cartography?.name!=='map'||app.cartography.id!==id)return;
      const next=await api.saveMap({name,image});
      if(world!==app.worldPath||app.cartography?.name!=='map'||app.cartography.id!==id)return;
      all=[...all,{...next,pins:0}];
      pin.map=next.id;
      touch();
      if(file)app.notify(name+' has its own map now.');
      else await travel(next.id,[...path,id]);
    }catch{app.notify('Could not create the nested map. Check the campaign folder.','error')}
    finally{creating=false}
  }
  function beside(noteId:string){
    sel=null;editing=false;
    app.openSplit(noteId);
  }

  let compact=$state(false);
  /** The one panel that can be open: everything on the map, or how it looks. */
  let panel=$state<''|'contents'|'style'|'journey'>('');
  let adding=$state(false),unlocked=$state(false);
  function show(name:typeof panel){
    ready();
    panel=panel===name?'':name;
  }
  let territory=$state<Territory>();
  // Everything rolled on a map comes from the campaign's own tables, which the DM can edit.
  const catalog=$derived(catalogFor(app.pages,app.settings[tableKey] as Edits));
  const tables=$derived(encounterChoices(catalog));
  const factionId=$derived(cardTypeIds(app.types).get('faction')??'faction');
  const factions=$derived(app.pages.filter(p=>p.type_id===factionId));
  const overlay=$derived(overlays.find(o=>o.id===map?.data.overlay)??overlays[0]);
  function chooseOverlay(view:Overlay){
    if(!map||overlay.id===view)return;
    map.data.overlay=view==='standard'?undefined:view;
    touch();
  }
  function overlayMenu(e:MouseEvent){
    if(!map)return;
    const data=map.data;
    const items:MenuItem[]=overlays.map(({id,name,icon})=>{
      const places=data.hideBorders?0:data.territories?.filter(t=>!t.hidden&&showsTerritory(t,id)).length??0;
      const roads=data.routes?.filter(r=>!r.hidden&&showsRoute(r,id)).length??0;
      return {label:name,icon,on:overlay.id===id,hint:id==='standard'?'':String(places+roads),run:()=>chooseOverlay(id)};
    });
    const trade=overlay.id==='trade';
    showMenu(e,[{head:'Map overlays',icon:'layers'},...items,{sep:true},
      ...(overlay.id==='standard'?[]:[{label:trade?'New trade route':'New territory',icon:'plus',run:()=>{moveMode();if(trade)plan();else outline()}}]),
      {label:'Manage routes and territories',icon:'list',run:()=>{panel='';show('contents')}}]);
  }
  const regions=$derived((map?.data.territories??[]).filter(t=>!map?.data.hideBorders&&!t.hidden&&showsTerritory(t,overlay.id)&&t.id!==territory?.id&&near(t)));
  let pace=$state<Pace>(walking());
  function outline(t?:Territory){
    if(!map)return;
    ready();
    drawing='territory';
    territory=t?{...t}:{overlay:overlay.id==='standard'||overlay.id==='trade'?undefined:overlay.id,id:crypto.randomUUID(),name:'',color:inks[(map.data.territories?.length??0)%inks.length][1],points:[]};
    draft=t?t.points.map(p=>({...p})):[];
  }
  function saveBorder(){
    if(!map||!territory||!valid)return;
    const list=map.data.territories??[];
    const next={...territory,points:draft,hidden:false,
      name:territory.name.trim()||app.pageById.get(territory.owner??'')?.title||'Territory '+(list.length+1)};
    map.data.territories=list.some(t=>t.id===next.id)?list.map(t=>t.id===next.id?next:t):[...list,next];
    map.data.hideBorders=false;
    if(!showsTerritory(next,overlay.id))map.data.overlay=next.overlay;
    begin();touch();
  }

  // Things can wait until you are close enough, or give way once you are.
  const near=(item:{range?:Range})=>unlocked||!!drawing||inRange(item.range,level);
  let nat = $state({ w: 0, h: 0 }),picture=$state.raw<HTMLImageElement>();
  let size = $state({ w: 0, h: 0 });
  let view = $state({ x: 0, y: 0, k: 1 });
  /** Read this and not view.k in anything worked out from the zoom, or moving the map works it all out again. */
  const zoom=$derived(view.k);
  let drawing=$state<'route'|'scale'|'measure'|'territory'>();
  const measuring=$derived(drawing==='measure');
  const ruler=$derived(measuring||drawing==='scale');
  let adjusting=$state(false);

  /** Put everything else down before drawing. */
  function ready(){shelf='';unlocked=false;ghost=undefined;if(wordId)closeWord();begin();sel=null;editing=false;adding=false;posting=arriving=false;asking=undefined;brush='';found=undefined;writing=false}
  function toggleMeasure(){
    const active=measuring;
    ready();
    if(!active)drawing='measure';
  }
  function plan(route?:MapRoute,from?:Waypoint){
    ready();begin('route',route);
    if(from)plot(from,'id' in from?from.id as string:undefined);
  }
  function adjust(){
    adjusting=true;drawing='scale';
    unit=map?.data.scale?.unit??'mi';
    known=map?.data.scale&&draft.length===2?+(lengthOf(draft,aspect)*map.data.scale.perWidth).toPrecision(8):1;
  }
  function finishScale(){
    adjusting=false;drawing='measure';
  }
  let draft=$state<Waypoint[]>([]);
  const valid=$derived(drawing==='territory'&&validBorder(draft));
  let tradeRoute=$state(false);
  let routeName=$state(''), routeId=$state(''),routeRange=$state<Range>();
  let known=$state(1),unit=$state<MapScale['unit']>('mi');
  const aspect=$derived(nat.w?nat.h/nat.w:1);
  const measured=$derived(draft.length===2?describe(draft,aspect,map?.data.scale,nat.w):'');
  const calibration=$derived(scaleFor(draft,aspect,known,unit));
  const visible=$derived((map?.data.routes??[]).filter(r=>!r.hidden&&r.id!==routeId));
  const drawn=$derived(visible.filter(r=>near(r)&&showsRoute(r,overlay.id)));
  // Undo covers everything saved with the map except where you were looking.
  let past=$state.raw<string[]>([]),future=$state.raw<string[]>([]),settled='';
  // The party's own doings aren't edits to the map, so they have their own way back.
  const contents=()=>JSON.stringify({...$state.snapshot(map!.data),view:undefined,overlay:undefined,journey:undefined,trail:undefined});
  function record(){
    const now=contents();
    if(now===settled)return;
    past=[...past.slice(-39),settled];future=[];settled=now;
  }
  function restore(redo=false){
    if(!map||drag)return;
    record();
    const next=(redo?future:past).at(-1);
    if(next===undefined)return;
    if(redo){future=future.slice(0,-1);past=[...past,settled]}
    else{past=past.slice(0,-1);future=[...future,settled]}
    settled=next;
    map.data={...JSON.parse(next),overlay:map.data.overlay,view:map.data.view,journey:map.data.journey,trail:map.data.trail};
    if(!map.data.pins.some(p=>p.id===sel))sel=null;
    touch();
  }
  function begin(kind?:'route'|'scale',route?:MapRoute){
    compact=false;territory=undefined;pace=route?.pace?{...route.pace}:walking(map?.data.scale);
    adjusting=false;drawing=kind;draft=route?structuredClone($state.snapshot(route.points)):[];
    // Older routes kept one terrain setting for the whole journey.
    if(pace.rough){for(const p of draft.slice(1))p.rough=true;pace.rough=false}
    tradeRoute=route?!!route.trade:kind==='route'&&overlay.id==='trade';
    routeName=route?.name??'';routeId=route?.id??'';routeRange=route?.range;
    if(kind==='scale')unit=map?.data.scale?.unit??'mi';
  }
  function plot({x,y}:Waypoint,pin?:string){
    if(x<0||x>1||y<0||y>1||!drawing)return;
    if(ruler&&draft.length===2)draft=[];
    const last=draft.at(-1);
    if(!last||x!==last.x||y!==last.y)draft.push(drawing==='route'?{x,y,...(pin&&{pin}),...(allRough(draft)&&{rough:true})}:{x,y});
  }
  function commit(){
    if(!map||draft.length<2||measuring)return;
    if(drawing==='territory')return saveBorder();
    if(drawing==='scale'){
      if(!calibration)return;
      map.data.scale=calibration;
      if(adjusting){finishScale();touch();return}
    }else{
      if(!validPace(pace))return;
      const routes=map.data.routes??[];
      const old=routes.find(r=>r.id===routeId);
      const route={trade:tradeRoute||undefined,pace,range:routeRange,hidden:old?.hidden,secret:old?.secret,id:routeId||crypto.randomUUID(),name:routeName.trim()||'Route '+(routes.length+1),points:draft};
      if(!showsRoute(route,overlay.id))map.data.overlay=undefined;
      map.data.routes=routeId?routes.map(r=>r.id===routeId?route:r):[...routes,route];
    }
    begin();touch();
  }
  // A note becomes a place. A picture becomes the map inside the place it lands on, or a new place with a map.
  async function drop(e:DragEvent){
    e.preventDefault();
    if(drawing||placing||!nat.w||!map)return;
    const at=toMap(e);
    const file=[...e.dataTransfer?.files??[]].find(canBeMap);
    if(file){
      const under=(e.target as Element).closest<HTMLElement>('[data-pin]')?.dataset.pin;
      let pin=map.data.pins.find(p=>p.id===under);
      if(pin?.map&&all.some(m=>m.id===pin!.map)){app.notify('This place already has a map. Edit the place to change it.');return}
      if(!pin){
        if(!onMap(at))return;
        addPin(at);
        pin=map.data.pins.at(-1)!;
        pin.label=file.name.replace(/\.[^.]+$/,'').replace(/[-_]+/g,' ').trim();
      }
      await createInside(pin,file);
      return;
    }
    const page=app.pageByTitle.get((e.dataTransfer?.getData('text/lair-page')??'').toLowerCase());
    if(!page)return;
    addPin(at,page.title);editing=false;
  }
  const marks=['crown','store','mountain','trees','signpost','house','beer','church','ship','map-pin','castle','shield','skull','swords','flag','leaf','sparkles','book-open','tent','flame-kindling','landmark','pyramid','ghost','gem','key-round','wand-sparkles','moon-star','snowflake','tree-palm','anvil','eye','bone'];
  function locate(pin:MapPin){
    view={...view,x:size.w*(panel?.3:.4)-pin.x*nat.w*view.k,y:size.h*.45-pin.y*nat.h*view.k};
    sel=pin.id;
    editing=false;
    touch();
  }
  let editing = $state(false);
  let labels = $state(true);
  let viewport:{w:number;h:number}|undefined;
  $effect(()=>{
    const {w,h}=size;
    if(!nat.w||!w||!h)return;
    if(viewport&&(w!==viewport.w||h!==viewport.h)){
      view=untrack(()=>restoreCamera({...view,...viewport},w,h,nat));
    }
    viewport={w,h};
  });
  let sel = $state<string | null>(null);
  let el = $state<HTMLDivElement>();
  // Resize observers belong to a window. Rebind when the live map moves between screens.
  $effect(()=>{
    void detached.cartography;
    const stage=el,win=stage?.ownerDocument.defaultView;
    if(!stage||!win)return;
    function measure(){
      const w=stage!.clientWidth,h=stage!.clientHeight;
      if(w&&h){size.w=w;size.h=h}
    }
    const observer=new (win as typeof globalThis).ResizeObserver(measure);
    observer.observe(stage);
    measure();
    return ()=>{observer.disconnect();cancelPan?.()};
  });

  async function load(mid: string) {
    cancelPan?.();
    linking=false;noteQuery='';posting=arriving=false;asking=ghost=undefined;drag=undefined;begin();panel='';editing=false;index=[];failed=false;
    map = null;
    sel = null;
    nat = { w: 0, h: 0 };
    const m = await api.getMap(mid);
    if(mid!==id)return;
    if (!m) {
      if(app.cartography?.name==='map'&&app.cartography.id===mid)app.replaceMap({name:'maps',list:true});
      return;
    }
    m.data = { ...(m.data ?? {}), pins: m.data?.pins ?? [] };
    m.data.words=m.data.words?.filter(t=>t.text.trim());
    linkStops(m.data.routes??[],m.data.pins);
    followPins(m.data.routes??[],m.data.pins);
    labels=!m.data.hideNames;
    map = m;pictured=m.image;
    past=[];future=[];settled=contents();ended=undefined;
    const list=await api.listMaps();
    if(mid!==id)return;
    all=list;
    const directory=await api.mapPins();
    if(mid===id)index=directory;
  }
  onMount(() => {
    void load(id).catch(()=>app.notify('Could not load the map.','error'));
    return ()=>{void save().catch(()=>app.notify('Could not save the map.','error'))};
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(()=>beforeClosing(save));
  let failed=$state(false);
  let pending:Promise<void>|undefined;
  function touch() {
    clearTimeout(timer);
    timer=setTimeout(()=>{void save().catch(()=>app.notify('Could not save the map.','error'))},400);
  }
  /** The picture that is already saved. It can be several megabytes, so it is only saved again when it changes. */
  let pictured:string|undefined;
  async function store(m:WorldMap){
    if(m.image===pictured)return api.saveMapData(m);
    await api.saveMap(m);
    if(m.id===id)pictured=m.image;
  }
  async function save(){
    if(!map||(!timer&&!failed))return pending;
    clearTimeout(timer);
    timer=undefined;
    record();
    const snapshot=$state.snapshot(map);
    if(nat.w&&size.w&&size.h)snapshot.data.view={...view,w:size.w,h:size.h};
    snapshot.data.hideNames=!labels;
    for(const pin of snapshot.data.pins){
      const p=pageOf(pin);
      if(p){pin.pageId=p.id;pin.title=p.title}
    }
    const job=(pending?pending.catch(()=>{}).then(()=>store(snapshot)):store(snapshot)).then(()=>{if(pending===job)failed=false})
      .catch(error=>{if(pending===job)failed=true;throw error})
      .finally(()=>{if(pending===job)pending=undefined});
    pending=job;
    return job;
  }

  function fit() {
    if (!nat.w || !size.w || !size.h) return;
    view = fitCamera(nat,size);
  }
  function onImg(e: Event) {
    const img = e.currentTarget as HTMLImageElement;
    viewport=undefined;picture=img;tone=toneOf(img);
    nat = { w: img.naturalWidth, h: img.naturalHeight };
    const v = map?.data.view&&restoreCamera(map.data.view,size.w,size.h,nat);
    if (v && v.k && v.x<size.w && v.y<size.h && v.x+nat.w*v.k>0 && v.y+nat.h*v.k>0) view = { ...v };
    else fit();
    focusOnMap();
  }
  function focusOnMap(){
    const target=map?.data.pins.find(p=>p.id===focus);
    if(target)locate(target);
    else if(focus==='party')findParty();
    else if(focus==='place-party')posting=arriving=true;
  }

  // A note in the main window can target another pin on the already open map.
  $effect(()=>{
    const current=app.cartography;
    if(current?.name==='map'&&current.id===id&&current.pin){
      untrack(()=>{if(nat.w)focusOnMap()});
    }
  });

  function wheel(e: WheelEvent) {
    e.preventDefault();
    if(drag)return;
    const r = el!.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    zoomAt(zoomFactor(e,readTable(app.settings.vttV1).zoomSpeed/100),px,py);
  }
  function zoomAt(factor:number,px:number,py:number){
    const k=Math.min(Math.max(8,whole),Math.max(Math.min(.05,whole*.5),view.k*factor));
    view={k,x:px-(px-view.x)*k/view.k,y:py-(py-view.y)*k/view.k};
    touch();
  }
  function step(factor:number){zoomAt(factor,size.w/2,size.h/2)}
  function toMap(e: { clientX: number; clientY: number }) {
    const r = el!.getBoundingClientRect();
    return { x: (e.clientX - r.left - view.x) / view.k / nat.w, y: (e.clientY - r.top - view.y) / view.k / nat.h };
  }
  let drag:{origin?:Waypoint;previous?:Waypoint[];pointer:number;sx:number;sy:number;ox:number;oy:number;target?:Waypoint;moved:boolean}|undefined;
  let movedPin=false;
  function carryStops(){if(map)followPins(map.data.routes??[],map.data.pins)}
  function down(e:PointerEvent,target?:Waypoint){
    if(drag||painting||(e.button!==0&&!((ruler||brush)&&e.button===1)))return;
    if(brush&&e.button===0){
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      painting=true;paint(e);
      return;
    }
    if(target){
      e.stopPropagation();
      movedPin=false;
      if(!unlocked&&!drawing&&target!==word&&!(editing&&target===selected))return;
    }else if((e.target as Element).closest('button')&&!brush)return;
    const origin=!target&&ruler&&e.button===0?toMap(e):undefined;
    if(origin&&(origin.x<0||origin.x>1||origin.y<0||origin.y>1))return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    hoverId='';
    drag={origin,previous:origin?draft:undefined,pointer:e.pointerId,sx:e.clientX,sy:e.clientY,ox:target?.x??view.x,oy:target?.y??view.y,target,moved:false};
  }
  function move(e:PointerEvent){
    if(brush){brushAt=toMap(e);if(painting)paint(e)}
    if(posting&&nat.w){const p=toMap(e);ghost=onMap(p)?snap(p)??p:undefined}
    if(!drag||drag.pointer!==e.pointerId)return;
    const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
    if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<=3)return;
    drag.moved=true;
    if(drag.origin){
      const p=toMap(e);
      draft=[drag.origin,{x:Math.max(0,Math.min(1,p.x)),y:Math.max(0,Math.min(1,p.y))}];
    }else if(drag.target){
      drag.target.x=Math.min(1,Math.max(0,drag.ox+dx/view.k/nat.w));
      drag.target.y=Math.min(1,Math.max(0,drag.oy+dy/view.k/nat.h));
      if(!drawing)carryStops();
    }else view={...view,x:drag.ox+dx,y:drag.oy+dy};
  }
  function up(e:PointerEvent){
    if(painting){painting=false;last=undefined;touch();return}
    if(!drag||drag.pointer!==e.pointerId)return;
    if(drag.origin&&e.type==='pointerup')move(e);
    const {moved,target,origin,previous,ox:dragStartX,oy:dragStartY}=drag;
    drag=undefined;
    if(origin&&moved){
      if(e.type!=='pointerup')draft=previous??[];
      return;
    }
    if(moved){
      if(target && e.type!=='pointerup'){
        target.x=dragStartX;
        target.y=dragStartY;
        if(!drawing)carryStops();
        return;
      }
      // Dragging a stop by hand takes it off its pin.
      if(target&&drawing)delete target.pin;
      if(!target||!drawing)touch();
      movedPin=!!target;
    }else if(!target&&e.type==='pointerup'&&e.button===0){
      if(placing&&nat.w)addPin(toMap(e),placing.title);
      else if(drawing&&nat.w)plot(toMap(e));
      else if(posting&&nat.w){
        const at=toMap(e);
        if(onMap(at))bring(snap(at)??at)
      }
      else if(writing&&nat.w)write(toMap(e));
      else if(wordId)closeWord();
      else if(adding&&nat.w){addPin(toMap(e));if(!e.shiftKey)adding=false}
      else if(trek&&panel!=='journey'&&el!.ownerDocument.elementsFromPoint(e.clientX,e.clientY).some(n=>n.matches('.trek-hit')))show('journey');
      else{sel=null;editing=false}
    }
  }
  function dbl(e: MouseEvent) {
    if (!drawing && !placing && !posting && !adding && !brush && !writing && nat.w && !(e.target as HTMLElement).closest('button, .card')) {
      addPin(toMap(e));
    }
  }

  function quickPin(e:MouseEvent){
    if(!nat.w)return;
    e.preventDefault();e.stopPropagation();
    if(placing){const p=toMap(e);if(onMap(p))addPin(p,placing.title);return}
    openMapMenu(e);
  }
  const busyTool=$derived.by(()=>measuring||adding||writing||posting||!!brush);
  const paintMist=(how:'reveal'|'cover')=>{ready();panel='';brush=how};
  function openMapMenu(e?:MouseEvent){
    if(!el||!map||!nat.w||placing||drag||painting||carry||drafting)return;
    const r=el.getBoundingClientRect();
    const at=e??{clientX:r.left+r.width/2,clientY:r.top+r.height/2};
    const p=toMap(at),here=onMap(p);
    const under=e?el.ownerDocument.elementsFromPoint(at.clientX,at.clientY):[];
    const top=under.find(n=>n.closest('[data-pin],[data-word]'));
    const pinId=top?.closest('[data-pin]')?.getAttribute('data-pin');
    const pin=map.data.pins.find(item=>item.id===pinId);
    const text=top?.closest('[data-word]')?.getAttribute('data-word');
    hoverId='';
    if(e&&pin){pinMenu(e,pin);return}
    const items:MenuItem[]=[];
    if(text)items.push({label:'Remove this text',icon:'trash-2',danger:true,confirm:true,run:()=>{
      map!.data.words=map!.data.words?.filter(t=>t.id!==text);
      if(wordId===text)wordId='';
      touch();
    }},{sep:true});
    const onJourney=trek&&under.some(n=>n.matches('.trek-hit'));
    if(!text&&(onJourney||under.some(n=>n.matches('.trail-hit')))){
      items.push(...trailActions());
      if(onJourney)items.push({label:'Remove this journey',icon:'trash-2',danger:true,confirm:true,run:endJourney});
      items.push({sep:true});
    }
    if(here)items.push(
      {label:'Add place here',icon:'map-pin',run:()=>{moveMode();addPin(p)}},
      {label:standing?'Move party here':'Place party here',icon:'users',run:()=>{moveMode();bring(snap(p)??p)}});
    const rolls:MenuItem={label:'Roll here',icon:'dices',sub:[
      {label:'Encounter',icon:'swords',run:()=>rollAt('encounter',p)},
      {label:'Discovery',icon:'compass',run:()=>rollAt('find',p)}
    ]};
    const fit:MenuItem={label:'Fit map',icon:'scan',hint:'F',run:fitMap};
    // Keep the full tool list on Q. Right-click only needs the selected point.
    if(e){
      if(here){
        items.push(
          {label:'Start route here',icon:'route',run:()=>plan(undefined,p)},
          {label:'Add text here',icon:'pencil',run:()=>write(p)},
          rolls,{sep:true});
      }
      showMenuAt(el,at,[...items,fit]);
      return;
    }
    if(here)items.push({sep:true});
    for(const tool of toolActions(rail)){
      if(here&&tool.id==='place')continue;
      if(tool.id==='draw'){
        tool.sub=[
          {label:here?'Start route here':'Start route',icon:'route',run:()=>plan(undefined,here?p:undefined)},
          {label:'Outline territory',icon:'layers',run:()=>outline()},
          {label:here?'Add text here':'Add text',icon:'pencil',on:writing,run:()=>{if(here)write(p);else{moveMode();writing=true}}},
          {sep:true},
          {label:unlocked?'Lock places':'Move places',icon:unlocked?'lock':'lock-open',on:unlocked,run:()=>{const was=unlocked;moveMode();unlocked=!was}},
        ];
      }
      if(tool.id==='party'){
        tool.label='Party and travel';
        tool.sub=[
          {label:'Place party',icon:'users',hint:'P',on:posting,run:tool.run},
          ...(standing?[{label:'Find party',icon:'map-pin',run:findParty}]:[]),
          {sep:true},...trailChoices(),
          ...(trek?[{label:'View journey',icon:'route',on:panel==='journey',run:()=>{panel='';show('journey')}},
            {label:'Remove journey',icon:'trash-2',danger:true,confirm:true,run:endJourney}]:[]),
        ];
        tool.run=undefined;tool.hint=undefined;
      }
      if(tool.id==='contents'){
        if(here)items.push(rolls);
        items.push({sep:true});
      }
      items.push(tool);
    }
    items.push(fit,
      {label:'Map settings',icon:'settings',on:panel==='style',run:()=>show('style')});
    if(app.moduleOn('vtt'))items.push({label:onTv?'Hide from players':'Show on player screen',icon:'monitor',disabled:casting,run:()=>onTv?tv.blackout():void showPlayers()});
    showMenuAt(el,at,items,'Q');
  }
  function pinMenu(e:MouseEvent,pin:MapPin){
    if(drafting||placing)return;
    const page=pageOf(pin),inside=pin.map&&all.some(m=>m.id===pin.map);
    showMenu(e,[
      {head:nameOf(pin)||'Unnamed place',icon:'map-pin'},
      ...(page?[{label:'Open page',icon:'file-text',run:()=>leave(page.id)},{label:'Open beside map',icon:'columns-2',run:()=>beside(page.id)}]:[]),
      ...(inside?[{label:'Open its map',icon:'map',run:()=>travel(pin.map!,[...path,id])}]:[{label:'Add a map inside',icon:'image-plus',run:()=>createInside(pin)}]),
      ...battlesOf(pin).map(b=>({label:'Open '+b.name+' in the VTT',icon:'swords',run:()=>void openBattle(b.id)})),
      {label:'Move party here',icon:'users',run:()=>{moveMode();bring(pin)}},
      {label:'Start a route here',icon:'route',run:()=>plan(undefined,pin)},
      {sep:true},
      {label:'Edit place',icon:'pencil',run:()=>{moveMode();sel=pin.id;editing=true}},
      ...(['all','rumour','none'] as const).filter(v=>v!==sightOf(pin)).map(v=>({label:v==='all'?'Show to players':v==='rumour'?'Show players a “?”':'Hide from players',icon:v==='all'?'eye':v==='rumour'?'message-circle-question':'eye-off',run:()=>setSight(pin,v)})),
      {label:'Remove from map',icon:'trash-2',danger:true,confirm:true,run:()=>removePin(pin.id)}
    ]);
  }
  let library=$state(false),shelf=$state('');
  const drafting=$derived(!!drawing&&!measuring);
  function moveMode(){
    ready();panel='';
  }
  function fitMap(){fit();touch()}
  function useFog(tool:'reveal'|'cover'){
    if(!map?.data.mist?.on){moveMode();shelf='fog';return}
    paintMist(tool);
  }
  const rail=$derived.by<RailGroup[]>(()=>[
    {id:'move',label:'Move',icon:'hand',key:'V',on:!busyTool&&!unlocked&&!drawing&&!panel,run:moveMode},
    {id:'party',label:'Party',icon:'users',key:'P',on:posting,run:()=>{moveMode();posting=true}},
    {id:'measure',label:'Measure',icon:'ruler',key:'M',on:measuring,run:()=>{if(!measuring){moveMode();toggleMeasure()}}},
    {id:'fog',label:'Fog',icon:'cloud-fog',key:'R',on:!!brush,run:()=>{if(!brush)moveMode()},items:map?.data.mist?.on?[
      {label:'Reveal',icon:'eye',on:brush==='reveal',run:()=>useFog('reveal')},
      {label:'Hide',icon:'eye-off',on:brush==='cover',run:()=>useFog('cover')},
      {label:'Reveal all',icon:'sun',under:'Everything',run:()=>wholeMap(false)},
      {label:'Hide all',icon:'cloud-fog',run:()=>wholeMap(true)},
      {label:'Turn off fog',icon:'x',run:()=>{setMist(false);shelf=''}}
    ]:[{label:'Enable fog',icon:'cloud-fog',run:()=>{setMist(true);paintMist('reveal')}}]},
    {id:'place',label:'Place',icon:'map-pin',on:adding,run:()=>{moveMode();adding=true}},
    {id:'draw',label:'Draw',icon:'pencil',on:writing||drafting,run:()=>{if(!writing)moveMode()},items:[
      {label:'Route',icon:'route',run:()=>{moveMode();plan()}},
      {label:'Territory',icon:'layers',run:()=>{moveMode();outline()}},
      {label:'Text',icon:'pencil',run:()=>{moveMode();writing=true}},
      {label:'Move places',icon:'lock-open',on:unlocked,under:'Edit',run:()=>{moveMode();unlocked=true}}
    ]},
    {id:'contents',label:'Contents',icon:'list',on:panel==='contents',run:()=>show('contents')},
  ]);
  const activeTool=$derived.by(()=>posting?['users','Party','Click a place or a point on the map.']:
    adding?['map-pin','Place','Click to mark a place. Hold Shift to add more.']:
    writing?['pencil','Text','Click where the label should go.']:
    unlocked?['lock-open','Move places','Drag a place to reposition it.']:null);
  function openLibrary(){
    if(library){library=false;return}
    moveMode();
    library=true;
  }
  async function browseMaps(add=false){
    try{await save()}catch{app.notify('Save the current map before leaving.','error');return}
    if(add)await createMap();
    else app.go({name:'maps',list:true});
  }
  // A note renamed beside this map.
  let heard=app.renamed;
  $effect(()=>{
    const now=app.renamed;
    if(!now||now===heard)return;
    heard=now;
    untrack(()=>{if(map&&relinkPins(map.data.pins,now.from,now.to))touch()});
  });
  // Battlemaps come with their pictures, so they are only read once a place needs them.
  let battlemaps=$state.raw<{id:string;name:string}[]>();
  const wantsBattles=$derived(app.moduleOn('vtt')&&(editing||!!map?.data.pins.some(p=>p.battles?.length)));
  $effect(()=>{
    if(!wantsBattles||untrack(()=>battlemaps))return;
    let active=true;
    api.listBattlemaps().then(list=>{if(active)battlemaps=list.map(({id,name})=>({id,name}))}).catch(()=>{if(active)app.notify('Could not load battlemaps.','error')});
    return ()=>{active=false};
  });
  /** The battlemaps of a place, without any that have been deleted. */
  const battlesOf=(pin:MapPin)=>app.moduleOn('vtt')?(pin.battles??[]).flatMap(id=>battlemaps?.find(m=>m.id===id)??[]):[];
  function setBattles(pin:MapPin,list:string[]){pin.battles=list.length?list:undefined;touch()}
  async function openBattle(battle:string){
    try{await save();await app.setSetting('tableMap',battle);app.go({name:'table'})}
    catch{app.notify('Could not open that battlemap.','error')}
  }
  async function leave(pageId:string){
    try{await save();app.openPage(pageId)}
    catch{app.notify('Could not save the map. Try again before leaving.','error')}
  }
  const onMap=(p:Waypoint)=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
  function addPin(at: Waypoint,title?:string) {
    if (!map || at.x < 0 || at.y < 0 || at.x > 1 || at.y > 1) return;
    editing=true;
    const pin: MapPin = { id: Math.random().toString(36).slice(2, 10), x: at.x, y: at.y,title,pageId:title?app.pageByTitle.get(title.toLowerCase())?.id:undefined };
    if(placing){
      pin.pageId=placing.id;pin.title=placing.title;
      app.replaceMap({name:'map',id,pin:pin.id});
      editing=false;
    }
    map.data.pins.push(pin);
    sel = pin.id;
    touch();
  }
  function pinClick(e: MouseEvent, pin: MapPin) {
    e.stopPropagation();
    if(brush)return;
    asking=undefined;
    if(wordId)closeWord();
    if(movedPin&&e.detail){movedPin=false;return}
    if(drawing)return plot(pin,pin.id);
    if(posting)return bring(pin)
    if(placing)return;
    adding=false;
    if (!unlocked && pin.map && !pin.title&&!pin.pageId&&all.some(m=>m.id===pin.map))return travel(pin.map,[...path,id]);
    if(sel===pin.id&&!editing)sel=null;
    else{if(sel!==pin.id)editing=false;sel=pin.id}
  }
  function removePin(pid: string) {
    if (!map) return;
    map.data.pins = map.data.pins.filter((p) => p.id !== pid);
    carryStops();
    sel = null;
    touch();
  }
  async function changeImage() {
    const url = await pickMap();
    if (url && map) {
      map.image = url;
      map.data.view = undefined;
      nat = { w: 0, h: 0 };
      touch();
    }
  }

  // Text written straight on the map. It belongs to the picture, so it grows and shrinks with it.
  let writing=$state(false),wordId=$state('');
  const word=$derived(map?.data.words?.find(t=>t.id===wordId));
  const words=$derived((map?.data.words??[]).filter(t=>t.id===wordId||!t.hidden&&near(t)&&textSizes[t.size??'medium']*nat.w*zoom>=7));
  function write(at:Waypoint){
    if(!map||!onMap(at))return;
    ready();panel='';
    const text:MapText={id:crypto.randomUUID(),x:at.x,y:at.y,text:''};
    map.data.words=[...map.data.words??[],text];
    wordId=text.id;
  }
  function pickWord(id:string){ready();if(panel==='style')panel='';wordId=id}
  function closeWord(){
    // Nothing written means nothing to keep.
    if(map&&word&&!word.text.trim())map.data.words=map.data.words?.filter(t=>t.id!==word.id);
    wordId='';touch();
  }
  function locateWord(t:MapText){
    pickWord(t.id);
    const k=Math.max(view.k,14/(textSizes[t.size??'medium']*nat.w));
    view={k,x:size.w*.35-t.x*nat.w*k,y:size.h*.45-t.y*nat.h*k};
    touch();
  }

  const selected = $derived(map?.data.pins.find((p) => p.id === sel) ?? null);
  function attach(pin:MapPin,p?:PageSummary){
    if(!map?.data.pins.includes(pin))return;
    if(!p)pin.label=nameOf(pin);
    pin.pageId=p?.id;pin.title=p?.title;
    if(p){editing=false;sel=pin.id}
    touch();
    void save().catch(()=>app.notify('The note is safe, but the pin could not be saved. Retry saving the map.','error'));
  }
  const pageOf = (pin: MapPin) => pin.pageId?app.pageById.get(pin.pageId):(pin.title ? app.pageByTitle.get(linkTitle(pin.title).toLowerCase()) : undefined);
  let facts=$state<{label:string;value:string}[]>([]);
  $effect(()=>{
    const p=selected&&!editing?pageOf(selected):undefined;
    facts=[];
    if(!p)return;
    let active=true;
    api.getPage(p.id).then(full=>{
      if(!full||!active)return;
      const fields=allFields(full,app.typeById.get(full.type_id)).filter(f=>hasValue(full.props[f.key])&&!saysNothing(f,full,full.type_id));
      facts=referenceRows(fields,full.type_id).map(f=>({label:f.label,value:linkTitle(String(full.props[f.key]))}));
    }).catch(()=>{if(active)facts=[]});
    return ()=>{active=false};
  });
  const colorOf = (pin: MapPin) => pin.color || landmark(pageOf(pin)?.subtype)?.color || (pageOf(pin) ? app.typeById.get(pageOf(pin)!.type_id)?.color : '') || 'var(--accent)';
  const nameOf = (pin: MapPin) => pageOf(pin)?.title || (pin.title ? linkTitle(pin.title) : '') || pin.label || all.find((m) => m.id === pin.map)?.name || '';
  const stopName=(p:Waypoint,i:number)=>{
    const pin=p.pin&&map?.data.pins.find(v=>v.id===p.pin);
    return pin&&nameOf(pin)||'Stop '+(i+1);
  };
  const presets=$derived(app.templatesFor(null));
  function symbolOf(pin:MapPin){
    const p=pageOf(pin);
    return pin.symbol||landmark(p?.subtype)?.icon||(p&&presets.find(t=>t.typeId===p.type_id&&t.subtype===p.subtype)?.icon)
      ||(pin.map?'castle':p&&app.typeById.get(p.type_id)?.icon)||'map-pin';
  }
  const SWATCHES = ['', ...inks.map(([,color])=>color), 'var(--ink)'];

  let posting=$state(false);
  /** The party has just reached the place this map shows, and the DM is asked where in it they are. */
  let arriving=$state(false);
  /** The party pin follows the pointer until it is put down. */
  let ghost=$state<MapPin|{x:number;y:number}>();
  /** `loose` is the party pin taken from the plate at the bottom, which goes wherever the pointer is. */
  let carry=$state<{x:number;y:number;pin?:MapPin;pointer:number;sx:number;sy:number;dx:number;dy:number;way:{x:number;y:number}[];moved:boolean;loose?:boolean}>();
  /** The place the party pin was let go on, waiting for a yes. */
  let asking=$state.raw<MapPin>();
  /** The path the party pin was dragged along to get there. */
  let dragged=$state.raw<{x:number;y:number}[]>([]);
  let hoverId=$state('');
  const look=$derived(mapLook(app.style.cartography,map?.data.look));
  const finish=$derived(finishes[look.finish]);
  // Markers belong to the map, so they get smaller with it when you zoom out.
  const pinning=$derived(pinScale(nat.w*zoom));
  const fine=$derived(Math.min(1,pinning+.2)/zoom);
  const whole=$derived(nat.w&&size.w&&size.h?fitCamera(nat,size).k:1);
  // Things can wait until you are close enough, or give way once you are.
  const level=$derived(zoomLevel(zoom/whole));
  const scaleBar=$derived(distanceBar(nat.w*zoom,map?.data.scale));
  const layers=$derived.by(()=>{
    const groups=new Map<string,number>();
    for(const p of map?.data.pins??[]){
      const key=p.layer?.trim();
      if(key)groups.set(key,(groups.get(key)??0)+1);
    }
    return [...groups].sort(([a],[b])=>a.localeCompare(b));
  });
  const hidden=$derived(new Set(map?.data.hiddenLayers??[]));
  const present=$derived((map?.data.pins??[]).filter(p=>unlocked||p.id===sel||!hidden.has(p.layer?.trim()??'')&&near(p)));
  // Zoomed out on a busy map, lesser places shrink to dots and crowded ones stand behind a neighbour.
  // Everything is out in the open while drawing or moving, so nothing is hard to reach.
  const busy=$derived(present.length>14&&zoom<whole*2.2);
  // Promote the destination as soon as it snaps, including dots on crowded maps.
  const snapped=$derived(carry?.moved?carry.pin:asking??(ghost&&'id' in ghost?ghost:undefined));
  const leading=(p:MapPin)=>p.id===snapped?.id||p.id===sel||p.nameMode==='always'||p.id===standing?.pin?.id;
  const minor=(p:MapPin)=>(busy&&!leading(p)&&!p.map)||look.markerSize*pinning<15;
  const crowd=$derived(drawing||unlocked||adding||placing||posting||carry?.moved||zoom>whole*6?new Map<string,string[]>():gather(present.map(p=>({
    id:p.id,x:p.x*nat.w*zoom,y:p.y*nat.h*zoom,priority:leading(p)?2:p.map?1:0
  })),Math.max(9,(busy?17:look.markerSize*.72)*pinning)));
  const behind=$derived(new Set([...crowd.values()].flat()));
  const markers=$derived(present.filter(p=>!behind.has(p.id)));
  /** Zoom in until a crowded marker comes apart. */
  function spread(pin:MapPin){
    const pins=[pin,...present.filter(p=>crowd.get(pin.id)?.includes(p.id))];
    const xs=pins.map(p=>p.x),ys=pins.map(p=>p.y);
    const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
    const wide=Math.max((Math.max(...xs)-Math.min(...xs))*nat.w,(Math.max(...ys)-Math.min(...ys))*nat.h,1);
    const k=Math.min(8,Math.max(view.k*1.8,Math.min(whole*6.1,Math.min(size.w,size.h)*.5/wide)));
    view={k,x:size.w/2-x*nat.w*k,y:size.h/2-y*nat.h*k};
    touch();
  }
  const markerSize=(pin:MapPin)=>minor(pin)?Math.max(8,Math.min(13,look.markerSize*pinning*.8)):look.markerSize*pinning;
  const nameSize=$derived(Math.max(11,look.textSize*(.62+.38*pinning)));
  // The dots of a busy map have smaller names, so more of them fit.
  const dotName=$derived(Math.max(11,nameSize*.86));
  const shapeOf=(p:MapPin)=>minor(p)?'dot':p.shape||look.marker;
  function markOf(p:MapPin){
    const small=minor(p),dot=shapeOf(p)==='dot';
    return {x:p.x*nat.w*zoom,y:p.y*nat.h*zoom,size:markerSize(p)*(dot&&!small?.55:1),dot,text:small?dotName:nameSize,title:nameOf(p)};
  }
  const readable=$derived.by(()=>look.names==='smart'&&labels?labelLayout([
    // Leave space above the place for the party pin.
    ...(standing?[{id:'',title:'',priority:0,size:partySize,x:standing.x*nat.w*zoom,y:standing.y*nat.h*zoom-partyLift}]:[]),
    ...markers.map(p=>({...markOf(p),id:p.id,...(p.nameMode==='hover'&&{title:''}),
      priority:p.nameMode==='always'?3:p.map?1:pageOf(p)?.5:0}))
  ],nameSize,look.lettering==='smallcaps',['below','right','left','above']):new Map<string,Side>());
  function quiet(p:MapPin){
    if(p.id===sel||p.nameMode==='always')return false;
    // On a map the size of a playing card, names would hide the land.
    if(pinning<.36&&!leading(p))return true;
    return p.nameMode==='hover'||look.names==='hover'||(look.names==='smart'&&!readable.has(p.id));
  }
  // Minutes are noise on a journey of days.
  const brief=(time:string)=>time.includes('day')?time.replace(/ \d+ min$/,''):time;
  // Territory names keep clear of pins, so work them out in screen pixels at this zoom.
  const areaNames=$derived.by(()=>{
    if(!labels||!nat.w)return [];
    const w=nat.w*zoom,h=nat.h*zoom;
    const taken=markers.flatMap(p=>{
      const x=p.x*w,y=p.y*h,half=markerSize(p)/2+4,mark=markOf(p);
      return [{l:x-half,r:x+half,t:y-markerSize(p)-4,b:y+4},...(mark.title&&!quiet(p)?[labelBox(mark,nameSize,look.lettering==='smallcaps',readable.get(p.id))]:[])];
    });
    if(standing){
      const x=standing.x*w,y=standing.y*h-partyLift;
      taken.push({l:x-partySize/2,r:x+partySize/2,t:y-partySize,b:y});
    }
    for(const route of drawn)for(const p of trace(route.points.map(p=>({x:p.x*w,y:p.y*h}))))taken.push({l:p.x-9,r:p.x+9,t:p.y-9,b:p.y+9});
    return regions.flatMap(region=>{
      const spot=nameSpot(region.points.map(p=>({x:p.x*w,y:p.y*h})),region.name,taken);
      return spot?[{region,...spot}]:[];
    });
  });
  const roads=$derived(drawn.map(r=>{
    const at=r.points.map(p=>({x:p.x*nat.w,y:p.y*nat.h}));
    // Names read left to right, whichever way the route was plotted.
    const flip=at[0].x>at.at(-1)!.x;
    const stops=flip?at.toReversed():at,line=trace(stops.map(p=>({x:p.x*zoom,y:p.y*zoom})));
    const time=map?.data.scale?brief(journey(r.points,aspect,map.data.scale,r.pace)):'';
    for(const text of [...(time?[r.name+' · '+time]:[]),r.name]){
      const spot=nameStretch(line,text.length*7.2);
      if(spot!==undefined)return {id:r.id,path:curve(stops),text,spot};
    }
    return {id:r.id,path:'',text:'',spot:0};
  }));

  // The party's place is shared with the Party page, so there is nothing extra to keep up to date.
  const desk=$derived((app.settings.partyDeskV1 as PartyDesk|undefined)??emptyParty());
  const matches=(at:Entry|undefined,pin:MapPin)=>{
    if(!at)return false;
    const page=pageOf(pin);
    if(at.note)return page?.id===at.note;
    return !page&&nameOf(pin).trim().toLowerCase()===at.name.trim().toLowerCase();
  };
  const isParty=(pin:MapPin)=>matches(desk.location,pin);
  const spot=$derived.by(()=>{
    const at=liveSpot(desk);
    // A deleted map leaves the location, which still says where they are.
    return at&&(at.map===id||all.some(m=>m.id===at.map))?at:undefined;
  });
  const standing=$derived(partyOn(id,map?.data.pins??[],index,spot,isParty));
  const partySize=$derived(Math.max(28,46*pinning));
  const liftAbove=(pin?:MapPin)=>pin?markerSize(pin)+3:0;
  const partyLift=$derived(liftAbove(standing?.pin));
  const previewLift=$derived(liftAbove(snapped));
  const entryOf=(pin:MapPin):Entry=>{const page=pageOf(pin);return {name:nameOf(pin),...(page&&{note:page.id})}};
  const nameNow=(entry:{name?:string;note?:string}|undefined)=>entry&&(app.pageById.get(entry.note??'')?.title??entry.name)||'';
  // The settlement or building this map belongs to, if it is not a wide region.
  const home=$derived.by(()=>{
    const pin=homePin(id,path,index,(p,m)=>all.find(v=>v.id===m)?.category||pageOf(p)?.subtype||'');
    return pin&&nameOf(pin)?entryOf(pin):undefined;
  });
  const homeHere=$derived(!!home&&!!desk.location&&(home.note?home.note===desk.location.note:!desk.location.note&&home.name===desk.location.name));
  let moved=$state.raw<{desk:PartyDesk;journey?:WorldMap['data']['journey'];trail?:Trail;mist?:WorldMap['data']['mist']}>();
  async function setParty(next:PartyDesk){
    const world=app.worldPath,before=$state.snapshot(desk) as PartyDesk;
    try{await app.setSetting('partyDeskV1',next);return before}
    catch{if(world===app.worldPath){app.settings.partyDeskV1=before;app.notify('Could not save the party location.','error')}}
  }
  async function moveParty(at:MapPin|Waypoint,onFoot=true,way?:Waypoint[]){
    if(!map)return;
    const {trail,mist,journey}=$state.snapshot(map.data) as WorldMap['data'],from=standing&&{x:standing.x,y:standing.y};
    const pin='id' in at?at:undefined;
    const close=pin&&nameOf(pin)?undefined:nearest(at,map.data.pins.filter(p=>nameOf(p)),aspect);
    const stop:Stop={x:at.x,y:at.y,...(pin&&{pin:pin.id}),...(pin&&nameOf(pin)?{entry:entryOf(pin)}:{near:close&&nameOf(close)})};
    const before=await setParty(moveTo($state.snapshot(desk) as PartyDesk,{id,name:map.name},stop,home));
    if(!before)return;
    moved={desk:before,trail,mist,journey};
    if(onFoot){
      // Moved by hand, they have left the planned way, so its line would only mislead.
      endJourney();
      if(map.data.recordMoves&&from&&(from.x!==at.x||from.y!==at.y))tread(way?along(way):[from,at]);
      clear(way?along(way):[at]);
      touch();
    }
    return true;
  }
  async function undoMove(){
    const back=moved;
    if(!back||!map)return;
    const now=$state.snapshot(desk) as PartyDesk;
    // Only the place goes back; treasure and goals may have changed since.
    if(!await setParty({...now,location:back.desk.location,spot:back.desk.spot}))return;
    map.data.trail=back.trail;map.data.mist=back.mist;moved=undefined;
    if(back.journey){map.data.journey=back.journey;ended=undefined}
    touch();
  }
  function snap(at:Waypoint,reach?:number){
    // Reaching further never pulls them back to the place they are leaving.
    return snapPlace(present.filter(p=>nameOf(p)&&(!reach||p.id!==standing?.pin?.id)),at,nat.w*view.k,nat.h*view.k,
      p=>reach||minor(p)||(p.shape||look.marker)==='dot'?0:markerSize(p)*.55,reach);
  }
  /** Put the party pin down: on open ground at once, on a place after asking. */
  function bring(at:MapPin|Waypoint,path:{x:number;y:number}[]=[]){
    const answered=arriving,pin='id' in at?at as MapPin:undefined;
    posting=arriving=false;ghost=undefined;
    if(pin&&!answered){sel=null;dragged=path;asking=pin}
    else void moveParty(at,true,path.length?wayTo(at,undefined,path).points:undefined);
  }
  /** Yes, they went there. A place with its own map opens, to say where in it they are. */
  async function arrive(){
    const pin=asking,way=askWay?.points;asking=undefined;
    if(!pin||!await moveParty(pin,true,way))return;
    const inside=insideOf(pin);
    if(!inside)return;
    if(pin.map!==inside){
      // Keep the link, so the town still leads back up to this map.
      const here=map?.data.pins.find(p=>p.id===pin.id);
      if(here){here.map=inside;touch()}
    }
    await travel(inside,[...path,id],'place-party');
  }
  /** The map of a place: the one inside its pin, or the one linked to the same note. */
  function insideOf(pin:MapPin){
    if(all.some(m=>m.id===pin.map))return pin.map;
    const note=pageOf(pin)?.id;
    return note?index.find(m=>m.noteId===note&&!blocked.has(m.id)&&all.some(v=>v.id===m.id))?.id:undefined;
  }
  /** How they get there: along the roads on this map, or else the way the party pin was dragged. */
  function wayTo(to:Waypoint,pin?:MapPin,path:{x:number;y:number}[]=[]):{points:Waypoint[];road:boolean}{
    if(!standing)return {points:[],road:false};
    const road=pin&&standing.pin&&byRoad(standing.pin.id,pin.id,visible,aspect);
    if(road)return {points:road,road:true};
    const start={x:standing.x,y:standing.y,...(standing.pin&&{pin:standing.pin.id})},end={x:to.x,y:to.y,...(pin&&{pin:pin.id})};
    return {points:smooth<Waypoint>([start,...path,end],aspect,7/(nat.w*view.k)),road:false};
  }
  /** Points on the drawn line, close enough together for footprints and mist. */
  const along=(points:Waypoint[])=>points.length<2?points:trace(points.map(p=>({x:p.x*nat.w,y:p.y*nat.h})),8).map(p=>({x:p.x/nat.w,y:p.y/nat.h}));
  const askWay=$derived(asking&&standing?wayTo(asking,asking,dragged):undefined);
  const askTrip=$derived(askWay&&map?.data.scale?tripAlong(askWay.points):undefined);
  const askAt=$derived.by(()=>{
    if(!asking)return;
    const x=view.x+asking.x*nat.w*view.k,y=view.y+asking.y*nat.h*view.k;
    const above=y-previewLift-partySize-14,under=above<164;
    return {x:Math.max(160,Math.min(size.w-160,x)),y:Math.max(10,Math.min(size.h-70,under?y+26:above)),under};
  });
  function clearTrail(){
    if(!map)return;
    map.data.trail=undefined;
    if(moved)moved={...moved,trail:undefined};
    for(const day of map.data.journey?.days??[])day.trail=0;
    touch();
  }
  function trailActions():MenuItem[]{
    const data=map!.data;
    if(!data.trail?.length)return [];
    return [
      {label:data.hideTrail?'Show trail':'Hide trail',icon:data.hideTrail?'eye':'eye-off',run:()=>{data.hideTrail=!data.hideTrail;touch()}},
      {label:'Clear trail',icon:'trash-2',danger:true,confirm:true,disabled:travelling,run:clearTrail}
    ];
  }
  function trailChoices():MenuItem[]{
    const data=map!.data;
    return [
      {label:'Travel rings',hint:data.scale?'1, 2 and 3 days':'Set map scale first',disabled:!data.scale,on:!!data.reach,run:()=>{data.reach=!data.reach;touch()}},
      {label:data.recordMoves?'Stop tracking':'Track moves',icon:'footprints',run:()=>{data.recordMoves=!data.recordMoves;if(data.recordMoves)data.hideTrail=false;touch()}},
      ...trailActions()
    ];
  }
  function partyMenu(e:MouseEvent){
    e.preventDefault();e.stopPropagation();
    const pin=standing?.pin;
    showMenu(e,[
      ...(pin?[{label:'View place',icon:'map-pin',run:()=>{ready();sel=pin.id}}]:[]),
      ...(pin?.map&&all.some(m=>m.id===pin.map)?[{label:'Open its map',icon:'map',run:()=>travel(pin.map!,[...path,id],spot?.map===pin.map?'party':undefined)}]:[]),
      ...trailChoices()
    ]);
  }
  let cancelPan:(()=>void)|undefined;
  function findParty(){
    if(!standing)return;
    cancelPan?.();
    const x=standing.x*nat.w*view.k+view.x,y=standing.y*nat.h*view.k+view.y;
    // Leave the map alone when they are already in plain sight.
    if(x>60&&x<size.w-60&&y>80&&y<size.h-120)return;
    const win=el?.ownerDocument.defaultView;
    const camera=view,fromX=camera.x,fromY=camera.y;
    const dx=size.w*.5-x,dy=size.h*.5-y;
    if(!win||win.matchMedia('(prefers-reduced-motion: reduce)').matches){
      camera.x+=dx;camera.y+=dy;touch();return;
    }
    // Keep map coordinates in sync so a new drag starts exactly where the glide stops.
    const start=win.performance.now(),duration=Math.min(680,300+Math.hypot(dx,dy)*.18);
    let frame=win.requestAnimationFrame(pan);
    cancelPan=()=>{win.cancelAnimationFrame(frame);cancelPan=undefined};
    function pan(now:number){
      if(view!==camera){cancelPan=undefined;return}
      const t=Math.min(1,Math.max(0,(now-start)/duration)),progress=t*t*(3-2*t);
      camera.x=fromX+dx*progress;
      camera.y=fromY+dy*progress;
      if(t<1)frame=win!.requestAnimationFrame(pan);
      else cancelPan=undefined;
      touch();
    }
  }
  // Drag the standard to move the party. Letting go on a pin asks if they travelled there.
  let carried=false;
  function lift(e:PointerEvent,loose=false){
    if(e.button!==0||drawing||placing||posting||brush||!nat.w||!standing&&!loose)return;
    e.stopPropagation();
    carried=false;asking=undefined;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const at=toMap(e);
    carry={way:[],dx:standing?(at.x-standing.x)*nat.w*view.k:0,dy:standing?(at.y-standing.y)*nat.h*view.k+partyLift:0,x:standing?.x??0,y:standing?.y??0,loose,pointer:e.pointerId,sx:e.clientX,sy:e.clientY,moved:false};
  }
  function haul(e:PointerEvent){
    if(!carry||carry.pointer!==e.pointerId)return;
    e.stopPropagation();
    const dx=e.clientX-carry.sx,dy=e.clientY-carry.sy;
    if(!carry.moved&&Math.hypot(dx,dy)<=4)return;
    // Measured from where the party pin was gripped, so zooming in the middle of a drag keeps it under the hand.
    const p=toMap(e),to=carry.loose||!standing?p:{x:p.x-carry.dx/view.k/nat.w,y:p.y-carry.dy/view.k/nat.h};
    const x=Math.max(0,Math.min(1,to.x)),y=Math.max(0,Math.min(1,to.y));
    const pin=e.altKey?undefined:snap(p)??snap({x,y})??(home?undefined:snap({x,y},84));
    // From the plate at the bottom the party pin comes from off the map, so its path there means nothing.
    const way=carry.loose?[]:stepOn(carry.way,{x,y},aspect,8/(nat.w*view.k));
    carry={...carry,moved:true,x:pin?.x??x,y:pin?.y??y,pin,way};
  }
  function settle(e:PointerEvent){
    if(!carry||carry.pointer!==e.pointerId)return;
    e.stopPropagation();
    if(e.type==='pointerup')haul(e);
    const {moved:went,x,y,pin,loose,way}=carry;
    carry=undefined;
    if(!went||e.type!=='pointerup')return;
    carried=true;
    // Let go back on the plate, or off the map: nothing happened.
    if(loose&&(!onMap(toMap(e))||el!.ownerDocument.elementFromPoint(e.clientX,e.clientY)?.closest('.strip')))return;
    if(!pin||pin.id!==standing?.pin?.id)bring(pin??{x,y},way);
  }
  const carriedWay=$derived(carry?.moved&&standing?wayTo({x:carry.x,y:carry.y},carry.pin,carry.way):undefined);
  const carriedFar=$derived(carriedWay&&map?.data.scale?tripAlong(carriedWay.points):undefined);
  function tripAlong(points:{x:number;y:number}[]){
    const scale=map!.data.scale,at=points.map(p=>({...p,x:p.x,y:p.y})) as Waypoint[];
    return {far:describe(at,aspect,scale),time:brief(journey(at,aspect,scale))};
  }
  function tripsTo(pin:MapPin|null){
    if(!map?.data.scale||!standing||!pin||standing.pin?.id===pin.id)return [];
    const road=standing.pin&&byRoad(standing.pin.id,pin.id,visible,aspect);
    return [...(road?[{label:'By road',...tripAlong(road)}]:[]),{label:'As the crow flies',...tripAlong([standing,pin])}];
  }
  const trips=$derived(tripsTo(selected));

  type Trail=NonNullable<WorldMap['data']['trail']>;
  const four=(v:number)=>Math.round(v*1e4)/1e4;
  /** Leave footprints. A jump from somewhere else starts a new line. */
  function tread(points:{x:number;y:number}[]){
    if(!map)return;
    const trail=map.data.trail??[],last=trail.at(-1);
    const joined=!!last&&Math.hypot(last.x-points[0].x,last.y-points[0].y)<.002;
    const steps:Trail=points.map((p,i)=>({x:four(p.x),y:four(p.y),...(!i&&!joined&&{break:true as const})}));
    map.data.trail=[...trail,...(joined?steps.slice(1):steps)].slice(-3000);
  }
  const footprints=$derived.by(()=>{
    let path='';
    for(const p of map?.data.trail??[])path+=(p.break||!path?'M':'L')+p.x*nat.w+' '+p.y*nat.h;
    return path;
  });

  // Mist over land the players haven't seen. The party lifts it as they go, and the DM can paint it.
  let brush=$state<''|'reveal'|'cover'>(''),brushSize=$state(.06),brushAt=$state<{x:number;y:number}>();
  let painting=false,last:{x:number;y:number}|undefined,tone=$state('#8d8a7c');
  const sightRadius=.05;
  function clear(points:{x:number;y:number}[]){
    if(!map?.data.mist?.on)return;
    map.data.mist={on:true,dabs:points.reduce((dabs,p)=>dab(dabs,{...p,r:sightRadius},aspect),map.data.mist.dabs)};
  }
  function setMist(on:boolean){
    if(!map)return;
    map.data.mist={dabs:map.data.mist?.dabs??[],on};
    if(on&&standing)clear([standing]);
    if(!on)brush='';
    touch();
  }
  function paint(e:PointerEvent){
    if(!map?.data.mist)return;
    const at=toMap(e);
    if(last&&Math.hypot(last.x-at.x,(last.y-at.y)*aspect)<brushSize*.25)return;
    last=at;
    map.data.mist={on:true,dabs:dab(map.data.mist.dabs,{...at,r:brushSize},aspect,brush==='cover')};
  }
  function wholeMap(cover:boolean){
    if(!map)return;
    map.data.mist={on:true,dabs:cover?[]:[{x:.5,y:.5,r:four(Math.hypot(.5,.5*aspect)*1.5)}]};
    touch();
  }

  /** The land around the selected place, for the small pictures of what players see. */
  const peek=$derived.by(()=>{
    if(!selected||!map?.image||!nat.w)return;
    const wide=640,tall=wide*aspect,box=[92,62];
    const from=(at:number,all:number,part:number)=>Math.round(-Math.max(0,Math.min(all-part,at*all-part/2)))+'px';
    return {src:mapStill(map.image),width:wide+'px',height:Math.round(tall)+'px',left:from(selected.x,wide,box[0]),top:from(selected.y,tall,box[1])};
  });
  const sightOf=(pin:MapPin)=>pin.secret?'none':pin.rumour?'rumour':'all';
  function setSight(pin:MapPin,v:'all'|'rumour'|'none'){
    pin.secret=v==='none'||undefined;pin.rumour=v==='rumour'||undefined;touch();
  }

  const land=(at:{x:number;y:number})=>landAt(map?.data.territories??[],at);
  let found=$state<{kind:'encounter'|'find';x:number;y:number;where:string;name?:string;text:string}>();
  const said=(e:unknown,or:string)=>app.notify(e instanceof Error&&e.message?e.message:or,'error');
  async function rollAt(kind:'encounter'|'find',at:{x:number;y:number}){
    ready();
    const here=land(at);
    try{
      const hit=kind==='find'?await rollFind(here?.encounters,catalog,read,roll):{text:await rollEncounter(here?.encounters,catalog,read,roll)};
      found={kind,x:at.x,y:at.y,where:here?.name??'',...hit};
    }catch(e){said(e,'Could not roll on the tables.')}
  }
  function keepFind(){
    if(!found)return;
    const {x,y,name,text,kind}=found;
    addPin({x,y});
    const pin=map!.data.pins.at(-1)!;
    pin.label=name??(text.length>60?text.slice(0,57).trimEnd()+'…':text);
    pin.symbol=kind==='find'?'compass':'swords';
    pin.secret=true;
    editing=false;found=undefined;
  }

  // A journey goes one day at a time: the party walks, the calendar turns and the dice say what they meet.
  const trek=$derived(map?.data.journey);
  // A completed trip still has a log, but clearing its trail should leave no line behind.
  const showJourneyLine=$derived(!!trek&&(trek.gone<effort(trek,aspect)-1e-9||!!footprints&&!map?.data.hideTrail));
  /** The journey just taken off the map, so it can be put back. */
  let ended=$state.raw<WorldMap['data']['journey']>();
  function endJourney(){
    if(!map||!trek||travelling)return;
    ended=$state.snapshot(trek) as typeof ended;
    map.data.journey=undefined;
    if(panel==='journey')panel='';
    touch();
  }
  function restoreJourney(){
    if(!map||!ended||trek)return;
    map.data.journey=ended;ended=undefined;
    touch();
  }
  let speed=$state<Speed>('normal'),travelling=$state(false);
  const crew=$derived(app.pages.filter(p=>p.type_id===cardTypeIds(app.types).get('character')&&isPartyMember(p.subtype)));
  const kit=$derived(outfit(app.settings.travelKitV1 as Partial<Outfit>|undefined,crew.length));
  const setKit=(next:Outfit)=>app.setSetting('travelKitV1',next).catch(()=>app.notify('Could not save the supplies.','error'));
  async function startJourney(name:string,points:Waypoint[],along?:Pace,wild?:boolean){
    if(!map)return;
    if(!map.data.scale){ready();begin('scale');app.notify('Set the map scale first, so a day has a length.');return}
    if(trek&&trek.gone<effort(trek,aspect)-1e-9){ready();panel='journey';app.notify('Finish or end this journey first.');return}
    const start=standing&&{x:standing.x,y:standing.y,...(standing.pin&&{pin:standing.pin.id})};
    const way=setOut($state.snapshot(points) as Waypoint[],start,aspect);
    ready();panel='journey';
    if(!standing&&!await moveParty(map.data.pins.find(p=>p.id===way[0].pin)??way[0]))return;
    map.data.journey={name,points:way,...(along&&{pace:$state.snapshot(along) as Pace}),gone:0,days:[],...(wild&&{wild})};
    ended=undefined;
    touch();
  }
  async function check(at:{x:number;y:number},usual:string,gear?:Outfit):Promise<Check>{
    const here=land(at),need=dangers[here?.danger??'normal'].need,rolled=d(20);
    return {roll:rolled,need,...(rolled>=need&&{text:await rollEncounter(here?.encounters??usual,catalog,read,roll),...(gear?.on&&{seen:watch(gear.jobs.lookout,speed,d)})})};
  }
  const weatherAt=(at:{x:number;y:number},month:number)=>rollWeather(land(at)?.climate||seasonOf(month,app.calendar.months.length),catalog,read,roll);
  async function travelDay(){
    if(!map||!trek||travelling)return;
    const was=$state.snapshot(trek) as NonNullable<typeof trek>,gear=$state.snapshot(kit) as Outfit;
    const rough=roughAt(was,aspect,was.gone+1e-6);
    const way=gear.on&&(was.wild||rough)?findWay(gear.jobs.guide,rough,speed,(was.pace??walking(map.data.scale)).hours,d):undefined;
    const next=dayOn(was,aspect,map.data.scale,speed,way?.lost);
    if(!next)return;
    travelling=true;
    const mine=map,today=app.today;
    try{
      const noon=spotOn(was,aspect,(was.gone+next.to)/2);
      const weather=await weatherAt(noon,today.month),road=await check(noon,was.wild?'Wilds':'Road',gear),night=next.arrived?undefined:await check(next,'Wilds',gear);
      const meal=gear.on?eat(gear,land(noon)?.food??'plenty',speed,d):undefined;
      if(map!==mine)return;
      const trail=map.data.trail?.length??0;
      if(!await moveParty(next.arrived&&map.data.pins.find(p=>p.id===was.points.at(-1)!.pin)||{x:next.x,y:next.y},false)||map!==mine)return;
      moved=undefined;
      const steps=walked(was,aspect,was.gone,next.to);
      tread(steps);clear(steps);
      map.data.journey={...was,gone:next.to,days:[...was.days,{day:was.days.length+1,date:fmtIso(today),from:was.gone,trail,x:four(next.x),y:four(next.y),weather,passed:next.passed,road,...(night&&{night}),...(way&&{way}),...(meal&&{meal})}]};
      touch();
      if(meal)await setKit({...gear,food:gear.food+meal.found-meal.ate});
      // The date turns when they make camp. Arriving leaves the rest of the day.
      if(!next.arrived)await app.setToday(addDays(app.calendar,today,1));
    }catch(e){said(e,'Travel failed. The party has not moved.')}
    finally{travelling=false}
  }
  async function backDay(){
    const day=trek?.days.at(-1);
    if(!map||!trek||!day||travelling)return;
    travelling=true;
    try{
      const was=$state.snapshot(trek) as NonNullable<typeof trek>,at=spotOn(was,aspect,day.from);
      const pin=day.from?undefined:map.data.pins.find(p=>p.id===was.points[0].pin);
      if(!await moveParty(pin??at,false))return;
      moved=undefined;
      map.data.trail=map.data.trail?.slice(0,day.trail);
      map.data.journey={...was,gone:day.from,days:was.days.slice(0,-1)};
      touch();
      if(day.meal)await setKit({...$state.snapshot(kit) as Outfit,food:Math.max(0,kit.food-day.meal.found+day.meal.ate)});
      // Only turn the calendar back if nobody has touched it since.
      const date=parseDate(day.date);
      if(day.night&&date&&sameDay(app.today,addDays(app.calendar,date,1)))await app.setToday(date);
    }finally{travelling=false}
  }
  async function rollDay(index:number,what:'weather'|'road'|'night'){
    const day=trek?.days[index];
    if(!day)return;
    try{
      if(what==='weather')day.weather=await weatherAt(day,parseDate(day.date)?.month??app.today.month);
      else day[what]={...day[what]!,text:await rollEncounter(land(day)?.encounters??(what==='road'&&!trek?.wild?'Road':'Wilds'),catalog,read,roll),...(kit.on&&!day[what]!.seen&&{seen:watch(kit.jobs.lookout,speed,d)})};
      touch();
    }catch(e){said(e,'Could not roll on the tables.')}
  }
  function travelTo(pin:MapPin,way=wayTo(pin,pin)){
    if(!standing)return;
    void startJourney('Journey to '+(nameOf(pin)||'an unnamed place'),way.points,undefined,!way.road);
  }
  const rings=$derived(map?.data.reach&&standing?dayReach(map.data.scale)*nat.w*zoom:0);
  const nights=$derived(map?.data.scale&&!drawing?drawn.flatMap(r=>camps(r.points,aspect,map!.data.scale,r.pace).map(c=>({...c,key:r.id+c.day}))):[]);
  const cell=$derived(map?.data.grid&&nat.w?map.data.grid.size/(map.data.scale?.perWidth??100)*nat.w*zoom:0);
  // Zooming right in on a place with its own map offers the way in, and zooming right out the way back.
  const door=$derived.by(()=>{
    if(!nat.w||drawing||placing||posting||adding||brush||writing||wordId||sel)return;
    if(view.k<whole*.75&&parents.length){const up=parents.at(-1)!;return {label:'Back up to '+up.name,go:()=>travel(up.id,path.slice(0,-1))}}
    if(view.k<whole*2.5)return;
    const pin=markers.filter(p=>p.map&&all.some(m=>m.id===p.map)).map(p=>({p,far:Math.hypot(view.x+p.x*nat.w*view.k-size.w/2,view.y+p.y*nat.h*view.k-size.h/2)}))
      .sort((a,b)=>a.far-b.far)[0];
    if(pin&&pin.far<Math.min(size.w,size.h)*.24)return {label:'Go into '+nameOf(pin.p),go:()=>travel(pin.p.map!,[...path,id])};
  });
  // The card opens beside its place and stays there while the map moves.
  let cardHeight=$state(0);
  const cardSpot=$derived.by(()=>{
    if(!selected||size.w<650)return;
    const x=view.x+selected.x*nat.w*view.k,y=view.y+selected.y*nat.h*view.k,gap=markerSize(selected)/2+14;
    const right=size.w-16-(panel&&size.w>=780?348:0),left=x+gap+340<=right?x+gap:x-gap-340;
    return {left:Math.max(72,Math.min(right-340,left)),top:Math.max(12,Math.min(size.h-cardHeight-76,y-markerSize(selected)-34))};
  });

  // What players may see, drawn as a picture for the TV. It is redrawn while it stays up there.
  let cast=$state(''),castLight='',shown='',casting=$state(false);
  const onTv=$derived(!!cast&&tv.card?.kind==='picture'&&tv.card.src===cast);
  const sight=$derived(onTv?JSON.stringify([forPlayers(map!.data),standing&&[standing.x,standing.y],labels,look,map!.image]):'');
  async function showPlayers(){
    if(!map||casting)return;
    casting=true;
    try{
      if(!tv.open)tv.show();
      if(!tv.open)return;
      const {url,light,width,height}=await playerMap(mapStill(map.image),isMoving(map.image),$state.snapshot(map.data) as WorldMap['data'],standing,
        {finish,routeInk:look.routeInk||finish.route,tint:look.tint,names:labels},{name:nameOf,colour:colorOf});
      const old=[cast,castLight];
      tv.push({kind:'picture',src:url,title:map.name,under:isMoving(map.image)?{image:map.image,width,height,light}:undefined});
      cast=url;castLight=light??'';
      setTimeout(()=>{for(const url of old)if(url)URL.revokeObjectURL(url)},4000);
    }catch{app.notify('Could not draw the map for the players.','error')}
    finally{casting=false}
  }
  $effect(()=>{
    const now=sight;
    if(!now){shown='';return}
    if(!shown){shown=now;return}
    if(now===shown)return;
    const wait=setTimeout(()=>{shown=now;void showPlayers()},500);
    return ()=>clearTimeout(wait);
  });
  function keys(e: KeyboardEvent) {
    if(linking){if(e.key==='Escape')linking=false;return}
    if (e.defaultPrevented||(e.target as HTMLElement).closest('.split-pane,.combat-sidebar,input, textarea, select, [contenteditable]')||(!detached.cartography&&(app.paletteOpen||app.gallery))||root.ownerDocument.querySelector('dialog[open]')) return;
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&/^[zy]$/i.test(e.key)){
      e.preventDefault();
      if(drawing)draft.pop();
      else restore(e.key.toLowerCase()==='y'||e.shiftKey);
      return;
    }
    if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!drag&&!carry&&!painting&&nat.w){
      const key=e.key.toLowerCase();
      if(key==='f'){fitMap();return}
      if(key==='b'&&onTv){tv.blackout();return}
      if(!placing&&!drafting&&!arriving&&!library){
        if(key==='r'||key==='h'){useFog(key==='r'?'reveal':'cover');return}
        const tool=rail.find(g=>g.key?.toLowerCase()===key);
        if(tool?.run){tool.run();return}
      }
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && editing && sel) removePin(sel);
    if(e.key.toLowerCase()==='q'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat){openMapMenu();return}
    if (e.key === 'Escape'){
      if(library){library=false;return}
      if(shelf){shelf='';if(brush)brush='';return}
      if(carry){carry=undefined;return}
      if(asking){asking=undefined;return}
      if(posting){posting=arriving=false;ghost=undefined;return}
      if(brush){brush='';return}
      if(writing){writing=false;return}
      if(wordId){closeWord();return}
      if(found){found=undefined;return}
      if(placing){app.replaceMap({name:'map',id});return}
      if(adjusting)finishScale();
      else if(drawing)begin();
      else if(adding)adding=false;
      else if(editing)editing=false;
      else if(sel)sel=null;
      else if(unlocked)unlocked=false;
      else panel='';
    }
    if(drawing&&e.key==='Backspace'){e.preventDefault();draft.pop()}
    if(drawing&&e.key==='Enter'&&!(e.target as HTMLElement).closest('button'))commit();
  }

  let root:HTMLDivElement;
  $effect(()=>{
    // Only the window hosting the map should act on its shortcuts.
    void detached.cartography;
    const win=root.ownerDocument.defaultView!;
    function outside(e:PointerEvent){
      if(linking&&!(e.target as Element)?.closest?.('.note-picker,.link-note'))linking=false;
    }
    win.addEventListener('keydown',keys);
    win.addEventListener('pointerdown',outside);
    return ()=>{
      win.removeEventListener('keydown',keys);
      win.removeEventListener('pointerdown',outside);
    };
  });
</script>

{#snippet partyPlace()}
  {@const away=spot&&spot.map!==id?spot:undefined}
  {#if away}<button class="where" title="Open the map they are on" onclick={()=>travel(away.map,standing?.pin?.map===away.map?[...path,id]:[],'party')}>{nameNow(desk.location)}{#if away.name}<i>›</i>{nameNow(away)}{/if}</button>
  {:else if standing}<button class="where" title="Find the party on this map" onclick={()=>{findParty();if(standing?.pin)sel=standing.pin.id}}>{nameNow(desk.location)}{#if spot?.name}<i>›</i>{nameNow(spot)}{/if}</button>
  {:else}<button class="where" onclick={()=>{moveMode();posting=true}}>{homeHere?'In '+nameNow(desk.location)+'. ':''}Place party</button>{/if}
{/snippet}

<div bind:this={root} class="map-screen chart-marks" style:--chart-paper={finish.paper} style:--chart-ink={finish.ink}
  style:--chart-edge={finish.edge} style:--route-ink={look.routeInk||finish.route}
  style:--name-size={nameSize+'px'} data-lettering={look.lettering}>
  {#if map}
    <header class="bar">
      <Icon name="map" size={19}/><h1>Cartography</h1>
      <div class="trail">
        {#each parents as p,i (p.id)}
          <button class="crumb" title={p.name} onclick={()=>travel(p.id,path.slice(0,i))}>{p.name}</button><span class="sep">›</span>
        {/each}
        <input class="name display" bind:value={map.name} title={map.name} oninput={touch} aria-label="Map name" />
      </div>
      <div class="tools">
        {#if failed}<button class="btn small danger" onclick={()=>save().catch(()=>app.notify('Could not save the map.','error'))}>Retry save</button>{/if}
        {#if placing}
          <strong class="placement">Click to place {placing.title}</strong>
          <PaneButton id="cartography" label="Cartography"/>
          <button class="btn small" onclick={()=>app.replaceMap({name:'map',id})}>Cancel</button>
        {:else}
          {#if linkedNote}
            <button class="btn small ghost related" title={'Open '+linkedNote.title} onclick={()=>leave(linkedNote!.id)}><Icon name="book-open" size={14}/><span class="caption">{linkedNote.title}</span></button>
          {/if}
          <button class="btn small ghost link-note" aria-label={linkedNote?'Change linked note':'Link note'} title={linkedNote?'Change linked note':'Link map to a note'} aria-expanded={linking} onclick={()=>{linking=!linking;noteQuery=''}}><Icon name="link" size={14}/>{#if !linkedNote}<span class="caption">Link note</span>{/if}</button>
          {#if linking}
            <div class="note-picker float" role="dialog" aria-label="Link map to note" tabindex="-1" onkeydown={e=>{if(e.key==='Escape'){linking=false;e.stopPropagation()}}}>
              <div><strong>Map note</strong><button class="tool" aria-label="Close" onclick={()=>linking=false}><Icon name="x"/></button></div>
              <!-- svelte-ignore a11y_autofocus -->
              <input class="input" autofocus placeholder="Find a note…" bind:value={noteQuery}/>
              {#if map.data.noteId}<button class="tool" onclick={()=>linkNote()}>Unlink note</button>{/if}
              {#each noteResults as p}
                <button class="tool" onclick={()=>linkNote(p.id)}>{p.title}<small>{p.subtype||app.typeById.get(p.type_id)?.name}</small></button>
              {:else}<small>No matching notes</small>{/each}
            </div>
          {/if}
          {#if app.moduleOn('vtt')}
            <button class="btn small ghost" class:live={onTv} disabled={!nat.w||casting} aria-pressed={onTv} title={onTv?'Hide this map from players':'Show this map on the player screen'} onclick={()=>onTv?tv.blackout():showPlayers()}><Icon name="monitor" size={14}/><span class="caption">{onTv?'Hide map':'Player screen'}</span></button>
          {/if}
          <button class="btn small ghost" class:live={overlay.id!=='standard'} title={'Map overlays · '+overlay.name} aria-label="Map overlays" aria-haspopup="menu" disabled={drafting||!map.image} onclick={overlayMenu}>
            <Icon name={overlay.id==='standard'?'layers':overlay.icon} size={14}/><span class="caption">{overlay.id==='standard'?'Overlays':overlay.name}</span><Icon name="chevron-down" size={12}/>
          </button>
          <button class="btn small ghost" class:live={panel==='style'} title="Map settings" aria-expanded={panel==='style'} disabled={drafting||!map.image} onclick={()=>{library=false;show('style')}}><Icon name="settings" size={14}/><span class="caption">Settings</span></button>
          <PaneButton id="cartography" label="Cartography"/>
          <button class="btn small" class:primary={library} title="Cartography library" aria-expanded={library} disabled={drafting} onclick={openLibrary}><Icon name="library" size={14}/><span class="caption">Library</span></button>
        {/if}
      </div>
    </header>
    <div class="map-body">
    <div class="workspace">
    {#if app.paintings&&map.image}<SceneryBackdrop picture={sceneryPicture('valley')} x={view.x} y={view.y}/>
    {:else}<MapBackdrop {picture} x={view.x} y={view.y}/>{/if}
    {#if !map.image}
      <div class="empty">
        <h2 class="display">Choose a map picture</h2>
        <p>Any picture works: a hand-drawn region, a city plan, a dungeon. Videos and GIFs play in a loop.</p>
        <button class="btn primary" onclick={changeImage}><Icon name="image-plus" size={14} /> Choose picture</button>
      </div>
    {:else}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="stage" class:arriving={!!via?.length}
        onpointerdowncapture={()=>cancelPan?.()} oncontextmenu={quickPin} ondragover={e=>e.preventDefault()} ondrop={drop} class:editing={adding||!!drawing||!!placing||posting||!!brush||writing} onpointerleave={()=>brushAt=undefined} class:unlocked bind:this={el} onwheel={e=>wheel(e)} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onlostpointercapture={up} ondblclick={dbl}>
        <!-- Moving the map only slides this finished picture. Zooming is what draws it again. -->
        <div class="glide" style:transform={`translate(${onPixel(view.x)}px, ${onPixel(view.y)}px)`}>
        <div class="layer" data-wash={look.wash} style:--unit={1/zoom+'px'} style:transform={`scale(${zoom})`}>
          <img src={mapStill(map.image)} crossorigin={isMoving(map.image)?'anonymous':undefined} alt={map.name} onload={onImg} draggable="false" />
          {#if isMoving(map.image)&&nat.w}<div class="film"><MovingMap image={map.image} playing={readTable(app.settings.vttV1).moveHere}/></div>{/if}
          {#if nat.w}
            {#if map.data.grid}
              <div class="overlay" style:transform={`scale(${1/zoom})`}><MapGrid w={nat.w*zoom} h={nat.h*zoom} {cell} grid={map.data.grid}/></div>
            {/if}
            <svg class="regions" width={nat.w} height={nat.h} aria-hidden="true">
              {#each regions as region (region.id)}
                {@const shape=region.points.map(p=>p.x*nat.w+','+p.y*nat.h).join(' ')}
                <!-- A band of colour just inside the border, as on a printed atlas. -->
                <clipPath id={'area-'+region.id}><polygon points={shape}/></clipPath>
                <polygon points={shape} clip-path={'url(#area-'+region.id+')'} fill="none" stroke={region.color} stroke-opacity={Math.min(.6,look.tint/100+.22)} stroke-width={22*fine} stroke-linejoin="round"/>
                <polygon points={shape} fill={region.color} fill-opacity={look.tint/100}
                  stroke={region.color} stroke-width={2.5*fine} stroke-dasharray={region.dashed?8/zoom+' '+4/zoom:undefined} stroke-linejoin="round"/>
              {/each}
              {#if territory&&draft.length>1}
                <polygon points={draft.map(p=>p.x*nat.w+','+p.y*nat.h).join(' ')} fill={territory.color} fill-opacity={look.tint/100} stroke={territory.color}
                  stroke-width={3/zoom} stroke-dasharray={territory.dashed?8/zoom+' '+4/zoom:undefined} stroke-linejoin="round"/>
              {/if}
              {#if footprints&&!map.data.hideTrail&&!drawing}
                <path class="trail-hit" d={footprints} stroke-width={22/zoom}/>
              {/if}
              {#if trek&&showJourneyLine&&!drawing}
                <!-- Only for the pointer: the line itself is drawn above, with the routes. -->
                <path class="trek-hit" d={curve(trek.points.map(p=>({x:p.x*nat.w,y:p.y*nat.h})))} stroke-width={Math.max(9*fine,14/zoom)}/>
              {/if}
              {#if rings>14&&standing&&!drawing}
                {#each [1,2,3] as n}
                  <circle class="ring" cx={standing.x*nat.w} cy={standing.y*nat.h} r={rings*n/zoom} stroke-width={5/zoom}/>
                  <circle class="ring ink" cx={standing.x*nat.w} cy={standing.y*nat.h} r={rings*n/zoom} stroke-width={2/zoom} stroke-dasharray={n===1?undefined:6/zoom+' '+5/zoom}/>
                {/each}
              {/if}
            </svg>
            {#if rings>14&&standing&&!drawing}
              {#each [1,2,3] as n}
                <span class="tag" style:left={standing.x*nat.w+'px'} style:top={standing.y*nat.h+rings*n/zoom+'px'} style:transform={'translate(-50%,-50%) scale('+1/zoom+')'}>{n===1?'1 day':n+' days'}</span>
              {/each}
            {/if}
            {#if map.data.mist?.on}<MapMist dabs={map.data.mist.dabs} {aspect} {tone}/>{/if}
            {#if map.data.light}
              <div class="light" data-light={map.data.light} style:--lx={standing?standing.x*100+'%':'-50%'} style:--ly={standing?standing.y*100+'%':'-50%'} style:--lr={nat.w*.1+'px'}></div>
            {/if}
            {#each areaNames as {region,x,y,size} (region.id)}
              {@const owner=app.pageById.get(region.owner??'')}
              <span class="area-name" style:left={x/zoom+'px'} style:top={y/zoom+'px'} style:font-size={size+'px'} style:transform={'translate(-50%,-50%) scale('+1/zoom+')'}>
                {region.name}{#if owner&&owner.title!==region.name}<small>{owner.title}</small>{/if}{#if region.danger&&region.danger!=='normal'}<small class="danger" data-danger={region.danger}>{dangers[region.danger].name}</small>{/if}
              </span>
            {/each}
            {#each words as t (t.id)}
              <button class="word" class:on={t.id===wordId} class:secret={t.secret} data-word={t.id} style:left={t.x*nat.w+'px'} style:top={t.y*nat.h+'px'} style:font-size={textSizes[t.size??'medium']*nat.w+'px'}
                style:color={t.color??textInk} style:--edge={textEdge(t.color)} style:transform={'translate(-50%,-50%) rotate('+(t.turn??0)+'deg)'} style:pointer-events={drawing||brush||placing||posting||adding||writing?'none':undefined}
                onpointerdown={e=>down(e,t)} onclick={e=>{e.stopPropagation();if(movedPin&&e.detail){movedPin=false;return}pickWord(t.id)}}>{t.text||'Your text'}</button>
            {/each}
            <svg class="tracks" width={nat.w} height={nat.h} aria-hidden="true">
              {#each [...drawn.map(r=>r.points),...(drawing==='territory'?[]:[draft])] as path}
                {@const at=path.map(p=>({x:p.x*nat.w,y:p.y*nat.h}))}
                {@const line=ruler&&path===draft?'M'+at.map(p=>p.x+' '+p.y).join(' L'):curve(at)}
                {#if path.length>1}
                  <path d={line} fill="none" stroke="var(--chart-paper)" stroke-opacity=".78" stroke-width={6.5*fine} stroke-linecap="round" stroke-linejoin="round"/>
                  <path d={line} fill="none" stroke="var(--route-ink)" stroke-width={3*fine}
                    stroke-linecap="round" stroke-dasharray={path===draft&&ruler||look.line==='solid'?undefined:look.line==='dotted'?0.3*fine+' '+7*fine:9*fine+' '+6*fine} stroke-linejoin="round"/>
                {/if}
                {#if !ruler||path!==draft}
                  {#each path as p,i}
                    {#if i&&p.rough}<path d={curve(at,i-1)} fill="none" stroke="var(--brass)" stroke-opacity=".55" stroke-width={10/zoom} stroke-linecap="round"/>{/if}
                  {/each}
                {/if}
                {#each path as p,i}
                  {#if path===draft||!p.pin}<circle cx={p.x*nat.w} cy={p.y*nat.h} r={(i===0||i===path.length-1?5.5:path===draft?3:0)/zoom} fill="var(--route-ink)" stroke="var(--chart-paper)" stroke-width={(path===draft||i===0||i===path.length-1?2:0)/zoom}/>{/if}
                {/each}
              {/each}
              {#if footprints&&!map.data.hideTrail&&!drawing}
                <path d={footprints} fill="none" stroke="var(--chart-paper)" stroke-opacity=".7" stroke-width={6*fine} stroke-linecap="round" stroke-dasharray={'0 '+9*fine}/>
                <path d={footprints} fill="none" stroke="var(--chart-ink)" stroke-width={3.4*fine} stroke-linecap="round" stroke-dasharray={'0 '+9*fine}/>
              {/if}
              {#if trek&&showJourneyLine&&!drawing}
                {@const way=curve(trek.points.map(p=>({x:p.x*nat.w,y:p.y*nat.h})))}
                <path d={way} fill="none" stroke="var(--route-ink)" stroke-opacity=".45" stroke-width={9*fine} stroke-linecap="round" stroke-linejoin="round"/>
              {/if}
              {#if brush&&brushAt}
                <circle fill="none" stroke="var(--binding)" stroke-opacity=".75" cx={brushAt.x*nat.w} cy={brushAt.y*nat.h} r={brushSize*nat.w} stroke-width={4/zoom}/>
                <circle class="brush" vector-effect="non-scaling-stroke" class:cover={brush==='cover'} cx={brushAt.x*nat.w} cy={brushAt.y*nat.h} r={brushSize*nat.w} stroke-width="2"/>
              {/if}
              {#if labels&&!drawing}
                {#each roads as road (road.id)}
                  {#if road.text}
                    <path id={'road-'+road.id} d={road.path} fill="none"/>
                    <text class="road-name" font-size={13.5/zoom} stroke-width={4/zoom} dy={-14/zoom}><textPath href={'#road-'+road.id} startOffset={road.spot*100+'%'} text-anchor="middle">{road.text}</textPath></text>
                  {/if}
                {/each}
              {/if}
            </svg>
            {#if zoom>whole*.8}
              {#each nights as c (c.key)}
                <span class="camp" title={'End of day '+c.day} style:left={c.x*nat.w+'px'} style:top={c.y*nat.h+'px'} style:transform={'translate(-50%,-50%) scale('+1/zoom+')'}>{c.day}</span>
              {/each}
            {/if}
            {#if trek&&!drawing}
              {#each trek.days as day (day.day)}
                {#if day.night}<button class="fire" class:trouble={!!day.night.text||!!day.road?.text} title={'Camp on night '+day.day+(day.night.text?': '+day.night.text:'')} style:left={day.x*nat.w+'px'} style:top={day.y*nat.h+'px'}
                  style:transform={'translate(-50%,-50%) scale('+Math.max(.6,pinning)/zoom+')'} onclick={()=>{ready();panel='journey'}}><Icon name="flame-kindling" size={14}/></button>{/if}
              {/each}
            {/if}
            {#if found}<span class="found-spot" style:left={found.x*nat.w+'px'} style:top={found.y*nat.h+'px'} style:transform={'translate(-50%,-50%) scale('+1/zoom+')'}></span>{/if}
            {#if ruler&&measured}
              <span class="tag big" style:left={(draft[0].x+draft[1].x)*nat.w/2+'px'} style:top={(draft[0].y+draft[1].y)*nat.h/2+'px'}
                style:transform={'translate(-50%,-50%) scale('+1/zoom+')'}>{measured}{#if measuring&&map.data.scale}<small>{brief(journey(draft,aspect,map.data.scale))} on foot</small>{/if}</span>
            {/if}
            {#each markers as pin (pin.id)}
              {@const small=minor(pin)}
              {@const shape=shapeOf(pin)}
              {@const title=nameOf(pin)}
              {@const more=crowd.get(pin.id)?.length??0}
              <button
                class="pin" class:quiet={quiet(pin)} class:small class:secret={pin.secret} class:rumour={pin.rumour&&!pin.secret} data-shape={shape} data-side={readable.get(pin.id)} data-pin={pin.id}
                style:--name-size={small?dotName+'px':undefined}
                style:--size={(shape==='dot'&&!small?markerSize(pin)*.55:markerSize(pin))+'px'} aria-label={(title||'Unnamed place')+(more?', and '+more+' more close by':'')}
                onpointerenter={()=>hoverId=pin.id} onpointerleave={()=>hoverId=''}
                onfocus={()=>hoverId=pin.id} onblur={()=>hoverId=''}
                class:targeted={carry?.pin?.id===pin.id} class:sel={sel === pin.id}
                class:nested={!!pin.map&&!small}
                style:left={`${pin.x * nat.w}px`}
                style:top={`${pin.y * nat.h}px`}
                style:--pc={colorOf(pin)}
                style:transform={`scale(${1 / zoom})`}
                onpointerdown={e=>{if(!drawing&&!brush)down(e,pin)}}
                onclick={(e) => {if(more&&!title&&!pin.map)spread(pin);else pinClick(e, pin)}}
                oncontextmenu={quickPin}
                data-ink={inkOn(colorOf(pin))}
              >
                <span class="seal">{#if shape!=='dot'}<Icon name={symbolOf(pin)} size={Math.round(markerSize(pin)*.5)}/>{/if}</span>
                {#if labels&&title}<span class="pl">{title}</span>{/if}
                {#if more}<!-- svelte-ignore a11y_click_events_have_key_events --><span class="crowd" title={more+' more here. Click to zoom in.'} onclick={e=>{e.stopPropagation();spread(pin)}}>+{more}</span>{/if}
                {#if hoverId===pin.id&&look.previews&&!editing&&!busyTool&&!drawing&&!placing&&!sel&&!unlocked&&!carry&&!panel&&!shelf}
                  {@const page=pageOf(pin)}
                  {#if page?.banner||page?.summary?.trim()}
                    <PinPreview picture={page.banner?app.asset(page.banner):''} summary={page.summary?.trim()??''}
                      x={view.x+pin.x*nat.w*zoom} y={view.y+pin.y*nat.h*zoom} {size} marker={markerSize(pin)}/>
                  {/if}
                {/if}
              </button>
            {/each}
            {#if posting&&ghost}<span class="party-mark ghost" style:left={ghost.x*nat.w+'px'} style:top={ghost.y*nat.h+'px'} style:transform={`scale(${1/zoom}) translateY(${-previewLift}px)`}><PartyPin size={partySize}/></span>{/if}
            {#if (standing||carry?.moved||asking)&&!drawing}
              {@const lifted=carry?.moved?carry:asking}
              {@const at=lifted??standing!}
              {@const way=(carriedWay??askWay)?.points}
              {#if lifted&&way}
                <svg class="regions" width={nat.w} height={nat.h} aria-hidden="true"><path class="trek" d={curve(way.map(p=>({x:p.x*nat.w,y:p.y*nat.h})))} stroke-width={5/zoom} stroke-dasharray={'0 '+10/zoom}/></svg>
              {/if}
              <button class="party-mark" class:lifted={carry?.moved} aria-label={'The party'+(standing?.pin?' at '+nameOf(standing.pin):'')} title={carry||asking?undefined:'Drag to move the party. Hold Alt to ignore nearby places.'}
                style:left={at.x*nat.w+'px'} style:top={at.y*nat.h+'px'}
                style:transform={`scale(${1/zoom}) translateY(${lifted?-previewLift:-partyLift}px)`}
                onpointerdown={e=>lift(e)} onpointermove={haul} onpointerup={settle} onpointercancel={settle} onlostpointercapture={settle}
                onclick={e=>{e.stopPropagation();if(carried){carried=false;return}partyMenu(e)}}
                oncontextmenu={partyMenu}>
                <PartyPin size={partySize}/>
                {#if carry?.moved}<span class="haul">{carry.pin?nameOf(carry.pin):carriedFar?.far??'Here'}{#if carriedFar}<small>{carry.pin?carriedFar.far+' · ':''}{carriedFar.time}</small>{/if}</span>{/if}
              </button>
            {/if}
            {#if drawing==='territory'&&draft.length>2}
              {#each draft as p,i}
                {@const next=draft[(i+1)%draft.length]}
                {@const x=(p.x+next.x)/2}
                {@const y=(p.y+next.y)/2}
                {#if Math.hypot((next.x-p.x)*nat.w,(next.y-p.y)*nat.h)*zoom>52}
                  <button class="midpoint" title={'Insert corner after '+(i+1)} style:left={x*nat.w+'px'} style:top={y*nat.h+'px'}
                    style:transform={'translate(-50%,-50%) scale('+1/zoom+')'} onclick={()=>draft.splice(i+1,0,{x,y})}>+</button>
                {/if}
              {/each}
            {/if}
            {#each draft as p,i}
              <button class="handle" title={'Drag point '+(i+1)+' or click to remove'}
                style:left={p.x*nat.w+'px'} style:top={p.y*nat.h+'px'}
                style:transform={'translate(-50%,-50%) scale('+1/zoom+')'}
                onpointerdown={e=>down(e,p)} onclick={e=>{if(!movedPin||!e.detail)draft.splice(i,1);movedPin=false}}></button>
            {/each}
          {/if}
        </div>
        </div>
      </div>

      {#if compact&&drawing}
        <div class="draw-mini float">
          <button class="btn small" onclick={()=>compact=false}>Show tools</button>
          <strong>{drawing==='territory'?draft.length+' corners':describe(draft,aspect,map.data.scale)}</strong>
          <button class="btn small ghost" disabled={!draft.length} onclick={()=>draft.pop()}>Last point</button>
        </div>
      {:else if drawing==='territory'&&territory}
        <section class="card float side territories" aria-label="Draw territory">
          <div class="section-head">
            <h3 class="display">{map.data.territories?.some(t=>t.id===territory!.id)?'Edit territory':'New territory'}</h3>
            <button class="btn icon small ghost hide-tools" title="Minimise drawing tools" onclick={()=>compact=true}><Icon name="minus" size={15}/></button>
            <button class="btn icon small ghost" title="Cancel drawing" onclick={()=>begin()}><Icon name="x" size={15}/></button>
          </div>
          <input class="input" placeholder="Territory name" bind:value={territory.name}/>
          <label>Overlay
            <select class="input" aria-label="Territory overlay" bind:value={territory.overlay}>
              <option value={undefined}>Automatic</option>
              {#each territoryOverlays as o}<option value={o.id}>{o.name}</option>{/each}
            </select>
          </label>
          <label>Controlled by
            <select class="input" aria-label="Controlled by" bind:value={territory.owner}>
              <option value={undefined}>No faction</option>
              {#each factions as f (f.id)}<option value={f.id}>{f.title}</option>{/each}
            </select>
          </label>
          <div class="sw">
            {#each inks as [name,color]}
              <button class="s" title={name} aria-pressed={color===territory.color} style:background={color} class:on={color===territory.color} onclick={()=>{if(territory)territory.color=color}}></button>
            {/each}
          </div>
          <label class="check"><input type="checkbox" bind:checked={territory.dashed}/>Disputed border</label>
          <label class="check"><input type="checkbox" bind:checked={territory.secret}/>Keep from players</label>
          <label class="line">Show it<select class="input" aria-label="Show it" bind:value={territory.range}><option value={undefined}>At every zoom</option>{#each Object.entries(ranges) as [key,name]}<option value={key}>{name}</option>{/each}</select></label>
          <label>Danger
            <select class="input" aria-label="Danger" bind:value={territory.danger}>
              <option value={undefined}>Normal, encounter on 18 or higher</option>
              {#each Object.entries(dangers).filter(([k])=>k!=='normal') as [key,v]}<option value={key}>{v.name}, encounter on {v.need===20?'a 20':v.need+' or higher'}</option>{/each}
            </select>
          </label>
          <label>Encounters come from
            <select class="input" aria-label="Encounters come from" bind:value={territory.encounters}>
              <option value={undefined}>Road by day, wilds by night</option>
              {#each tables.lands as name}<option value={name}>{name}</option>{/each}
              {#if tables.own.length}<optgroup label="Your tables">{#each tables.own as t (t.key)}<option value={t.key}>{t.name}</option>{/each}</optgroup>{/if}
            </select>
          </label>
          <label>Weather
            <select class="input" aria-label="Weather" bind:value={territory.climate}>
              <option value={undefined}>By season</option>
              {#each climates(catalog) as name}<option value={name}>{name}</option>{/each}
            </select>
          </label>
          <label>Food to forage
            <select class="input" aria-label="Food to forage" bind:value={territory.food}>
              <option value={undefined}>Plenty, found on 10 or higher</option>
              {#each Object.entries(larder).filter(([k])=>k!=='plenty') as [key,v]}<option value={key}>{v.name}, found on {v.need} or higher</option>{/each}
            </select>
          </label>
          <p>Click around the boundary. Drag a corner to move it or click to remove it.</p>
          {#if draft.length>=3&&!valid}<p role="alert">Make a closed area without crossing the border.</p>{/if}
          <div class="row">
            <button class="btn small" disabled={!draft.length} onclick={()=>draft.pop()}>Last point</button>
            <button class="btn primary small" disabled={!valid} onclick={saveBorder}>Save territory</button>
          </div>
        </section>
      {:else if drawing==='route'||drawing==='scale'}
        <section class="card float side routes" aria-label={drawing==='scale'?'Map scale':'Route'}>
          <div class="section-head">
            <h3 class="display">{drawing==='scale'?'Map scale':routeId?'Edit route':'New route'}</h3>
            <button class="btn icon small ghost hide-tools" title="Minimise drawing tools" onclick={()=>compact=true}><Icon name="minus" size={15}/></button>
            <button class="btn icon small ghost" title="Cancel" onclick={()=>adjusting?finishScale():begin()}><Icon name="x" size={15}/></button>
          </div>
          {#if drawing==='scale'}
            <p>Drag a line or click two places. Enter the distance between them.</p>
            <div class="row">
              <input class="input" aria-label="Known distance" type="number" min=".001" step="any" bind:value={known}/>
              <select class="input" aria-label="Distance unit" bind:value={unit}>
                {#each ['mi','km','ft','m'] as u}<option value={u}>{u}</option>{/each}
              </select>
            </div>
            <strong>{measured||draft.length+' of 2 points'}</strong>
          {:else}
            <input class="input" placeholder="Route name" bind:value={routeName}/>
            <label class="check"><input type="checkbox" bind:checked={tradeRoute}/>Trade route</label>
            <p>Click the map or a place for each stop. Stops on a place move with it. Drag a point to adjust it or click to remove it.</p>
            <div class="estimate">
              <strong>{describe(draft,aspect,map.data.scale)}</strong>
              {#if map.data.scale}
                <span>{journey(draft,aspect,map.data.scale,pace)}</span>
              {:else}<small>Set a scale to estimate time.</small>{/if}
            </div>
            <div class="pace">
              <label>Speed ({pace.unit}/hr)<input class="input" aria-label="Travel speed" type="number" min=".001" step="any" bind:value={pace.speed}/></label>
              <label>Hours per day<input class="input" type="number" min="1" max="24" bind:value={pace.hours}/></label>
            </div>
            {#if draft.length>1}
              <label class="check"><input type="checkbox" checked={allRough(draft)} indeterminate={!allRough(draft)&&draft.slice(1).some(p=>p.rough)}
                onchange={e=>{for(const p of draft.slice(1))p.rough=e.currentTarget.checked}}/>Difficult terrain throughout, half speed</label>
              {#if draft.length>2}
                <div class="stretches">
                  {#each draft.slice(1) as p,i}
                    <label class="check"><input type="checkbox" checked={!!p.rough} onchange={e=>p.rough=e.currentTarget.checked}/>
                      {stopName(draft[i],i)} to {stopName(p,i+1)}<small>{map.data.scale?describe([draft[i],p],aspect,map.data.scale):''}</small></label>
                  {/each}
                </div>
              {/if}
            {/if}
            <label class="line">Show it<select class="input" aria-label="Show it" bind:value={routeRange}><option value={undefined}>At every zoom</option>{#each Object.entries(ranges) as [key,name]}<option value={key}>{name}</option>{/each}</select></label>
            {#if !validPace(pace)}<p role="alert">Enter a positive speed and 1–24 whole hours.</p>{/if}
          {/if}
          <div class="row">
            <button class="btn small" disabled={!draft.length} onclick={()=>draft.pop()}>Last point</button>
            <button class="btn primary small" disabled={drawing==='scale'?!calibration:draft.length<2||!validPace(pace)} onclick={commit}>{drawing==='scale'?'Save scale':'Save route'}</button>
          </div>
        </section>
      {:else if panel==='style'}
        <section class="card float side settings" aria-label="Map settings">
          <div class="section-head"><h3 class="display">Map settings</h3>
            <button class="btn icon small ghost" title="Close map settings" onclick={()=>panel=''}><Icon name="x" size={16}/></button>
          </div>
          <div class="section-head">Place names<Switch label="Place names" on={labels} change={on=>{labels=on;touch()}}/></div>
          <div class="section-head">Light
            <select class="input" aria-label="Light" value={map.data.light??''} onchange={e=>{map!.data.light=e.currentTarget.value==='dusk'?'dusk':e.currentTarget.value==='night'?'night':undefined;touch()}}>
              <option value="">Day</option><option value="dusk">Dusk</option><option value="night">Night</option>
            </select>
          </div>
          <div class="section-head">Map scale
            <button class="btn small ghost" title="Set map scale" onclick={()=>{ready();panel='';begin('scale')}}>{map.data.scale?Number(map.data.scale.perWidth.toPrecision(4))+' '+map.data.scale.unit+' wide':'Set scale'} <Icon name="pencil" size={13}/></button>
          </div>
          <span class="label">Grid</span>
          <MapGridOptions bind:data={map.data} {touch}/>
          <span class="label">Map details</span>
          <button class="btn small" onclick={changeImage}><Icon name="image-plus" size={14}/>Change picture</button>
          <label>Category<input class="input" aria-label="Map category" placeholder="Choose or type a category" list="map-categories" bind:value={map.data.category} oninput={touch}/></label>
          <datalist id="map-categories">{#each categories as c}<option value={c}></option>{/each}</datalist>
          <label>Caption<input class="input" placeholder="A short description for the atlas" maxlength="160" bind:value={map.data.caption} oninput={touch}/></label>
          <div class="section-head">
            <span class="label">Appearance</span>
            <button class="btn small ghost" disabled={!Object.keys(chosen(map.data.look,true)).some(k=>k!=='v')} onclick={()=>{map!.data.look=undefined;touch()}}>Use campaign style</button>
          </div>
          <MapAppearance value={look} change={patch=>{map!.data.look={...chosen(map!.data.look,true),...patch,v:2};touch()}}/>
        </section>
      {:else if panel==='contents'&&!word}
        <div class="card float side">
          <MapContents bind:data={map.data} {aspect} selected={sel} {nameOf} colourOf={colorOf} {pinMenu} {locate} {touch}
            kindOf={pin=>pageOf(pin)?.subtype||(pin.map?'Map':'')} ownerOf={t=>app.pageById.get(t.owner??'')?.title??''}
            word={locateWord} travel={r=>startJourney(r.name,r.points,r.pace)} addText={()=>{moveMode();writing=true}}
            place={()=>{moveMode();adding=true}} route={plan} territory={outline} close={()=>panel=''}/>
        </div>
      {:else if panel==='journey'&&trek&&!word}
        <div class="card float side">
          <MapJourney journey={trek} {aspect} scale={map.data.scale} bind:speed {kit} {setKit} crew={crew.map(p=>p.title)} busy={travelling} name={pin=>{const p=map!.data.pins.find(v=>v.id===pin);return p?nameOf(p):''}}
            travel={travelDay} back={backDay} again={rollDay} end={endJourney} close={()=>panel=''}/>
        </div>
      {/if}

      {#if selected&&!drawing}
        {@const pg = pageOf(selected)}
        {@const t = pg ? app.typeById.get(pg.type_id) : undefined}
        <div class="card float place" class:docked={!cardSpot} bind:offsetHeight={cardHeight} style:left={cardSpot&&cardSpot.left+'px'} style:top={cardSpot&&cardSpot.top+'px'}>
          <div class="corner">
            {#if !editing}<button title="Edit place" onclick={()=>editing=true}><Icon name="pencil" size={14}/></button>{/if}
            <button title="Close place" onclick={()=>{sel=null;editing=false}}><Icon name="x" size={15}/></button>
          </div>
          {#if editing}
            <h3 class="display">Place details</h3>
            {#key selected.id}
              {@const target=selected}
              <PinLink pin={target} page={pg} finish={()=>editing=false} rename={value=>{target.label=value;touch()}} attach={p=>attach(target,p)}/>
            {/key}
            <div class="sight">
              <span class="cap">Players see</span>
              <div class="views" role="group" aria-label="Players see">
                {#each [['all','The place'],['rumour','Only a “?”'],['none','Nothing']] as [key,name]}
                  <button type="button" aria-pressed={sightOf(selected)===key} onclick={()=>setSight(selected!,key as 'all')}>
                    <span class="view" aria-hidden="true">
                      {#if peek}<img src={peek.src} alt="" draggable="false" style:width={peek.width} style:height={peek.height} style:left={peek.left} style:top={peek.top}/>{/if}
                      {#if key==='all'}<i style:background={colorOf(selected)}></i><b>{nameOf(selected)||'Name'}</b>
                      {:else if key==='rumour'}<b class="unknown">?</b>{/if}
                    </span>{name}
                  </button>
                {/each}
              </div>
              <small>{sightOf(selected)==='none'?'Only you see this place.':sightOf(selected)==='rumour'?'Players know something is here, but not what it is.':'Players see the marker and its name.'}</small>
            </div>
            <details class="nested marker"><summary><span class="mini" style:background={colorOf(selected)} data-ink={inkOn(colorOf(selected))}><Icon name={symbolOf(selected)} size={13}/></span>Marker<em>Icon, colour and shape</em><Icon name="chevron-down" size={14}/></summary>
              <span class="cap">Icon</span>
              <div class="marks">
                <button class="auto" class:on={!selected.symbol} title="Choose the icon from the note" onclick={()=>{selected!.symbol=undefined;touch()}}>Auto</button>
                {#each marks as symbol}
                  <button class:on={symbol===selected.symbol} title={symbol.replaceAll('-',' ')} onclick={()=>{selected.symbol=symbol;touch()}}><Icon name={symbol} size={16}/></button>
                {/each}
              </div>
              <span class="cap">Colour</span>
              <div class="sw">
                <button class="auto" class:on={!selected.color} title="Choose the colour from the note" onclick={()=>{selected!.color=undefined;touch()}}>Auto</button>
                {#each SWATCHES.slice(1) as c}
                  <button class="s" class:on={selected.color===c} style:background={c} title={inks.find(i=>i[1]===c)?.[0]??'Ink'} onclick={() => ((selected.color = c), touch())}></button>
                {/each}
                <input type="color" aria-label="Another colour" title="Another colour" value={colorOf(selected).startsWith('#')?colorOf(selected):inks[0][1]} onchange={e=>{selected!.color=e.currentTarget.value;touch()}}/>
              </div>
              <span class="cap">Shape</span>
              <div class="forms" role="group" aria-label="Shape">
                {#each [[undefined,'Auto'],['seal','Round'],['drop','Drop'],['shield','Shield'],['dot','Dot']] as [key,name]}
                  <button type="button" aria-pressed={selected.shape===key} title={key?undefined:'The same as the rest of the map'} onclick={()=>{selected!.shape=key as MapPin['shape'];touch()}}>{#if key}<i class={key}></i>{/if}{name}</button>
                {/each}
              </div>
              <label class="line">Show the name<select class="input" aria-label="Show the name" bind:value={selected.nameMode} onchange={touch}>
                <option value={undefined}>Same as the map</option><option value="always">Always</option><option value="hover">When pointed at</option>
              </select></label>
              <label class="line">Show the marker<select class="input" aria-label="Show the marker" bind:value={selected.range} onchange={touch}><option value={undefined}>At every zoom</option>{#each Object.entries(ranges) as [key,name]}<option value={key}>{name}</option>{/each}</select></label>
              <label class="line">Group<input class="input" list="pin-layers" maxlength="64" placeholder="For example, Trade" bind:value={selected.layer} oninput={touch}/></label>
              <datalist id="pin-layers">{#each layers as [key]}<option value={key}></option>{/each}</datalist>
              <small>Show or hide a whole group under Contents.</small>
            </details>
            <details class="nested">
              <summary><Icon name="map" size={15}/>Map inside<em>{child?.name||'None'}</em><Icon name="chevron-down" size={14}/></summary>
              <small>Another map that opens from this place, such as the streets of a town.</small>
              <select class="input" aria-label="Map inside" bind:value={selected.map} onchange={touch}>
                <option value={undefined}>None</option>
                {#each all.filter(m=>!blocked.has(m.id)||m.id===selected?.map) as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
              </select>
              {#if !child}<button class="btn small" disabled={creating} onclick={()=>createInside(selected!)}><Icon name="image-plus" size={14}/>Add a new map</button>{/if}
            </details>
            {#if app.moduleOn('vtt')}
              {@const linked=battlesOf(selected)}
              {@const more=(battlemaps??[]).filter(m=>!linked.includes(m))}
              <details class="nested battles">
                <summary><Icon name="swords" size={15}/>Battlemaps<em>{linked.length>1?linked.length+' linked':linked[0]?.name??'None'}</em><Icon name="chevron-down" size={14}/></summary>
                <small>Maps for fights here. They open in the VTT.</small>
                {#each linked as b (b.id)}
                  <div class="line"><span>{b.name}</span><button class="btn icon small ghost" title={'Unlink '+b.name} onclick={()=>setBattles(selected!,linked.filter(m=>m!==b).map(m=>m.id))}><Icon name="x" size={14}/></button></div>
                {/each}
                {#if more.length}
                  <select class="input" aria-label="Add a battlemap" value="" onchange={e=>{setBattles(selected!,[...linked.map(m=>m.id),e.currentTarget.value]);e.currentTarget.value=''}}>
                    <option value="" disabled>Add a battlemap…</option>
                    {#each more as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
                  </select>
                {:else if battlemaps&&!linked.length}<small>You have no battlemaps yet. Add one in the VTT first.</small>{/if}
              </details>
            {/if}

            <div class="row actions">
              <button class="btn small primary" onclick={() => editing=false}>Done</button>
              <button class="btn small ghost danger" onclick={() => removePin(selected.id)}><Icon name="trash-2" size={13}/>Remove from map</button>
            </div>
          {:else}
            <div class="card-head"><PlaceHead kind={(pg?.subtype||t?.name||'Place')+(selected.secret?' · Hidden from players':selected.rumour?' · Players see “?”':'')} title={nameOf(selected)||'Unnamed place'} icon={symbolOf(selected)}
              colour={colorOf(selected)} picture={pg?.banner?app.asset(pg.banner):''}/></div>
            {#if pg?.summary}<p class="sum">{pg.summary}</p>{/if}
            {#if facts.length}
              <dl class="ledger">{#each facts as f}<div><dt>{f.label}</dt><dd>{f.value}</dd></div>{/each}</dl>
            {/if}
            {#if standing?.pin?.id===selected.id}
              <p class="party-here"><PartyPin size={24}/><span>The party is here{#if !standing.exact&&spot?.name}<small>{nameNow(spot)}</small>{/if}</span></p>
            {:else if trips.length}
              <div class="trips">
                {#each trips as t}<div><span>{t.label}</span><strong>{t.time}</strong><small>{t.far}</small></div>{/each}
                <small>From the party, walking 8 hours a day</small>
              </div>
            {/if}
            {#if child}
              <button class="portal" title={'Open '+child.name} onclick={()=>travel(child!.id,[...path,id])}>
                {#if child.image}<MapPreview image={child.image} pins={index.find(m=>m.id===child.id)?.pins??[]} party={partyOn(child.id,index.find(m=>m.id===child.id)?.pins??[],index,spot,()=>false)}/>{/if}
                <span class="enter"><span>Go into {child.name}</span><Icon name="chevron-right" size={16}/></span>
              </button>
            {:else if selected.map}
              <small>The linked map is missing. Edit this place to choose another.</small>
            {/if}
            {#each battlesOf(selected) as b (b.id)}
              <button class="btn small battle" title={'Open '+b.name+' in the VTT'} onclick={()=>void openBattle(b.id)}><Icon name="swords" size={14}/><span>{b.name}</span></button>
            {/each}
            {#if pg}
              {#key pg.id}<PlaceLinks {beside} id={pg.id} pins={new Set(placed.keys())} locate={id=>{const pin=placed.get(id);if(pin)locate(pin)}}/>{/key}
            {/if}
            <div class="row">
              {#if pg}<button class="btn small primary" title="Shift or Ctrl click opens it beside the map" onclick={e=>e.shiftKey||e.ctrlKey||e.metaKey?beside(pg.id):leave(pg.id)}>Open page</button>
                <button class="btn small" onclick={()=>beside(pg.id)}>Open beside</button>
              {:else}<button class="btn small primary" onclick={()=>editing=true}>Link a note</button>{/if}
            </div>
          {/if}
        </div>
      {/if}

      {#if word}
        <section class="card float side" aria-label="Text on the map">
          <div class="section-head"><h3 class="display">Text on the map</h3><button class="btn icon small ghost" title="Close" onclick={closeWord}><Icon name="x" size={16}/></button></div>
          {#key word.id}<!-- svelte-ignore a11y_autofocus --><input class="input" aria-label="Text" placeholder="Write a name" autofocus={!word.text} bind:value={word.text} oninput={touch} onkeydown={e=>{if(e.key==='Enter'||e.key==='Escape'){e.stopPropagation();closeWord()}}}/>{/key}
          <label class="line">Size<select class="input" aria-label="Size" value={word.size??'medium'} onchange={e=>{word.size=e.currentTarget.value as TextSize;touch()}}>
            <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option><option value="huge">Huge</option></select></label>
          <label class="line">Tilt<input type="range" min="-90" max="90" step="5" aria-label="Tilt" value={word.turn??0} oninput={e=>{word.turn=e.currentTarget.valueAsNumber||undefined;touch()}}/></label>
          <div class="sw">
            <button class="s" class:on={!word.color} title="Ink" style:background={textInk} onclick={()=>{word.color=undefined;touch()}}></button>
            {#each [['Pale',textPale],...inks] as [name,color]}<button class="s" class:on={word.color===color} title={name} style:background={color} onclick={()=>{word.color=color;touch()}}></button>{/each}
          </div>
          <label class="line">Show it<select class="input" aria-label="Show it" bind:value={word.range} onchange={touch}><option value={undefined}>At every zoom</option>{#each Object.entries(ranges) as [key,name]}<option value={key}>{name}</option>{/each}</select></label>
          <label class="check"><input type="checkbox" checked={!!word.secret} onchange={e=>{word.secret=e.currentTarget.checked||undefined;touch()}}/>Keep from players</label>
          <p>Drag the text to move it.</p>
          <div class="row"><button class="btn small primary" onclick={closeWord}>Done</button>
            <button class="btn small ghost danger" onclick={()=>{map!.data.words=map!.data.words?.filter(t=>t.id!==wordId);wordId='';touch()}}>Remove</button></div>
        </section>
      {/if}

      {#if door}<button class="door float" onclick={door.go}>{door.label}</button>{/if}

      {#if nat.w}
        {#if !placing&&!drafting&&!arriving}
          <ToolRail groups={rail} bind:open={shelf}/>
        {/if}
        <MapControls zoom={step} fit={fitMap} percent={Math.round(view.k/whole*100)}
          canUndo={drawing?!!draft.length:!!past.length} canRedo={!drawing&&!!future.length}
          undo={()=>drawing?draft.pop():restore()} redo={()=>restore(true)}/>
        {#if !arriving}
          {#if measuring}
            <ToolBar icon="ruler" name="Measure" hint={measured||'Drag a line or click two points.'} beside={!!shelf} card={false} done={moveMode}>
              <button class="btn small" onclick={adjust}>{map.data.scale?'Adjust scale':'Set scale'}</button>
              {#if draft.length}<button class="btn small ghost" onclick={()=>draft=[]}>Clear</button>{/if}
            </ToolBar>
          {:else if brush}
            <ToolBar icon="cloud-fog" name={brush==='reveal'?'Reveal':'Hide'} hint="Drag to paint fog." beside={!!shelf} card={false} done={moveMode}
              picks={rail.find(g=>g.id==='fog')?.items?.slice(0,2)}>
              <label>Brush<input type="range" min=".015" max=".16" step=".005" aria-label="Brush size" bind:value={brushSize}/></label>
            </ToolBar>
          {:else if activeTool&&!drafting}
            <ToolBar icon={activeTool[0]} name={activeTool[1]} hint={activeTool[2]} beside={!!shelf} card={!!selected} done={moveMode}/>
          {/if}
        {/if}
      {/if}
      <div class="foot">
        {#if found}
          <div class="float finding" role="status">
            <small>{found.kind==='find'?'Something to find':'Encounter'}{found.where?' in '+found.where:''}</small>
            {#if found.name}<strong>{found.name}</strong>{/if}
            <p>{found.text}</p>
            <div class="row"><button class="btn small primary" onclick={()=>rollAt(found!.kind,found!)}>Roll again</button>
              <button class="btn small" title="Players won't see it until you let them" onclick={keepFind}>Mark on the map</button>
              <button class="btn small ghost" onclick={()=>found=undefined}>Close</button></div>
          </div>
        {:else if !arriving&&!placing&&!busyTool&&!drawing&&!unlocked&&!shelf&&!panel&&!selected&&!word}
          <div class="float strip party" aria-label="Party location">
            <button class="party-handle" aria-label={standing?'Find the party':'Place the party'} title="Drag onto the map to move the party" onpointerdown={e=>lift(e,true)} onpointermove={haul} onpointerup={settle} onpointercancel={settle} onlostpointercapture={settle}
              onclick={()=>{if(carried){carried=false;return}if(standing)findParty();else{ready();posting=true}}}><PartyPin size={30}/></button>
            {@render partyPlace()}
            {#if map.data.trail?.length}<button class="btn small ghost" onclick={partyMenu}><Icon name="footprints" size={14}/>Trail</button>{/if}
            {#if trek}<button class="btn small" title={trek.name} onclick={()=>show('journey')}>{trek.days.length?'Day '+trek.days.length:'Journey'}</button>{/if}
            {#if ended&&!trek}<button class="btn small ghost" onclick={restoreJourney}>Put journey back</button>{/if}
            {#if moved}<button class="btn small ghost" title="Put the party back where they were" onclick={undoMove}>Undo</button>{/if}
          </div>
        {/if}
      </div>
      {#if arriving}
        <div class="float ask under" role="status" style:left="50%" style:top={14+'px'}>
          <strong>Where in {nameNow(home)||map.name} is the party now?</strong>
          <div class="row"><small>Click a place or any spot on the map.</small><button class="btn small ghost" onclick={()=>{posting=arriving=false;ghost=undefined}}>Skip</button></div>
        </div>
      {/if}
      {#if asking&&askAt}
        <div class="float ask" class:under={askAt.under} role="dialog" aria-label="Party travel" style:left={askAt.x+'px'} style:top={askAt.y+'px'}>
          <strong>Did the party {home?'go':'travel'} to {nameOf(asking)}?</strong>
          {#if askTrip}<small>{askTrip.time} · {askTrip.far}{askWay?.road?' by road':''}</small>{/if}
          <div class="row"><button class="btn small primary" {@attach (el:HTMLElement)=>el.focus({preventScroll:true})} onclick={arrive}>Yes</button><button class="btn small" onclick={()=>asking=undefined}>No</button>
            {#if standing&&map.data.scale&&!trek&&!home}<button class="btn small ghost" title="Travel there one day at a time, with weather and encounters" onclick={()=>{const pin=asking!,way=askWay;asking=undefined;travelTo(pin,way)}}>Day by day</button>{/if}</div>
        </div>
      {/if}
      {#if look.compass||scaleBar}
      <div class="dock float" class:noCompass={!look.compass} class:aired={tv.open&&!!tv.card}>
        {#if look.compass}<Rose size={40}/>{/if}
        {#if scaleBar}<div class="scale" style:width={scaleBar.pixels+'px'}>{scaleBar.text}<span></span></div>{/if}
      </div>
      {/if}
    {/if}
    </div>
    {#if library}
      <WorldMapLibrary maps={all} current={map} close={()=>library=false} choose={mid=>travel(mid,[])} add={()=>browseMaps(true)} browse={()=>browseMaps()}/>
    {/if}
    </div>
  {/if}
</div>

<style>
  .map-screen{position:relative;height:100%;overflow:hidden;background:var(--bg-app);display:flex;flex-direction:column;container:cartography/inline-size;--bar-height:12px}
  /* Every panel over the map is the same sheet of frosted glass, so the map stays the loudest thing here. */
  .float{background:color-mix(in srgb,var(--bg-raised) 88%,transparent);backdrop-filter:blur(16px) saturate(1.3);
    border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);border-radius:max(8px,var(--radius));box-shadow:0 4px 18px #0003;color:var(--ink)}
  .bar{position:relative;z-index:12;display:flex;align-items:center;gap:8px;padding:6px 15px;border-bottom:1px solid var(--line);color:var(--accent);font-size:13px;background:var(--bg-note)}
  .bar h1{font:600 24px var(--font-display);margin:4px 4px 0 0;color:var(--ink)}
  .trail,.tools{display:flex;align-items:center;gap:6px;min-width:0;white-space:nowrap}
  .tools{flex:none}
  .bar .live{color:var(--accent)}
  .trail{position:relative;flex:1;overflow-x:auto;scrollbar-width:none;padding-left:9px}
  .trail::before{content:'';position:absolute;left:0;top:50%;transform:translateY(-50%);height:15px;border-left:1px solid var(--line-strong)}
  .crumb{min-width:0;max-width:130px;overflow:hidden;text-overflow:ellipsis;font-size:13px;color:var(--ink-2);padding:4px;border-radius:6px}
  .crumb:hover{color:var(--ink);background:color-mix(in srgb,var(--ink) 7%,transparent)}
  .sep{color:var(--ink-3)}
  .name{background:none;border:none;color:var(--ink-2);font:600 15px var(--font-display);min-width:min(90px,100%);flex:1;width:12%;height:26px;padding:1px 4px 0;border-radius:6px;text-overflow:ellipsis}
  .map-body{position:relative;flex:1;min-height:0;display:flex}
  .workspace{container:stage/inline-size;position:relative;flex:1;min-width:0;overflow:hidden}
  @container cartography (max-width:825px){
    .bar,.tools{gap:3px}
    .bar{padding-inline:8px}
    .caption{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden;white-space:nowrap}
  }
  @container cartography (max-width:530px){
    .bar h1{display:none}
    .bar .btn{padding-inline:7px}
    .bar .tools{min-width:0}
  }
  .note-picker{position:absolute;top:calc(100% + 6px);right:0;display:grid;gap:4px;padding:10px;width:min(320px,100%);max-height:55cqh;overflow:auto;background:var(--bg-raised);color:var(--ink)}
  .note-picker div,.note-picker .tool{display:flex;align-items:center;justify-content:space-between;gap:6px}
  .note-picker .tool{text-align:left;white-space:normal;overflow-wrap:anywhere}
  .note-picker small{color:var(--ink-2)}
  .related span{max-width:140px;overflow:hidden;text-overflow:ellipsis}
  .name:focus{outline:1px solid var(--line-strong)}
  .tool{display:flex;align-items:center;gap:5px;font:500 14px var(--font-ui);color:var(--ink);padding:6px 11px;border-radius:6px}
  .tool:hover:not(:disabled){background:color-mix(in srgb,var(--ink) 9%,transparent)}
  .placement{overflow:hidden;text-overflow:ellipsis;color:var(--accent);margin-right:8px}

  .stage{position:absolute;inset:0;cursor:grab;touch-action:none;overflow:hidden}
  .stage.editing{cursor:crosshair}
  @media (prefers-reduced-motion:no-preference){.stage.arriving{animation:arrive .18s cubic-bezier(.2,.7,.2,1)}}
  @keyframes arrive{from{transform:scale(1.04);opacity:.5}}
  .glide{position:absolute;left:0;top:0;will-change:transform}
  .layer{position:absolute;left:0;top:0;transform-origin:0 0}
  .film{position:absolute;inset:0}
  .layer img{display:block;max-width:none;user-select:none;box-shadow:0 calc(var(--unit)*6) calc(var(--unit)*34) #0007}
  .overlay{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none}
  [data-wash=aged]>:is(img,.film){filter:sepia(.5) saturate(.85) contrast(.96)}
  [data-wash=ink]>:is(img,.film){filter:grayscale(1) sepia(.42) contrast(1.12) brightness(1.06)}
  .regions,.tracks{position:absolute;inset:0;pointer-events:none;overflow:visible}

  .pin{position:absolute;width:0;height:0;transform-origin:0 0;cursor:pointer}
  .editing .pin{cursor:crosshair}
  .unlocked .pin{cursor:move}
  .unlocked .pin .seal{outline:2px dashed var(--on-art);outline-offset:2px}
  .pin:is(:hover,:focus-visible,.sel) .seal{outline:3px solid var(--accent);outline-offset:1px}
  /* A place you can go into has a second ring. */
  .pin.nested .seal{box-shadow:0 0 0 2px var(--pc),0 0 0 4px var(--on-art),0 3px 8px #0009}
  .pin.secret .seal{border-style:dashed;opacity:.86}
  .pin.rumour::after{content:'?';position:absolute;left:calc(var(--size)*.28);bottom:calc(var(--size)*.72);width:15px;font:700 11px/15px var(--font-ui);text-align:center;border-radius:50%;background:var(--chart-paper);color:var(--chart-ink)}
  .pin.small .seal{border-width:1.5px}
  /* A small marker still gives the pointer something to hit. */
  .pin.small::before{content:'';position:absolute;left:-11px;top:-11px;width:22px;height:22px}
  .pin.quiet:not(:hover,:focus-visible) .pl{visibility:hidden}
  .pin.sel{z-index:2}
  .pin:hover,.pin:focus-visible{z-index:3}
  .crowd{position:absolute;z-index:1;left:calc(var(--size)*.5 - 5px);bottom:calc(var(--size)*.78);font:650 11px/18px var(--font-ui);min-width:18px;padding:0 5px;text-align:center;border-radius:9px;background:var(--chart-paper);color:var(--chart-ink)}
  .pin.small .crowd{left:5px;bottom:8px}
  .crowd:hover{background:var(--accent);color:var(--accent-ink)}


  .tag,.camp{position:absolute;pointer-events:none;white-space:nowrap;font:600 13px/1.3 var(--font-display);padding:2px 9px;border-radius:99px;background:var(--chart-paper);color:var(--chart-ink)}
  .tag.big{z-index:3;font-size:15px;padding:5px 12px;text-align:center}
  .tag small{display:block;font:12.5px var(--font-ui)}
  .camp{pointer-events:auto;font-size:11px;line-height:17px;min-width:21px;padding:0 4px;text-align:center;border:2px solid var(--route-ink)}
  .ring{fill:none;stroke:var(--chart-paper);stroke-opacity:.45}
  .ring.ink{stroke:var(--chart-ink);stroke-opacity:.95}
  .area-name{position:absolute;pointer-events:none;text-align:center;white-space:nowrap;font:600 17px/1.2 var(--font-display);letter-spacing:.09em;text-transform:uppercase;color:var(--on-art);text-shadow:0 1px 3px var(--binding),1px 0 3px var(--binding),-1px 0 3px var(--binding)}
  .area-name small{display:block;font:500 12px var(--font-ui);text-transform:none;letter-spacing:.02em;margin-top:2px}
  .road-name{font-family:var(--font-ui);font-weight:600;fill:var(--chart-ink);stroke:var(--chart-paper);stroke-linejoin:round;paint-order:stroke;text-rendering:geometricPrecision}
  .light{position:absolute;inset:0;pointer-events:none;mix-blend-mode:multiply}
  .light[data-light=dusk]{background:linear-gradient(200deg,#f2b888,#cba6b6 60%,#a9a6cc)}
  .light[data-light=night]{background:radial-gradient(circle var(--lr) at var(--lx) var(--ly),#fff 0,#ffd9a0 30%,#a08698 68%,#666fa6 100%)}
  .fire{position:absolute;z-index:1;width:24px;height:24px;display:grid;place-items:center;border-radius:50%;background:var(--chart-paper);color:var(--chart-ink);border:2px solid var(--route-ink);cursor:pointer}
  .fire.trouble{background:var(--danger);color:var(--on-art)}
  .word{position:absolute;padding:.1em .25em;white-space:nowrap;font-family:var(--font-display);font-weight:500;line-height:1.15;letter-spacing:.06em;-webkit-text-stroke:.1em var(--edge);paint-order:stroke fill;border-radius:.15em}
  .word.secret{opacity:.62}
  .word.on{cursor:move;outline:calc(var(--unit)*1.5) dashed var(--accent)}
  .unlocked .word{cursor:move}
  .line input[type=range]{accent-color:var(--accent)}
  .found-spot{position:absolute;z-index:2;width:26px;height:26px;border:3px solid var(--accent);border-radius:50%;box-shadow:0 0 0 2px var(--on-art),inset 0 0 0 2px var(--on-art);pointer-events:none}
  .brush{fill:color-mix(in srgb,var(--on-art) 16%,transparent);stroke:var(--on-art)}
  .brush.cover{fill:#0003;stroke-dasharray:6 4}
  .area-name .danger[data-danger=safe]{color:#d6efc8}
  .area-name .danger[data-danger=risky]{color:#ffd98a}
  .area-name .danger[data-danger=deadly]{color:#ffb3a1}
  .handle{position:absolute;z-index:2;width:14px;height:14px;border-radius:50%;background:var(--route-ink);border:2px solid var(--chart-paper);cursor:move}
  .handle:hover{background:var(--accent)}
  .midpoint{position:absolute;z-index:2;width:16px;height:16px;background:var(--chart-paper);color:var(--chart-ink);border-radius:50%;font:600 14px/14px var(--font-ui)}
  .midpoint:hover{background:var(--accent);color:var(--accent-ink)}
  .pin.targeted{z-index:3}
  .pin.targeted .seal{outline:3px solid var(--accent);outline-offset:3px}
  .party-mark{position:absolute;z-index:2;width:0;height:0;transform-origin:0 0;cursor:grab;touch-action:none}
  .party-mark :global(.party-pin){position:absolute;left:0;bottom:0;transform:translate(-50%,2%);filter:drop-shadow(0 2px 3px #0007)}
  .party-mark:focus-visible{outline:none}
  .party-mark:is(:hover,:focus-visible) :global(.party-pin path:nth-of-type(1)){stroke:var(--brass)}
  .party-mark.lifted{cursor:grabbing;z-index:4}.party-mark.lifted .haul{pointer-events:none}
  .party-mark.ghost{pointer-events:none;opacity:.75;z-index:4}
  .party-handle{display:flex;margin:-4px 0 -4px -5px;padding:2px;cursor:grab;touch-action:none;border-radius:var(--radius-sm)}
  .party-handle:hover{background:color-mix(in srgb,var(--accent) 16%,transparent)}
  .party-handle:active{cursor:grabbing}
  .ask{position:absolute;z-index:8;width:max-content;max-width:min(360px,calc(100% - 28px));translate:-50% -100%;display:grid;gap:7px;padding:12px 14px;font:13px var(--font-ui)}
  .ask.under{translate:-50% 0}
  .ask strong{font:600 17px/1.25 var(--font-display);overflow-wrap:anywhere}
  .ask .row{align-items:center}
  .ask small{color:var(--ink-2);font-size:13px}
  .haul{position:absolute;left:14px;top:8px;white-space:nowrap;border-radius:8px;background:var(--chart-paper);color:var(--chart-ink);padding:5px 11px;font:600 14.5px/1.3 var(--font-ui);text-align:left}
  .haul small{display:block;font:13px var(--font-ui)}
  .trek-hit,.trail-hit{fill:none;stroke:transparent;stroke-linecap:round;stroke-linejoin:round;pointer-events:stroke}
  .trek-hit{cursor:pointer}
  .trek{fill:none;stroke:var(--route-ink);stroke-linecap:round}

  .card{--heading-margin:-14px -16px 5px;position:absolute;z-index:6;width:min(320px,calc(100% - 28px));max-height:calc(100% - var(--bar-height) - 68px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;padding:14px 16px;display:flex;flex-direction:column;gap:8px}
  .card>*{flex-shrink:0}
  .card.side{top:var(--bar-height);right:14px}
  .card.place{z-index:7;width:min(340px,calc(100% - 28px));background:color-mix(in srgb,var(--bg-raised) 96%,transparent)}
  .card.docked{top:auto;bottom:64px;left:auto;right:12px;max-width:calc(100% - 84px);max-height:70%}
  .card h3{margin:0;font-size:21px;padding-right:52px;overflow-wrap:anywhere}
  .card .label{margin:0}
  .card-head{margin:-14px -16px 0}
  .corner{position:absolute;z-index:2;top:8px;right:8px;display:flex;gap:4px}
  .corner button{color:var(--ink);background:var(--bg-raised);border-radius:50%;width:27px;height:27px;display:grid;place-items:center}
  .corner button:hover{background:var(--bg-input);color:var(--accent)}
  .section-head,.row,.sw,.line,.check{display:flex;align-items:center;gap:8px}
  .settings .section-head{justify-content:space-between}
  .settings .section-head select{width:52%}
  .section-head h3{flex:1;padding:0}
  .hide-tools{margin-left:auto}
  .row{flex-wrap:wrap;gap:6px;margin-top:4px}
  .line,.check{font:14px var(--font-ui);color:var(--ink)}
  .line{justify-content:space-between}
  .line .input{width:62%;height:31px;padding:0 8px;font-size:13px}
  .check{cursor:pointer}
  .check input{accent-color:var(--accent)}
  .cap{display:block;margin-bottom:6px;font:600 12.5px var(--font-ui);color:var(--ink-2)}
  .sight{padding:2px 0 6px}
  .sight small{display:block;margin-top:7px}
  .views{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .views button{display:grid;gap:6px;padding:4px 4px 7px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);font:500 12px var(--font-ui);text-align:center;color:var(--ink-2)}
  .views button[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent);background:var(--accent-soft);color:var(--ink);font-weight:600}
  .view{position:relative;height:62px;overflow:hidden;display:grid;align-content:center;justify-items:center;gap:3px;border-radius:calc(var(--radius-sm)*.6);background:var(--bg-input)}
  .view img{position:absolute;max-width:none}
  .view i{position:relative;width:11px;height:11px;border-radius:50%;border:2px solid var(--on-art)}
  .view b{position:relative;max-width:92%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 7px;border-radius:99px;font:600 10.5px/1.4 var(--font-display);background:var(--chart-paper);color:var(--chart-ink)}
  .view .unknown{padding:0;width:22px;font-size:14px;line-height:22px}
  .views button:hover,.forms button:hover,.auto:hover{background:var(--accent-soft)}
  .place .nested{padding:0;border-top:1px solid var(--line)}
  .place .nested+.nested{margin-top:-8px}
  .place .nested[open]{padding-bottom:13px}
  .nested>.cap{margin-top:12px}
  .nested>summary+.cap{margin-top:3px}
  .nested>:is(small,.input,.btn,.line){margin-top:9px}
  .place .nested>summary+small{margin-top:-2px}
  .nested>small{display:block;font:12.5px/1.45 var(--font-ui);color:var(--ink-2)}
  .nested>.btn{width:100%}
  .nested>.input{width:100%;height:31px;padding:0 8px;font-size:13px}
  .nested .line{font-size:13px;min-height:31px}
  .nested .line .input{width:56%}
  .mini{flex:none;width:24px;height:24px;display:grid;place-items:center;border-radius:50%;color:var(--on-art)}
  .mini[data-ink=dark]{color:var(--binding)}
  .forms{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
  .forms button,.auto{border:1px solid var(--line-strong);border-radius:var(--radius-sm);font:500 12px var(--font-ui);color:var(--ink-2)}
  .forms button{display:grid;place-items:center;align-content:center;gap:5px;height:46px}
  .forms i{width:14px;height:14px;border:2px solid currentColor;border-radius:50%}
  .forms .drop{border-bottom-left-radius:0;transform:rotate(-45deg)}
  .forms .shield{border-radius:2px 2px 8px 8px}
  .forms .dot{background:currentColor;transform:scale(.56)}
  .forms [aria-pressed=true],.place .auto.on{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
  .battles .line span{min-width:0;overflow-wrap:anywhere}
  .battle{display:flex;align-items:center;gap:7px;width:100%;justify-content:flex-start;text-align:left}
  .battle span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .place .nested summary{display:flex;align-items:center;gap:9px;min-height:42px;cursor:pointer;list-style:none;font:550 13.5px var(--font-ui);color:var(--ink)}
  .place summary:hover{color:var(--accent)}
  .place summary>:global(svg){flex:none}
  .place summary>:global(svg:first-child){width:24px;color:var(--accent)}
  .place summary em{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right;font:400 12.5px var(--font-ui);color:var(--ink-2)}
  .place [open]>summary>:global(svg:last-child){transform:rotate(180deg)}
  .place [open]>summary em{visibility:hidden}
  .actions{justify-content:space-between}
  /* Always in reach, however much is open above it. */
  .place .actions{position:sticky;z-index:1;bottom:-14px;margin:-8px -16px -14px;padding:10px 16px 12px;border-top:1px solid var(--line);background:var(--bg-raised)}
  .actions .primary{min-width:74px}
  .marks{display:grid;grid-template-columns:repeat(9,1fr);gap:2px}
  .marks button{display:grid;place-items:center;height:31px;color:var(--ink);border-radius:var(--radius-sm)}
  .marks .auto{grid-column:span 2;font-size:12px}
  .sw .auto{height:24px;padding:0 9px}
  .marks button:hover{color:var(--accent);background:var(--bg-input)}
  .marks button.on{color:var(--accent-ink);background:var(--accent)}
  .sw{gap:6px}
  .s{width:22px;height:22px;border-radius:50%;border:1px solid var(--line-strong);display:grid;place-items:center;color:var(--ink-3)}
  .s.on{outline:2px solid var(--ink);outline-offset:2px}
  .sw input[type=color]{width:30px;height:22px;padding:0;border:1px solid var(--line-strong);background:none}
  .settings label,.territories label,.pace label{font:13px var(--font-ui);color:var(--ink-2)}
  .settings label .input,.settings>label input,.territories .input,.pace .input{width:100%;margin-block:4px}
  .card p{font:14px/1.45 var(--font-ui);margin:0;color:var(--ink-2)}
  .routes strong{font:600 20px var(--font-display);color:var(--accent)}
  .routes select{width:85px}.routes input{min-width:0}
  .stretches{display:grid;gap:4px;max-height:150px;overflow:auto;padding-left:14px}
  .stretches small{margin-left:auto;color:var(--ink-2);white-space:nowrap}
  .pace{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .estimate{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-block:1px solid var(--line)}
  .estimate span{font:600 15px var(--font-ui);white-space:nowrap}
  .ledger{margin:0;font-size:14px}
  .ledger div{display:flex;justify-content:space-between;gap:12px;padding:3px 0}
  .ledger dt{color:var(--ink-2)}
  .ledger dd{margin:0;text-align:right;overflow-wrap:anywhere}
  .party-here{display:flex;align-items:center;gap:9px}
  .party-here small{display:block}
  .trips{display:flex;flex-wrap:wrap;gap:4px 22px;font-size:13px;color:var(--ink-2)}
  .trips div{display:grid}
  .trips strong{font:600 18px/1.25 var(--font-display);color:var(--ink)}
  .trips>small{flex:1 0 100%}
  .portal{display:block;overflow:hidden;border:1px solid var(--line-strong);border-radius:8px;color:var(--accent);text-align:left}
  .portal:hover{border-color:var(--accent)}
  .enter{display:flex;align-items:center;gap:10px;padding:8px 11px;font:600 14px var(--font-ui)}
  .enter span{flex:1;overflow-wrap:anywhere}

  .door{position:absolute;z-index:5;left:50%;top:calc(var(--bar-height) + 4px);transform:translateX(-50%);padding:8px 16px;font:600 14px var(--font-ui)}
  .door:hover{background:var(--accent);color:var(--accent-ink)}
  .foot{position:absolute;z-index:4;bottom:12px;left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 430px);pointer-events:none}
  .foot>*{pointer-events:auto}
  .strip{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:6px 8px 6px 13px;min-height:40px;font:14px var(--font-ui)}
  .finding{width:min(380px,100%);padding:12px 16px;display:grid;gap:4px}
  .finding small{color:var(--ink-2);font:13px var(--font-ui)}
  .finding strong{font:600 21px/1.2 var(--font-display)}
  .finding p{margin:0;font:15px/1.45 var(--font-ui)}
  .where{min-width:0;font:600 14.5px var(--font-ui);color:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-right:6px}
  button.where:hover{text-decoration:underline}
  .where i{font-style:normal;margin:0 6px;opacity:.6}
  .dock{position:absolute;z-index:5;bottom:14px;right:var(--pet-clearance,14px);display:flex;align-items:center;gap:2px;padding:4px 6px;min-height:40px}
  .dock.aired{bottom:84px}
  .dock{--rose-ground:var(--bg-raised)}
  .scale{font:500 12.5px/1.2 var(--font-ui);text-align:center;white-space:nowrap;margin:0 10px 0 8px}
  .scale span{display:block;height:5px;border:solid currentColor;border-width:0 1.5px 1.5px;margin-top:1px}
  .draw-mini{position:absolute;z-index:6;right:14px;top:var(--bar-height);padding:6px 8px;display:flex;align-items:center;gap:10px;font-size:13.5px}
  .empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}
  .empty h2{margin:0}
  .empty p{margin:0 0 8px;color:var(--ink-2)}

  @container stage (max-width:950px){.foot{left:72px;bottom:64px;transform:none;max-width:calc(100% - 90px)}}
  @container stage (max-width:760px){
      .tool{padding-inline:8px;font-size:13px}
    .foot{bottom:62px;max-width:calc(100% - 86px)}
    .card{max-height:calc(100% - var(--bar-height) - 120px)}
    .card.docked{bottom:64px}
    .dock .scale{display:none}
    .dock.noCompass{display:none}
  }
</style>
