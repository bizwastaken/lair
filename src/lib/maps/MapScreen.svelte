<script lang="ts">
  // One map: pan and zoom the image, drop pins, link them to pages or to other maps.
  import './mapMarks.css';
  import MapAppearance from './MapAppearance.svelte';
  import Rose from './Rose.svelte';
  import {categories,finishes,mapLook,labelLayout,distanceBar,mapGrid,gridRef,inkOn} from './cartography';
  import {cardTypeIds} from '../seed';
  import PlaceLinks from './PlaceLinks.svelte';
  import {ancestors,blockedMaps,restoreCamera,validBorder,nameSpot,landmark,inks,type MapIndex,type Territory} from './atlas';
  import {journey,walking,validPace,type Pace} from './routes';
  import { onMount,untrack } from 'svelte';
  import { app } from '../store.svelte';
  import { api } from '../api';
  import type { MapPin, MapSummary, WorldMap } from '../types';
  import Icon from '../components/Icon.svelte';
  import MapFrame from './MapFrame.svelte';
  import MapPreview from './MapPreview.svelte';
  import PartyFlag from './PartyFlag.svelte';
  import PlaceHead from './PlaceHead.svelte';
  import {homePin,liveSpot,moveTo,nearest,partyOn,type Stop} from './whereabouts';
  import {showMenu} from '../contextmenu.svelte';
  import PinLink from './PinLink.svelte';
  import {allFields,hasValue} from '../props/fields';
  import {referenceRows} from '../props/reference';
  import type {PageSummary} from '../types';
  import {emptyParty,type Entry,type PartyDesk} from '../party';
  import { linkTitle } from '../links';
  import {describe,scaleFor,lengthOf,linkStops,followPins,allRough,curve,trace,nameStretch,byRoad,type Waypoint,type MapScale,type MapRoute} from './routes';
  import { pickImage } from '../image';

  let { id,focus,place,via }: { id: string;via?:string[];focus?:string;place?:string } = $props();

  const placing=$derived(place?app.pageById.get(place):undefined);
  let onlyPlaces=$state(false);
  let map = $state<WorldMap | null>(null);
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
  async function travel(target:string,via:string[],pin?:string){
    try{
      await save();
      if(app.view.name==='map'&&app.view.id===id)app.go({name:'map',id:target,via,pin});
    }catch{app.notify('Save this map before travelling.','error')}
  }
  async function createInside(pin:MapPin){
    if(creating||!map)return;
    const world=app.worldPath;
    creating=true;
    try{
      const image=await pickImage(4096);
      if(!image||world!==app.worldPath||app.view.name!=='map'||app.view.id!==id)return;
      const name=nameOf(pin)||'Map '+(all.length+1);
      const next=await api.saveMap({name,image});
      if(world!==app.worldPath||app.view.name!=='map'||app.view.id!==id)return;
      all=[...all,{...next,pins:0}];
      pin.map=next.id;
      touch();
      await travel(next.id,[...path,id]);
    }catch{app.notify('Could not create the nested map. Check the campaign folder.','error')}
    finally{creating=false}
  }
  function beside(noteId:string){
    sel=null;editing=false;borders=false;
    app.openSplit(noteId);
  }

  let compact=$state(false);
  let borders=$state(false);
  let territory=$state<Territory>();
  const factionId=$derived(cardTypeIds(app.types).get('faction')??'faction');
  const factions=$derived(app.pages.filter(p=>p.type_id===factionId));
  const regions=$derived((map?.data.territories??[]).filter(t=>!map?.data.hideBorders&&!t.hidden&&t.id!==territory?.id));
  let pace=$state<Pace>(walking());
  function toggleBorders(){
    styling=false;
    if(drawing==='territory'){begin();return}
    if(drawing)return;
    borders=!borders;routesOpen=false;editing=false;gazetteer=false;sel=null;pendingRemoval='';
  }
  function outline(t?:Territory){
    if(!map)return;
    begin();
    drawing='territory';
    territory=t?{...t}:{id:crypto.randomUUID(),name:'',color:inks[(map.data.territories?.length??0)%inks.length][1],points:[]};
    draft=t?t.points.map(p=>({...p})):[];
  }
  function saveBorder(){
    if(!map||!territory||!valid)return;
    const list=map.data.territories??[];
    const next={...territory,points:draft,hidden:false,
      name:territory.name.trim()||app.pageById.get(territory.owner??'')?.title||'Territory '+(list.length+1)};
    map.data.territories=list.some(t=>t.id===next.id)?list.map(t=>t.id===next.id?next:t):[...list,next];
    map.data.hideBorders=false;
    begin();touch();
  }

  let nat = $state({ w: 0, h: 0 });
  let size = $state({ w: 0, h: 0 });
  let view = $state({ x: 0, y: 0, k: 1 });
  let gazetteer=$state(false);
  let routesOpen=$state(false);
  let drawing=$state<'route'|'scale'|'measure'|'territory'>();
  const measuring=$derived(drawing==='measure');
  const ruler=$derived(measuring||drawing==='scale');
  let adjusting=$state(false);

  function toggleMeasure(){
    styling=false;
    const active=measuring;
    begin();borders=false;routesOpen=false;editing=false;gazetteer=false;sel=null;
    if(!active)drawing='measure';
  }
  function adjust(){
    adjusting=true;drawing='scale';routesOpen=true;
    unit=map?.data.scale?.unit??'mi';
    known=map?.data.scale&&draft.length===2?+(lengthOf(draft,aspect)*map.data.scale.perWidth).toPrecision(8):1;
  }
  function finishScale(){
    adjusting=false;drawing='measure';routesOpen=false;
  }
  let draft=$state<Waypoint[]>([]);
  const valid=$derived(drawing==='territory'&&validBorder(draft));
  let routeName=$state(''), routeId=$state(''), pendingRemoval=$state('');
  let known=$state(1),unit=$state<MapScale['unit']>('mi');
  const aspect=$derived(nat.w?nat.h/nat.w:1);
  const measured=$derived(draft.length===2?describe(draft,aspect,map?.data.scale,nat.w):'');
  const calibration=$derived(scaleFor(draft,aspect,known,unit));
  const visible=$derived((map?.data.routes??[]).filter(r=>!r.hidden&&r.id!==routeId));
  // Undo covers everything saved with the map except where you were looking.
  let past=$state.raw<string[]>([]),future=$state.raw<string[]>([]),settled='';
  const contents=()=>JSON.stringify({...$state.snapshot(map!.data),view:undefined});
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
    map.data={...JSON.parse(next),view:map.data.view};
    if(!map.data.pins.some(p=>p.id===sel))sel=null;
    pendingRemoval='';
    touch();
  }
  function begin(kind?:'route'|'scale',route?:MapRoute){
    compact=false;territory=undefined;pace=route?.pace?{...route.pace}:walking(map?.data.scale);
    adjusting=false;drawing=kind;draft=route?structuredClone($state.snapshot(route.points)):[];
    // Older routes kept one terrain setting for the whole journey.
    if(pace.rough){for(const p of draft.slice(1))p.rough=true;pace.rough=false}
    routeName=route?.name??'';routeId=route?.id??'';pendingRemoval='';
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
      const route={pace,hidden:routes.find(r=>r.id===routeId)?.hidden,id:routeId||crypto.randomUUID(),name:routeName.trim()||'Route '+(routes.length+1),points:draft};
      map.data.routes=routeId?routes.map(r=>r.id===routeId?route:r):[...routes,route];
    }
    begin();touch();
  }
  function toggleRoutes(){
    styling=false;
    if(drawing==='territory')return;
    borders=false;
    if(adjusting){finishScale();return}
    if(measuring)begin();
    else if(drawing){begin();return}
    routesOpen=!routesOpen;gazetteer=false;editing=false;sel=null;
  }
  function drop(e:DragEvent){
    e.preventDefault();
    const title=e.dataTransfer?.getData('text/lair-page');
    if(!title||drawing||!nat.w)return;
    const page=app.pageByTitle.get(title.toLowerCase());
    if(!page)return;
    borders=false;routesOpen=false;editing=true;addPin(toMap(e),page.title);
  }
  let search=$state('');
  const marks=['crown','store','mountain','trees','signpost','house','beer','church','ship','map-pin','castle','shield','skull','swords','flag','leaf','sparkles','book-open'];
  function locate(pin:MapPin){
    styling=false;
    view={...view,x:size.w*.44-pin.x*nat.w*view.k,y:size.h*.5-pin.y*nat.h*view.k};
    sel=pin.id;
    editing=false;gazetteer=false;
    touch();
  }
  let editing = $state(false);
  let labels = $state(true);
  let viewport:{w:number;h:number}|undefined;
  $effect(()=>{
    const {w,h}=size;
    if(!nat.w||!w||!h)return;
    if(viewport&&(w!==viewport.w||h!==viewport.h)){
      view=untrack(()=>restoreCamera({...view,...viewport},w,h));
    }
    viewport={w,h};
  });
  let sel = $state<string | null>(null);
  let el = $state<HTMLDivElement>();

  async function load(mid: string) {
    drag=undefined;begin();routesOpen=false;gazetteer=false;editing=false;index=[];failed=false;
    map = null;
    sel = null;
    nat = { w: 0, h: 0 };
    const m = await api.getMap(mid);
    if(mid!==id)return;
    if (!m) return app.go({ name: 'maps' });
    m.data = { ...(m.data ?? {}), pins: m.data?.pins ?? [] };
    linkStops(m.data.routes??[],m.data.pins);
    followPins(m.data.routes??[],m.data.pins);
    labels=!m.data.hideNames;
    map = m;
    past=[];future=[];settled=contents();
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
  let failed=$state(false);
  let pending:Promise<void>|undefined;
  function touch() {
    clearTimeout(timer);
    timer=setTimeout(()=>{void save().catch(()=>app.notify('Could not save the map.','error'))},400);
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
    const job=(pending?pending.catch(()=>{}).then(()=>api.saveMap(snapshot)):api.saveMap(snapshot)).then(()=>{if(pending===job)failed=false})
      .catch(error=>{if(pending===job)failed=true;throw error})
      .finally(()=>{if(pending===job)pending=undefined});
    pending=job;
    return job;
  }

  function fit() {
    if (!nat.w || !size.w) return;
    const k = Math.max(.01,Math.min((size.w - 32 - margin*2) / nat.w, (size.h - barHeight - 122 - margin*2) / nat.h));
    view = { k, x: (size.w - nat.w * k) / 2, y: (size.h - nat.h * k + barHeight-66) / 2 };
  }
  function onImg(e: Event) {
    const img = e.currentTarget as HTMLImageElement;
    viewport=undefined;
    nat = { w: img.naturalWidth, h: img.naturalHeight };
    const v = map?.data.view&&restoreCamera(map.data.view,size.w,size.h);
    if (v && v.k && v.x<size.w && v.y<size.h && v.x+nat.w*v.k>0 && v.y+nat.h*v.k>0) view = { ...v };
    else fit();
    const target=map?.data.pins.find(p=>p.id===focus);
    if(target)locate(target);
    else if(focus==='party')findParty();
    else if(focus==='place-party')posting=true;
  }

  function wheel(e: WheelEvent) {
    e.preventDefault();
    if(drag)return;
    const r = el!.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    const k = Math.min(8, Math.max(0.05, view.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022))));
    view = { k, x: px - ((px - view.x) / view.k) * k, y: py - ((py - view.y) / view.k) * k };
    touch();
  }
  function toMap(e: { clientX: number; clientY: number }) {
    const r = el!.getBoundingClientRect();
    return { x: (e.clientX - r.left - view.x) / view.k / nat.w, y: (e.clientY - r.top - view.y) / view.k / nat.h };
  }
  let drag:{origin?:Waypoint;previous?:Waypoint[];pointer:number;sx:number;sy:number;ox:number;oy:number;target?:Waypoint;moved:boolean}|undefined;
  let movedPin=false;
  function carryStops(){if(map)followPins(map.data.routes??[],map.data.pins)}
  function down(e:PointerEvent,target?:Waypoint){
    if(drag||(e.button!==0&&!(ruler&&e.button===1)))return;
    if(target){
      e.stopPropagation();
      movedPin=false;
      if(!editing&&!drawing)return;
    }else if((e.target as Element).closest('button'))return;
    const origin=!target&&ruler&&e.button===0?toMap(e):undefined;
    if(origin&&(origin.x<0||origin.x>1||origin.y<0||origin.y>1))return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag={origin,previous:origin?draft:undefined,pointer:e.pointerId,sx:e.clientX,sy:e.clientY,ox:target?.x??view.x,oy:target?.y??view.y,target,moved:false};
  }
  function move(e:PointerEvent){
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
        if(onMap(at)){posting=false;void moveParty(at)}
      }
      else if(editing&&nat.w)addPin(toMap(e));
      else sel=null;
    }
  }
  function dbl(e: MouseEvent) {
    if (!drawing && !placing && !posting && !routesOpen && !editing && nat.w && !(e.target as HTMLElement).closest('button, .card')) {
      editing = true;
      addPin(toMap(e));
    }
  }

  function quickPin(e:MouseEvent){
    if(drawing||!nat.w||(e.target as Element).closest('button'))return;
    e.preventDefault();
    const p=toMap(e);
    if(!onMap(p))return;
    if(placing)return addPin(p,placing.title);
    showMenu(e,[
      {label:'Add a place here',icon:'map-pin',hint:'Double-click',run:()=>{editing=true;routesOpen=false;addPin(p)}},
      {label:'Move the party here',icon:'flag',run:()=>moveParty(p)}
    ]);
  }
  function pinMenu(e:MouseEvent,pin:MapPin){
    if(drawing||placing)return;
    const page=pageOf(pin),inside=pin.map&&all.some(m=>m.id===pin.map);
    showMenu(e,[
      ...(page?[{label:'Open page',icon:'file-text',run:()=>leave(page.id)},{label:'Open beside map',icon:'columns-2',run:()=>beside(page.id)}]:[]),
      ...(inside?[{label:'Open its map',icon:'map',run:()=>travel(pin.map!,[...path,id])}]:[]),
      ...(standing?.pin!==pin&&nameOf(pin)?[{label:'Move the party here',icon:'flag',run:()=>moveParty(pin)}]:[]),
      {sep:true},
      {label:'Edit pin',icon:'pencil',run:()=>{styling=false;borders=false;routesOpen=false;gazetteer=false;sel=pin.id;editing=true}}
    ]);
  }
  async function leave(pageId:string){
    try{await save();app.openPage(pageId)}
    catch{app.notify('Save the pin before leaving the map.','error')}
  }
  const onMap=(p:Waypoint)=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
  function addPin(at: Waypoint,title?:string) {
    styling=false;
    if (!map || at.x < 0 || at.y < 0 || at.x > 1 || at.y > 1) return;
    borders=false;
    const pin: MapPin = { id: Math.random().toString(36).slice(2, 10), x: at.x, y: at.y,title,pageId:title?app.pageByTitle.get(title.toLowerCase())?.id:undefined };
    if(placing){
      pin.pageId=placing.id;pin.title=placing.title;
      app.view={name:'map',id,pin:pin.id};
      editing=false;routesOpen=false;
    }
    map.data.pins.push(pin);
    gazetteer=false;sel = pin.id;
    touch();
  }
  function pinClick(e: MouseEvent, pin: MapPin) {
    styling=false;
    e.stopPropagation();
    if(movedPin&&e.detail){movedPin=false;return}
    if(drawing)return plot(pin,pin.id);
    if(posting){posting=false;return void moveParty(pin)}
    if(placing)return;
    routesOpen=false;gazetteer=false;
    borders=false;
    if (!editing && pin.map && !pin.title&&!pin.pageId&&all.some(m=>m.id===pin.map))return travel(pin.map,[...path,id]);
    sel = sel === pin.id ? null : pin.id;
  }
  function removePin(pid: string) {
    if (!map) return;
    map.data.pins = map.data.pins.filter((p) => p.id !== pid);
    carryStops();
    sel = null;
    touch();
  }
  async function changeImage() {
    const url = await pickImage(4096);
    if (url && map) {
      map.image = url;
      map.data.view = undefined;
      nat = { w: 0, h: 0 };
      touch();
    }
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
      const fields=allFields(full,app.typeById.get(full.type_id)).filter(f=>hasValue(full.props[f.key]));
      facts=referenceRows(fields,full.type_id).map(f=>({label:f.label,value:linkTitle(String(full.props[f.key]))}));
    }).catch(()=>{if(active)facts=[]});
    return ()=>{active=false};
  });
  function matchesPin(pin:MapPin){
    const page=pageOf(pin);
    const kind=page?.subtype??'';
    if(onlyPlaces&&!['settlement','city','town','village','hamlet','port','outpost'].includes(kind.toLowerCase()))return false;
    return [nameOf(pin),kind,pin.layer].join(' ').toLowerCase().includes(search.trim().toLowerCase());
  }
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

  let styling=$state(false),hoverId=$state(''),barHeight=$state(46);
  const look=$derived(mapLook(app.style.cartography,map?.data.look));
  const finish=$derived(finishes[look.finish]);
  const margin=$derived(look.frame?28:14);
  const grid=$derived(mapGrid(nat.w,nat.h));
  const scaleBar=$derived(distanceBar(nat.w*view.k,map?.data.scale));
  const layers=$derived.by(()=>{
    const groups=new Map<string,number>();
    for(const p of map?.data.pins??[]){
      const key=p.layer?.trim();
      if(key)groups.set(key,(groups.get(key)??0)+1);
    }
    return [...groups].sort(([a],[b])=>a.localeCompare(b));
  });
  const hidden=$derived(new Set(map?.data.hiddenLayers??[]));
  function toggleLayer(layer:string){
    if(!map)return;
    const next=new Set(hidden);
    if(!next.delete(layer))next.add(layer);
    map.data.hiddenLayers=[...next];
    touch();
  }
  const markers=$derived((map?.data.pins??[]).filter(p=>editing||p.id===sel||!hidden.has(p.layer?.trim()??'')));
  const markerSize=(pin:MapPin)=>look.markerSize+(pin.major?6:0);
  const readable=$derived(look.names==='smart'&&labels?labelLayout(markers.map(p=>({
    id:p.id,x:p.x*nat.w*view.k,y:p.y*nat.h*view.k,size:markerSize(p),
    title:p.nameMode==='hover'?'':nameOf(p),priority:p.nameMode==='always'?3:p.major?2:p.map?1:0
  })),look.textSize,look.lettering==='smallcaps'):new Set<string>());
  function quiet(p:MapPin){
    if(p.id===sel||p.nameMode==='always')return false;
    return p.nameMode==='hover'||look.names==='hover'||(look.names==='smart'&&!readable.has(p.id));
  }
  const zoom=$derived(view.k);
  // Minutes are noise on a journey of days.
  const brief=(time:string)=>time.includes('day')?time.replace(/ \d+ min$/,''):time;
  // Territory names keep clear of pins, so work them out in screen pixels at this zoom.
  const areaNames=$derived.by(()=>{
    if(!labels||!nat.w)return [];
    const w=nat.w*zoom,h=nat.h*zoom;
    const taken=markers.flatMap(p=>{
      const x=p.x*w,y=p.y*h,half=markerSize(p)/2+4;
      const title=nameOf(p),wide=Math.min(96,12+title.length*look.textSize*.31);
      return [{l:x-half,r:x+half,t:y-markerSize(p)-4,b:y+4},...(title&&!quiet(p)?[{l:x-wide,r:x+wide,t:y+2,b:y+look.textSize*1.2+13}]:[])];
    });
    if(standing){
      const x=standing.x*w+flagShift,y=standing.y*h;
      taken.push({l:x-8,r:x+44,t:y-48,b:y});
    }
    for(const route of visible)for(const p of trace(route.points.map(p=>({x:p.x*w,y:p.y*h}))))taken.push({l:p.x-9,r:p.x+9,t:p.y-9,b:p.y+9});
    return regions.flatMap(region=>{
      const spot=nameSpot(region.points.map(p=>({x:p.x*w,y:p.y*h})),region.name,taken);
      return spot?[{region,...spot}]:[];
    });
  });
  const roads=$derived(visible.map(r=>{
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
  const flagShift=$derived(standing?.pin?markerSize(standing.pin)*.5:0);
  const entryOf=(pin:MapPin):Entry=>{const page=pageOf(pin);return {name:nameOf(pin),...(page&&{note:page.id})}};
  const nameNow=(entry:{name?:string;note?:string}|undefined)=>entry&&(app.pageById.get(entry.note??'')?.title??entry.name)||'';
  // The settlement or building this map belongs to, if it is not a wide region.
  const home=$derived.by(()=>{
    const pin=homePin(id,path,index,(p,m)=>all.find(v=>v.id===m)?.category||pageOf(p)?.subtype||'');
    return pin&&nameOf(pin)?entryOf(pin):undefined;
  });
  const homeHere=$derived(!!home&&!!desk.location&&(home.note?home.note===desk.location.note:!desk.location.note&&home.name===desk.location.name));
  let posting=$state(false);
  let moved=$state.raw<PartyDesk>();
  async function setParty(next:PartyDesk){
    const world=app.worldPath,before=$state.snapshot(desk) as PartyDesk;
    try{await app.setSetting('partyDeskV1',next);return before}
    catch{if(world===app.worldPath){app.settings.partyDeskV1=before;app.notify('Could not save the party location.','error')}}
  }
  async function moveParty(at:MapPin|Waypoint){
    if(!map)return;
    const pin='id' in at?at:undefined;
    const close=pin?undefined:nearest(at,map.data.pins.filter(p=>nameOf(p)),aspect);
    const stop:Stop={x:at.x,y:at.y,...(pin?{pin:pin.id,entry:entryOf(pin)}:{near:close&&nameOf(close)})};
    const before=await setParty(moveTo($state.snapshot(desk) as PartyDesk,{id,name:map.name},stop,home));
    if(before)moved=before;
  }
  async function undoMove(){
    const back=moved;
    if(!back)return;
    const now=$state.snapshot(desk) as PartyDesk;
    // Only the place goes back; treasure and goals may have changed since.
    if(await setParty({...now,location:back.location,spot:back.spot}))moved=undefined;
  }
  function findParty(){
    if(!standing)return;
    const x=standing.x*nat.w*view.k+view.x,y=standing.y*nat.h*view.k+view.y;
    // Leave the map alone when they are already in plain sight.
    if(x>60&&x<size.w-60&&y>barHeight+80&&y<size.h-120)return;
    view={...view,x:size.w*.5-standing.x*nat.w*view.k,y:size.h*.5-standing.y*nat.h*view.k};
    touch();
  }
  // Drag the standard to move the party. Letting go on a pin puts them at that place.
  let carry=$state<{x:number;y:number;pin?:MapPin;pointer:number;sx:number;sy:number;moved:boolean}>();
  let carried=false;
  function lift(e:PointerEvent){
    if(e.button!==0||drawing||placing||posting||!standing)return;
    e.stopPropagation();
    carried=false;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    carry={x:standing.x,y:standing.y,pointer:e.pointerId,sx:e.clientX,sy:e.clientY,moved:false};
  }
  function haul(e:PointerEvent){
    if(!carry||carry.pointer!==e.pointerId||!standing)return;
    e.stopPropagation();
    const dx=e.clientX-carry.sx,dy=e.clientY-carry.sy;
    if(!carry.moved&&Math.hypot(dx,dy)<=4)return;
    const x=Math.max(0,Math.min(1,standing.x+(dx+flagShift)/view.k/nat.w)),y=Math.max(0,Math.min(1,standing.y+dy/view.k/nat.h));
    const px=nat.w*view.k,py=nat.h*view.k;
    const pin=markers.find(p=>nameOf(p)&&Math.abs(p.x-x)*px<markerSize(p)*.8&&(p.y-y)*py<markerSize(p)*1.4&&(y-p.y)*py<markerSize(p)*.6);
    carry={...carry,moved:true,x,y,pin};
  }
  function settle(e:PointerEvent){
    if(!carry||carry.pointer!==e.pointerId)return;
    e.stopPropagation();
    const {moved:went,x,y,pin}=carry;
    carry=undefined;
    if(!went||e.type!=='pointerup')return;
    carried=true;
    if(pin?.id!==standing?.pin?.id||!pin)void moveParty(pin??{x,y});
  }
  const carriedFar=$derived(carry?.moved&&standing&&map?.data.scale?tripAlong([standing,carry]):undefined);
  function tripAlong(points:{x:number;y:number}[]){
    const scale=map!.data.scale,at=points.map(p=>({...p,x:p.x,y:p.y})) as Waypoint[];
    return {far:describe(at,aspect,scale),time:brief(journey(at,aspect,scale))};
  }
  function tripsTo(pin:MapPin|null){
    if(!map?.data.scale||!standing||!pin||standing.pin?.id===pin.id)return [];
    const road=standing.pin&&byRoad(standing.pin.id,pin.id,visible,aspect);
    return [...(road?[{label:'By road',...tripAlong(road)}]:[]),{label:'Straight there',...tripAlong([standing,pin])}];
  }
  const trips=$derived(tripsTo(selected));
  function toggleStyle(){
    styling=!styling;
    borders=false;routesOpen=false;editing=false;gazetteer=false;sel=null;
  }
  function keys(e: KeyboardEvent) {
    if ((e.target as HTMLElement).closest('.split-pane,input, textarea, select, [contenteditable]')||app.paletteOpen||app.gallery||document.querySelector('dialog[open]')) return;
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&/^[zy]$/i.test(e.key)){
      e.preventDefault();
      if(drawing)draft.pop();
      else restore(e.key.toLowerCase()==='y'||e.shiftKey);
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && editing && sel) removePin(sel);
    if (e.key === 'Escape'){
      if(carry){carry=undefined;return}
      if(posting){posting=false;return}
      if(placing){app.view={name:'map',id};return}
      if(adjusting)finishScale();
      else if(drawing)begin();
      else {styling=false;sel=null;routesOpen=false;borders=false;gazetteer=false;editing=false}
    }
    if(drawing&&e.key==='Backspace'){e.preventDefault();draft.pop()}
    if(drawing&&e.key==='Enter'&&!(e.target as HTMLElement).closest('button'))commit();
  }
</script>

<svelte:window onkeydown={keys} />

<div class="map-screen chart-marks" style:--chart-paper={finish.paper} style:--chart-ink={finish.ink}
  style:--chart-edge={finish.edge} style:--route-ink={look.routeInk||finish.route}
  style:--bar-height={barHeight+28+'px'} style:--name-size={look.textSize+'px'} data-lettering={look.lettering}>
  {#if map}
    <div class="bar glass" bind:clientHeight={barHeight} class:deep={parents.length>0}>
      <div class="trail">
      <button class="crumb" onclick={() => app.go({ name: 'maps' })}><Icon name="map" size={14} /> Cartography</button>
      {#each parents as p,i (p.id)}
        <span class="sep">/</span><button class="crumb" title={p.name} onclick={()=>travel(p.id,path.slice(0,i))}>{p.name}</button>
      {/each}
      <span class="sep">/</span>
      <input class="name display" bind:value={map.name} oninput={touch} aria-label="Map name" />
      </div>
      <div class="tools">
      {#if failed}<button class="btn small danger" onclick={()=>save().catch(()=>app.notify('Could not save the map.','error'))}>Retry save</button>{/if}
      {#if placing}
        <strong class="placement">Click to place {placing.title}</strong>
        <button class="btn small" onclick={()=>app.view={name:'map',id}}>Cancel</button>
      {:else}
      <button class="btn icon small ghost" title="Undo (Ctrl + Z)" aria-label="Undo" disabled={!past.length||!!drawing} onclick={()=>restore()}><Icon name="undo-2" size={15}/></button>
      <button class="btn icon small ghost" title="Redo (Ctrl + Shift + Z)" aria-label="Redo" disabled={!future.length||!!drawing} onclick={()=>restore(true)}><Icon name="redo-2" size={15}/></button>
      <button class="btn small" class:primary={measuring} aria-pressed={measuring} disabled={!nat.w||!!drawing&&!measuring} onclick={toggleMeasure}><Icon name="ruler" size={14}/>Measure</button>
      <button class="btn small" class:primary={borders} aria-pressed={borders} disabled={!nat.w||!!drawing&&drawing!=='territory'} onclick={toggleBorders}><Icon name="layers" size={14}/>Territories</button>
      <button class="btn small" class:primary={routesOpen} onclick={toggleRoutes} disabled={!nat.w||drawing==='territory'}><Icon name="route" size={14}/>Routes</button>
      <button class="btn small" class:primary={gazetteer} aria-pressed={gazetteer} disabled={!!drawing} onclick={()=>{styling=false;borders=false;routesOpen=false;editing=false;gazetteer=!gazetteer;sel=null}}><Icon name="compass" size={14}/>Pins · {map.data.pins.length}</button>
      <button class="btn small ghost" aria-pressed={labels} class:on={labels} onclick={() => {labels = !labels;touch()}} title="Show pin names">Names</button>
      <button class="btn small" class:primary={styling} aria-pressed={styling} disabled={!!drawing} onclick={toggleStyle}><Icon name="palette" size={14}/>Map style</button>
      <button class="btn small" class:primary={editing} disabled={!!drawing} onclick={() => {styling=false;borders=false;routesOpen=false;gazetteer=false;editing=!editing}}>
        <Icon name={editing ? 'check' : 'map-pin'} size={14} />{editing ? 'Done' : 'Edit pins'}
      </button>
      {/if}
      </div>
    </div>

    {#if !map.image}
      <div class="empty">
        <Icon name="map" size={34} stroke={1.2} />
        <h2 class="display">Choose a map image</h2>
        <p class="muted">Any picture works: a hand-drawn region, a city plan, a dungeon.</p>
        <button class="btn primary" onclick={changeImage}><Icon name="image-plus" size={14} /> Choose image</button>
      </div>
    {:else}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="stage" oncontextmenu={quickPin} ondragover={e=>e.preventDefault()} ondrop={drop} class:editing={editing||!!drawing||!!placing||posting} bind:this={el} bind:clientWidth={size.w} bind:clientHeight={size.h} onwheel={wheel} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onlostpointercapture={up} ondblclick={dbl}>
        {#if nat.w&&look.frame}
          <div class="sheet" style:transform={`translate(${view.x-margin}px, ${view.y-margin}px)`}><MapFrame w={nat.w*zoom} h={nat.h*zoom} {margin}/></div>
        {/if}
        <div class="layer" data-wash={look.wash} class:framed={look.frame} style:--unit={1/view.k+'px'} style:transform={`translate(${view.x}px, ${view.y}px) scale(${view.k})`}>
          <img src={app.asset(map.image)} alt={map.name} onload={onImg} draggable="false" />
          {#if nat.w}
            <svg class="regions" width={nat.w} height={nat.h} aria-hidden="true">
              {#each regions as region (region.id)}
                {@const shape=region.points.map(p=>p.x*nat.w+','+p.y*nat.h).join(' ')}
                <!-- A band of colour just inside the border, as on a printed atlas. -->
                <clipPath id={'area-'+region.id}><polygon points={shape}/></clipPath>
                <polygon points={shape} clip-path={'url(#area-'+region.id+')'} fill="none" stroke={region.color} stroke-opacity={Math.min(.6,look.tint/100+.22)} stroke-width={22/view.k} stroke-linejoin="round"/>
                <polygon points={region.points.map(p=>p.x*nat.w+','+p.y*nat.h).join(' ')} fill={region.color} fill-opacity={look.tint/100}
                  stroke={region.color} stroke-width={2.5/view.k} stroke-dasharray={region.dashed?8/view.k+' '+4/view.k:undefined} stroke-linejoin="round"/>
              {/each}
              {#if territory&&draft.length>1}
                <polygon points={draft.map(p=>p.x*nat.w+','+p.y*nat.h).join(' ')} fill={territory.color} fill-opacity={look.tint/100} stroke={territory.color}
                  stroke-width={3/view.k} stroke-dasharray={territory.dashed?8/view.k+' '+4/view.k:undefined} stroke-linejoin="round"/>
              {/if}
            </svg>
            {#each areaNames as {region,x,y,size} (region.id)}
              {@const owner=app.pageById.get(region.owner??'')}
              <span class="area-name" style:left={x/view.k+'px'} style:top={y/view.k+'px'} style:font-size={size+'px'} style:transform={'translate(-50%,-50%) scale('+1/view.k+')'}>
                {region.name}{#if owner&&owner.title!==region.name}<small>{owner.title}</small>{/if}
              </span>
            {/each}
            <svg class="tracks" width={nat.w} height={nat.h} aria-hidden="true">
              {#each [...visible.map(r=>r.points),...(drawing==='territory'?[]:[draft])] as path}
                {@const at=path.map(p=>({x:p.x*nat.w,y:p.y*nat.h}))}
                {@const line=ruler&&path===draft?'M'+at.map(p=>p.x+' '+p.y).join(' L'):curve(at)}
                {#if path.length>1}
                  <path d={line} fill="none" stroke="var(--chart-paper)" stroke-opacity=".8" stroke-width={6/view.k} stroke-linecap="round" stroke-linejoin="round"/>
                  <path d={line} fill="none" stroke={path===draft&&ruler?'var(--accent)':'var(--route-ink)'} stroke-width={3/view.k}
                    stroke-linecap="round" stroke-dasharray={path===draft&&ruler||look.line==='solid'?undefined:look.line==='dotted'?0.3/view.k+' '+7/view.k:9/view.k+' '+6/view.k} stroke-linejoin="round"/>
                {/if}
                {#if !ruler||path!==draft}
                  {#each path as p,i}
                    {#if i&&p.rough}<path d={curve(at,i-1)} fill="none" stroke="var(--brass)" stroke-opacity=".55" stroke-width={9/view.k} stroke-linecap="round"/>{/if}
                  {/each}
                {/if}
                {#each path as p,i}
                  {#if path===draft||!p.pin}<circle cx={p.x*nat.w} cy={p.y*nat.h} r={(i===0||i===path.length-1?6:path===draft?3:0)/view.k} fill={path===draft?'var(--brass)':'var(--route-ink)'} stroke="var(--bg-note)" stroke-width={(path===draft||i===0||i===path.length-1?2:0)/view.k}/>{/if}
                {/each}
              {/each}
              {#if labels&&!drawing}
                {#each roads as road (road.id)}
                  {#if road.text}
                    <path id={'road-'+road.id} d={road.path} fill="none"/>
                    <text class="road-name" font-size={13.5/view.k} stroke-width={4/view.k} dy={-7/view.k}><textPath href={'#road-'+road.id} startOffset={road.spot*100+'%'} text-anchor="middle">{road.text}</textPath></text>
                  {/if}
                {/each}
              {/if}
            </svg>
            {#if ruler&&measured}
              <span class="reading" style:left={(draft[0].x+draft[1].x)*nat.w/2+'px'} style:top={(draft[0].y+draft[1].y)*nat.h/2+'px'}
                style:transform={'translate(-50%,-50%) scale('+1/view.k+')'}>{measured}</span>
            {/if}
            {#each markers as pin (pin.id)}
              {@const shape=pin.shape||look.marker}
              {@const title=nameOf(pin)}
              <button
                class="pin" class:quiet={quiet(pin)} class:major={pin.major} data-shape={shape}
                style:--size={markerSize(pin)+'px'} aria-label={title||'Pin'}
                onpointerenter={()=>hoverId=pin.id} onpointerleave={()=>hoverId=''}
                onfocus={()=>hoverId=pin.id} onblur={()=>hoverId=''}
                class:sel={sel === pin.id}
                class:nested={!!pin.map}
                style:left={`${pin.x * nat.w}px`}
                style:top={`${pin.y * nat.h}px`}
                style:--pc={colorOf(pin)}
                style:transform={`scale(${1 / view.k})`}
                onpointerdown={e=>{if(!drawing)down(e,pin)}}
                onclick={(e) => pinClick(e, pin)}
                class:dimmed={gazetteer&&!matchesPin(pin)}
                title={look.previews&&(pageOf(pin)||pin.map)?undefined:title||'Pin'}
                oncontextmenu={e=>pinMenu(e,pin)}
                class:target={carry?.pin?.id===pin.id}
                data-ink={inkOn(colorOf(pin))}
              >
                <span class="seal">{#if shape!=='dot'}<Icon name={symbolOf(pin)} size={Math.round(markerSize(pin)*.52)}/>{/if}</span>
                {#if labels&&title}<span class="pl">{title}</span>{/if}
                {#if hoverId===pin.id&&look.previews&&!editing&&!drawing&&!placing&&!sel&&title}
                  {@const page=pageOf(pin)}
                  {@const inside=pin.map&&all.find(m=>m.id===pin.map)}
                  {#if page||inside}
                    {@const trip=tripsTo(pin)[0]}
                    <span class="peek" class:west={view.x+pin.x*nat.w*view.k>size.w-320}
                      class:north={view.y+pin.y*nat.h*view.k>size.h-(page?.banner||inside?310:190)} aria-hidden="true">
                      <PlaceHead small kind={page?.subtype||pin.layer||'Place'} {title} icon={symbolOf(pin)} colour={colorOf(pin)}
                        at={look.frame?gridRef(pin,grid):''} picture={page?.banner?app.asset(page.banner):inside?app.asset(inside.image):''}/>
                      <span class="peek-body">
                        {#if page?.summary}<span class="gist">{page.summary}</span>{/if}
                        {#if standing?.pin?.id===pin.id}<em><Icon name="flag" size={14}/>The party is here</em>
                        {:else if trip}<em><Icon name="route" size={14}/>{trip.time} from the party</em>{/if}
                        {#if inside}<em><Icon name="map" size={14}/>{inside.name}</em>{/if}
                      </span>
                    </span>
                  {/if}
                {/if}
              </button>
            {/each}
            {#if standing&&!drawing}
              {@const at=carry?.moved?carry:standing}
              {#if carry?.moved}
                <svg class="regions" width={nat.w} height={nat.h} aria-hidden="true"><path class="trek" d={'M'+standing.x*nat.w+' '+standing.y*nat.h+'L'+carry.x*nat.w+' '+carry.y*nat.h} stroke-width={5/view.k} stroke-dasharray={'0 '+10/view.k}/></svg>
              {/if}
              <button class="party-mark" class:lifted={carry?.moved} aria-label={'The party'+(standing.pin?' at '+nameOf(standing.pin):'')} title={carry?undefined:'The party. Drag to move them.'}
                style:left={at.x*nat.w+'px'} style:top={at.y*nat.h+'px'}
                style:transform={`scale(${1/view.k}) translate(${carry?.moved?0:flagShift}px, ${standing.pin&&!carry?.moved?-4:0}px)`}
                onpointerdown={lift} onpointermove={haul} onpointerup={settle} onpointercancel={settle}
                onclick={e=>{e.stopPropagation();if(carried){carried=false;return}if(standing?.pin)pinClick(e,standing.pin)}}
                oncontextmenu={e=>{if(standing?.pin)pinMenu(e,standing.pin);else showMenu(e,[{label:'Put the party on another spot',icon:'flag',run:()=>{posting=true}}])}}>
                <PartyFlag/>
                {#if carry?.moved}<span class="haul">{carry.pin?nameOf(carry.pin):carriedFar?.far??'Here'}{#if carriedFar}<small>{carry.pin?carriedFar.far+' · ':''}{carriedFar.time}</small>{/if}</span>{/if}
              </button>
            {/if}
            {#if drawing==='territory'&&draft.length>2}
              {#each draft as p,i}
                {@const next=draft[(i+1)%draft.length]}
                {@const x=(p.x+next.x)/2}
                {@const y=(p.y+next.y)/2}
                {#if Math.hypot((next.x-p.x)*nat.w,(next.y-p.y)*nat.h)*view.k>52}
                  <button class="midpoint" title={'Insert corner after '+(i+1)} style:left={x*nat.w+'px'} style:top={y*nat.h+'px'}
                    style:transform={'translate(-50%,-50%) scale('+1/view.k+')'} onclick={()=>draft.splice(i+1,0,{x,y})}>+</button>
                {/if}
              {/each}
            {/if}
            {#each draft as p,i}
              <button class="handle" title={'Drag point '+(i+1)+' or click to remove'}
                style:left={p.x*nat.w+'px'} style:top={p.y*nat.h+'px'}
                style:transform={'translate(-50%,-50%) scale('+1/view.k+')'}
                onpointerdown={e=>down(e,p)} onclick={e=>{if(!movedPin||!e.detail)draft.splice(i,1);movedPin=false}}></button>
            {/each}
          {/if}
        </div>
      </div>

      {#if styling}
        <section class="card glass settings" aria-label="Map style">
          <div class="section-head"><h3 class="display">Map style</h3>
            <button class="btn icon small ghost" title="Close map style" onclick={toggleStyle}><Icon name="x" size={16}/></button>
          </div>
          <label>Category<input class="input" aria-label="Map category" placeholder="Choose or type a category" list="map-categories" bind:value={map.data.category} oninput={touch}/></label>
          <datalist id="map-categories">{#each categories as c}<option value={c}></option>{/each}</datalist>
          <label>Caption<input class="input" placeholder="A short description for the atlas" maxlength="160" bind:value={map.data.caption} oninput={touch}/></label>
          <div class="section-head">
            <span class="label">Appearance</span>
            <button class="btn small ghost" disabled={!Object.keys(map.data.look??{}).length} onclick={()=>{map!.data.look=undefined;touch()}}>Use campaign style</button>
          </div>
          <small>Unchanged settings follow the campaign style.</small>
          <MapAppearance value={look} change={patch=>{map!.data.look={...map!.data.look,...patch};touch()}}/>
          <button class="btn small" onclick={changeImage}><Icon name="image-plus" size={14}/>Change image</button>
        </section>
      {/if}
      {#if compact&&drawing}
        <div class="draw-mini glass">
          <button class="btn small" onclick={()=>compact=false}><Icon name="maximize" size={14}/>Show tools</button>
          <strong>{drawing==='territory'?draft.length+' corners':describe(draft,aspect,map.data.scale)}</strong>
          <button class="btn icon small ghost" title="Last point" disabled={!draft.length} onclick={()=>draft.pop()}><Icon name="undo-2" size={14}/></button>
        </div>
      {/if}
      {#if borders&&!compact}
        <section class="card glass territories" aria-label="Territories">
          <div class="row">
            <h3 class="display">{territory?'Draw territory':'Territories'}</h3>
            {#if territory}<button class="btn icon small ghost hide-tools" title="Minimise drawing tools" onclick={()=>compact=true}><Icon name="minus" size={15}/></button>{/if}
            <button class="btn icon small ghost" title={territory?'Cancel drawing':'Close territories'} onclick={toggleBorders}><Icon name="x" size={15}/></button>
          </div>
          {#if territory}
            <input class="input" placeholder="Territory name" bind:value={territory.name}/>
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
            <label class="settlements"><input type="checkbox" bind:checked={territory.dashed}/>Disputed border</label>
            <p>Click around the boundary. Drag a corner to move it or click to remove it.</p>
            {#if draft.length>=3&&!valid}<p role="alert">Make a closed area without crossing the border.</p>{/if}
            <div class="row">
              <button class="btn small" disabled={!draft.length} onclick={()=>draft.pop()}><Icon name="undo-2" size={14}/>Last point</button>
              <button class="btn primary small" disabled={!valid} onclick={saveBorder}>Save territory</button>
            </div>
          {:else}
            <div class="row">
              <button class="btn small" disabled={!map.data.territories?.length} onclick={()=>{map!.data.hideBorders=!map!.data.hideBorders;touch()}}>{map.data.hideBorders?'Show all':'Hide layer'}</button>
              <button class="btn primary small" onclick={()=>outline()}><Icon name="plus" size={14}/>Draw territory</button>
            </div>
            {#each map.data.territories??[] as t (t.id)}
              {@const faction=app.pageById.get(t.owner??'')}
              <div class="row journey">
                {#if pendingRemoval===t.id}
                  <button class="btn small danger" onclick={()=>{map!.data.territories=map!.data.territories?.filter(region=>region.id!==t.id);pendingRemoval='';touch()}}>Delete territory</button>
                  <button class="btn small" onclick={()=>pendingRemoval=''}>Cancel</button>
                {:else}
                  <div class="owner" style:border-left-color={t.color}>
                    <button class="route" title="Edit territory" onclick={()=>outline(t)}>{t.name}</button>
                    {#if faction}<button class="owner-link" title="Open faction beside map" onclick={()=>beside(faction.id)}>{faction.title} ↗</button>{/if}
                  </div>
                  <button class="btn icon small ghost" title={t.hidden?'Show territory':'Hide territory'} onclick={()=>{t.hidden=!t.hidden;touch()}}><Icon name={t.hidden?'eye-off':'eye'} size={14}/></button>
                  <button class="btn icon small ghost" title="Remove territory" onclick={()=>pendingRemoval=t.id}><Icon name="trash-2" size={14}/></button>
                {/if}
              </div>
            {:else}
              <p>Trace a realm or district. Assign a faction and mark disputed borders with a dashed line.</p>
            {/each}
          {/if}
        </section>
      {/if}
      {#if routesOpen&&!compact}
        <section class="card glass routes">
          <div class="row">
            <h3 class="display">{drawing==='scale'?'Map scale':drawing?'Plot route':'Routes'}</h3>
            {#if drawing}<button class="btn icon small ghost hide-tools" title="Minimise drawing tools" onclick={()=>compact=true}><Icon name="minus" size={15}/></button>{/if}
            <button class="btn icon small ghost" title={drawing?'Cancel':'Close routes'} onclick={toggleRoutes}><Icon name="x" size={15}/></button>
          </div>
          {#if drawing}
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
              <p>Click the map or a pin for each stop. Stops on a pin move with it. Drag a point to adjust it or click to remove it.</p>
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
                <label class="settlements"><input type="checkbox" checked={allRough(draft)} indeterminate={!allRough(draft)&&draft.slice(1).some(p=>p.rough)}
                  onchange={e=>{for(const p of draft.slice(1))p.rough=e.currentTarget.checked}}/>Difficult terrain throughout · half speed</label>
                {#if draft.length>2}
                  <div class="stretches">
                    {#each draft.slice(1) as p,i}
                      <label class="settlements"><input type="checkbox" checked={!!p.rough} onchange={e=>p.rough=e.currentTarget.checked}/>
                        {stopName(draft[i],i)} to {stopName(p,i+1)}<small>{map.data.scale?describe([draft[i],p],aspect,map.data.scale):''}</small></label>
                    {/each}
                  </div>
                {/if}
              {/if}
              {#if !validPace(pace)}<p role="alert">Enter a positive speed and 1–24 whole hours.</p>{/if}
            {/if}
            <div class="row">
              <button class="btn small" disabled={!draft.length} onclick={()=>draft.pop()}><Icon name="undo-2" size={14}/>Last point</button>
              <button class="btn primary small" disabled={drawing==='scale'?!calibration:draft.length<2||!validPace(pace)} onclick={commit}>{drawing==='scale'?'Save scale':'Save route'}</button>
            </div>
          {:else}
            <p>{map.data.scale?'Map width · '+Number(map.data.scale.perWidth.toFixed(2))+' '+map.data.scale.unit:'Set a scale to measure journeys on this map.'}</p>
            <div class="row">
              <button class="btn small" onclick={()=>begin('scale')}><Icon name="ruler" size={14}/>Set scale</button>
              <button class="btn small primary" onclick={()=>begin('route')}><Icon name="plus" size={14}/>Plot route</button>
            </div>
            {#each map.data.routes??[] as r (r.id)}
              <div class="row journey">
                {#if pendingRemoval===r.id}
                  <button class="btn small danger" onclick={()=>{
                    if(map){map.data.routes=map.data.routes?.filter(t=>t.id!==r.id);touch()}
                    pendingRemoval=''
                  }}>Delete route</button>
                  <button class="btn small" onclick={()=>pendingRemoval=''}>Cancel</button>
                {:else}
                  <button class="route" title="Edit route" onclick={()=>begin('route',r)}>{r.name}<small>{describe(r.points,aspect,map.data.scale)}</small>{#if map.data.scale}<small>{journey(r.points,aspect,map.data.scale,r.pace)} · {(r.pace??walking(map.data.scale)).hours} hr/day</small>{/if}</button>
                  <button class="btn icon small ghost" title={r.hidden?'Show route':'Hide route'} onclick={()=>{r.hidden=!r.hidden;touch()}}><Icon name={r.hidden?'eye-off':'eye'} size={14}/></button>
                  <button class="btn icon small ghost" title="Remove route" onclick={()=>pendingRemoval=r.id}><Icon name="trash-2" size={14}/></button>
                {/if}
              </div>
            {/each}
          {/if}
        </section>
      {/if}
      {#if gazetteer && !selected}
        <div class="card glass">
          <div class="section-head"><h3 class="display">Map index</h3>
            <button class="btn icon small ghost" title="Close map index" onclick={()=>gazetteer=false}><Icon name="x" size={16}/></button>
          </div>
          <input class="input" placeholder="Find a pin" bind:value={search}/>
          <label class="settlements"><input type="checkbox" bind:checked={onlyPlaces}/> Settlements only</label>
          {#if layers.length}
            <div class="layer-list">
              <span class="label">Pin layers</span>
              {#each layers as [layer,n]}
                <button class="crumb" aria-pressed={!hidden.has(layer)} title={(hidden.has(layer)?'Show ':'Hide ')+layer} onclick={()=>toggleLayer(layer)}>
                  <Icon name={hidden.has(layer)?'eye-off':'eye'} size={14}/>{layer}<small>{n}</small>
                </button>
              {/each}
            </div>
          {/if}
          {#each map.data.pins.filter(matchesPin) as p}
            <button class="crumb" onclick={()=>locate(p)}>{#if hidden.has(p.layer?.trim()??'')}<Icon name="eye-off" size={13}/>{/if}<Icon name={symbolOf(p)} size={14}/>{nameOf(p)||'Unnamed pin'}</button>
          {:else}<p class="muted">{search||onlyPlaces?'No matching pins.':'Double-click a place on the map to mark it.'}</p>{/each}
        </div>
      {/if}
      {#if selected}
        {@const pg = pageOf(selected)}
        {@const t = pg ? app.typeById.get(pg.type_id) : undefined}
        <div class="card glass place" class:left={!editing&&nat.w*selected.x*view.k+view.x>size.w-345 && size.w>650}>
          {#if !editing}
            <button class="close-place" title="Close place" onclick={()=>sel=null}><Icon name="x" size={15}/></button>
            <div class="card-head"><PlaceHead kind={pg?.subtype||t?.name||'Landmark'} title={nameOf(selected)||'Unnamed pin'} icon={symbolOf(selected)}
              colour={colorOf(selected)} at={look.frame?gridRef(selected,grid):''} picture={pg?.banner?app.asset(pg.banner):''}/></div>
          {/if}
          {#if editing}
            {#key selected.id}
              {@const target=selected}
              <PinLink pin={target} page={pg} attach={p=>attach(target,p)}/>
            {/key}
            <span class="label">Nested map</span>
            <select class="input" aria-label="Nested map" bind:value={selected.map} onchange={touch}>
              <option value={undefined}>None</option>
              {#each all.filter(m=>!blocked.has(m.id)||m.id===selected?.map) as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
            </select>
            {#if !child}<button class="btn small" disabled={creating} onclick={()=>createInside(selected!)}><Icon name="image-plus" size={14}/>Create nested map</button>{/if}
            {#if !pg}
              <span class="label">Name</span>
              <input class="input" bind:value={selected.label} oninput={touch} placeholder="What's here?" />
            {/if}
            <span class="label">Landmark</span>
            <div class="marks">
              <button class:on={!selected.symbol} onclick={()=>{selected!.symbol=undefined;touch()}}>Auto</button>
              {#each marks as symbol}
                <button class:on={symbol===selected.symbol} title={symbol} onclick={()=>{selected.symbol=symbol;touch()}}><Icon name={symbol} size={15}/></button>
              {/each}
            </div>
            <span class="label">Colour</span>
            <div class="sw">
              {#each SWATCHES as c}
                <button class="s" class:on={(selected.color ?? '') === c} style:background={c || 'transparent'} title={c ? c : 'Match the page type'} onclick={() => ((selected.color = c || undefined), touch())}>{#if !c}<Icon name="x" size={11} />{/if}</button>
              {/each}
            </div>
            <div class="pin-options">
              <label>Custom ink<input type="color" value={colorOf(selected).startsWith('#')?colorOf(selected):finishes.vellum.route} onchange={e=>{selected!.color=e.currentTarget.value;touch()}}/></label>
              <label>Pin layer<input class="input" list="pin-layers" maxlength="64" placeholder="e.g. Trade" bind:value={selected.layer} oninput={touch}/></label>
              <datalist id="pin-layers">{#each layers as [key]}<option value={key}></option>{/each}</datalist>
              <label>Shape<select class="input" aria-label="Shape" bind:value={selected.shape} onchange={touch}>
                <option value={undefined}>Map default</option><option value="seal">Seal</option><option value="drop">Drop</option><option value="shield">Shield</option><option value="dot">Dot</option>
              </select></label>
              <label>Show name<select class="input" aria-label="Show name" bind:value={selected.nameMode} onchange={touch}>
                <option value={undefined}>Map default</option><option value="always">Always</option><option value="hover">On hover</option>
              </select></label>
              <label>Prominent<input type="checkbox" bind:checked={selected.major} onchange={touch}/></label>
            </div>
            <div class="row">
              <button class="btn small danger" onclick={() => removePin(selected.id)}><Icon name="trash-2" size={13} /> Remove pin</button>
              <button class="btn small" onclick={() => editing=false}>Done</button>
            </div>
          {:else}
            {#if pg?.summary}<p class="sum">{pg.summary}</p>{/if}
            {#if facts.length}
              <dl class="ledger">{#each facts as f}<div><dt>{f.label}</dt><dd>{f.value}</dd></div>{/each}</dl>
            {/if}
            {#if standing?.pin?.id===selected.id}
              <p class="party-here"><PartyFlag size={26}/><span>The party is here{#if !standing.exact&&spot?.name}<small>{nameNow(spot)}</small>{/if}</span></p>
            {:else if trips.length}
              <div class="trips">
                {#each trips as t}<div><span>{t.label}</span><strong>{t.time}</strong><small>{t.far}</small></div>{/each}
                <small>From the party, walking 8 hours a day</small>
              </div>
            {/if}
            {#if child}
              <button class="portal" title={'Open '+child.name} onclick={()=>travel(child!.id,[...path,id])}>
                {#if child.image}<MapPreview image={child.image} pins={index.find(m=>m.id===child.id)?.pins??[]} party={partyOn(child.id,index.find(m=>m.id===child.id)?.pins??[],index,spot,()=>false)}/>{/if}
                <span class="enter"><Icon name="map" size={17}/><span><small>Open its map</small>{child.name}</span><Icon name="chevron-right" size={16}/></span>
              </button>
            {:else if selected.map}
              <small>Linked map unavailable. Edit this pin to relink it.</small>
            {/if}
            {#if pg}
              {#key pg.id}<PlaceLinks {beside} id={pg.id} pins={new Set(placed.keys())} locate={id=>{const pin=placed.get(id);if(pin)locate(pin)}}/>{/key}
            {/if}
            <div class="row">
              {#if pg}<button class="btn small primary" onclick={e=>e.shiftKey||e.ctrlKey||e.metaKey?beside(pg.id):leave(pg.id)}>Open page</button>{/if}
              {#if pg}<button class="btn icon small" title="Open note beside map" onclick={()=>beside(pg.id)}><Icon name="columns-2" size={15}/></button>{/if}
              <button class="btn small" onclick={()=>editing=true}>{pg?'Edit pin':'Attach note'}</button>
{#if standing?.pin?.id!==selected.id&&nameOf(selected)}<button class="btn small" title="Also sets the location on the Party page" onclick={()=>moveParty(selected!)}><Icon name="flag" size={14}/>Move party here</button>
              {:else if child&&standing?.pin?.id===selected.id}<button class="btn small" onclick={()=>travel(child!.id,[...path,id],spot?.map===child!.id?'party':'place-party')}><Icon name="flag" size={14}/>{spot?.map===child.id?'Find them inside':'Place them inside'}</button>{/if}
            </div>
          {/if}
        </div>
      {/if}

      <div class="dock glass">
        <button class="btn icon small ghost" title="Zoom out" onclick={() => wheel(Object.assign(new WheelEvent('wheel', { deltaY: 200, clientX: size.w / 2 + el!.getBoundingClientRect().left, clientY: size.h / 2 + el!.getBoundingClientRect().top })))}><Icon name="minus" size={14} /></button>
        <span class="zoom">{Math.round(view.k * 100)}%</span>
        <button class="btn icon small ghost" title="Zoom in" onclick={() => wheel(new WheelEvent('wheel', { deltaY: -200, clientX: size.w / 2 + el!.getBoundingClientRect().left, clientY: size.h / 2 + el!.getBoundingClientRect().top }))}><Icon name="plus" size={14} /></button>
        <button class="btn icon small ghost" title="Fit" onclick={() => (fit(), touch())}><Icon name="maximize" size={14} /></button>
      </div>
      {#if measuring}
        <div class="measure-bar glass">
          <strong>{measured||'Drag a line or click two points'}</strong>
          <button class="btn small" onclick={adjust}>{map.data.scale?'Adjust scale':'Set scale'}</button>
          {#if draft.length}<button class="btn icon small ghost" title="Clear line" onclick={()=>draft=[]}><Icon name="rotate-ccw" size={14}/></button>{/if}
          <button class="btn small ghost" onclick={toggleMeasure}>Done</button>
        </div>
      {:else if placing||drawing||editing||posting}
      <p class="hint muted">
        {placing?'Click a spot to mark this place. Esc cancels.':posting?'Click a pin or any spot to put the party there. Esc cancels.':drawing?'Click places or pins · Backspace undoes a point · Esc cancels':'Click the map to drop a pin. Drag pins to move them. Delete removes the selected pin.'}
      </p>
      {:else}
        <div class="foot">
          {#if look.compass||scaleBar}
            <div class="legend">
              {#if look.compass}<Rose size={58}/>{/if}
              {#if scaleBar}<div class="scale" style:width={scaleBar.pixels+'px'}>{scaleBar.text}<span><i></i><i></i><i></i><i></i></span></div>{/if}
            </div>
          {/if}
          <div class="whereabouts" aria-label="Party location">
            <PartyFlag size={34}/>
            <div class="where-now">
              <small>Where the party is</small>
              {#if standing}<button title="Find the party on this map" onclick={()=>{findParty();if(standing?.pin)sel=standing.pin.id}}>{nameNow(desk.location)}{#if spot?.name}<i>›</i>{nameNow(spot)}{/if}</button>
              {:else if spot}<button title="Open the map they are on" onclick={()=>travel(spot!.map,[],'party')}>{nameNow(desk.location)}{#if spot.name}<i>›</i>{nameNow(spot)}{/if}</button>
              {:else}<strong>{desk.location?nameNow(desk.location):'Not on a map yet'}</strong>{/if}
            </div>
            {#if moved}<button class="btn small ghost" title="Put the party back where they were" onclick={undoMove}><Icon name="undo-2" size={14}/>Undo</button>{/if}
            {#if !standing}<button class="btn small" class:primary={homeHere||!desk.location} onclick={()=>{sel=null;gazetteer=false;styling=false;borders=false;routesOpen=false;posting=true}}>{homeHere?'Place them here':'Place party'}</button>
            {:else if !standing.exact&&standing.pin?.map&&all.some(m=>m.id===standing!.pin!.map)}<button class="btn small" onclick={()=>travel(standing!.pin!.map!,[...path,id],spot&&spot.map!==id?'party':'place-party')}>{spot&&spot.map!==id?'Follow them in':'Place them inside'}</button>
            {:else if standing.exact&&standing.pin?.map&&all.some(m=>m.id===standing!.pin!.map)}<button class="btn small" onclick={()=>travel(standing!.pin!.map!,[...path,id],'place-party')}>Place them inside</button>{/if}
          </div>
        </div>
      {/if}
    {/if}
  {/if}
</div>

<style>
  .map-screen {
    position: relative;
    height: 100%;
    overflow: hidden;
    background: var(--bg-app);
  }
  .bar {
    position: absolute;
    z-index: 5;
    top: 16px;
    left: 16px;
    right: 16px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
  }
  .crumb {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--ink-2);
    font-size: 14px;
    padding: 4px 6px;
    border-radius: 6px;
  }
  .crumb:hover {
    color: var(--ink);
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .sep {
    color: var(--ink-3);
  }
  .name {
    background: none;
    border: none;
    color: var(--ink);
    font-size: 20px;
    min-width: 120px;
    flex:1;width:12%;
    padding: 2px 4px;
    border-radius: 6px;
  }
  .name:focus {
    outline: 1px solid var(--line-strong);
  }
  .stretches{display:grid;gap:4px;max-height:150px;overflow:auto;padding-left:14px}
  .stretches small{margin-left:auto;color:var(--ink-2);white-space:nowrap}
  .routes .row{align-items:center;justify-content:space-between}
  .routes p{font-size:14px;margin:4px 0;color:var(--ink-2)}
  .routes strong{font:600 21px var(--font-display);color:var(--accent)}
  .routes select{width:85px}
  .routes input{min-width:0}
  .journey{border-top:1px solid var(--line);padding-top:9px}
  .route{flex:1;text-align:left;overflow-wrap:anywhere;color:var(--ink);font:600 17px var(--font-display)}
  .route:hover{color:var(--accent)}
  .route small{display:block;color:var(--ink-2);font:13px var(--font-ui)}
  .handle{position:absolute;z-index:2;width:14px;height:14px;border-radius:50%;background:var(--brass);border:2px solid var(--bg-note);cursor:move;box-shadow:0 0 0 1px var(--ink)}
  .handle:hover{background:var(--accent)}
  .placement{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--accent)}
  .settlements{display:flex;gap:6px;align-items:center;font-size:13px;padding:4px 0}
  .ledger{margin:2px 0;font-size:13.5px}
  .ledger div{display:flex;align-items:baseline;gap:7px;padding:4px 0}
  .ledger dt{color:var(--ink-2);display:flex;flex:1 0 auto;align-items:baseline;gap:7px;max-width:55%}
  .ledger dt::after{content:"";flex:1;min-width:14px;border-bottom:1px dotted var(--line-strong)}
  .ledger dd{margin:0;font-weight:600;text-align:right;overflow-wrap:anywhere}
  .tracks{position:absolute;inset:0;pointer-events:none}
  .bar .crumb{max-width:15%;overflow:hidden;white-space:nowrap}
  .btn.on {
    color: var(--accent);
  }
  .stage {
    position: absolute;
    inset: 0;
    cursor: grab;
    touch-action: none;
    background-color: var(--bg-app);
    background:color-mix(in srgb,var(--binding) 85%,var(--chart-paper));
  }
  .stage.editing {
    cursor: crosshair;
  }
  .layer {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  .layer img {
    display: block;
    max-width:none;
    user-select: none;
    box-shadow:0 3px 20px #0005;
  }
  .sheet{position:absolute;left:0;top:0;pointer-events:none}
  .layer.framed img{box-shadow:none}
  [data-wash=aged]>img{filter:sepia(.5) saturate(.85) contrast(.96)}
  [data-wash=ink]>img{filter:grayscale(1) sepia(.42) contrast(1.12) brightness(1.06)}
  .pin {
    position: absolute;
    width: 0;
    height: 0;
    transform-origin: 0 0;
    cursor: pointer;
  }
  .pin.dimmed{opacity:.15;pointer-events:none}
  .editing .pin {
    cursor: move;
  }
  .pin.major .seal{outline:2px solid var(--chart-edge);outline-offset:2px}
  .pin:is(:hover,:focus-visible,.sel,.target) .seal{outline:3px solid var(--chart-ink);outline-offset:2px}
  .pin.nested::after{content:"›";font:600 16px/14px var(--font-display);position:absolute;right:calc(.29*var(--size));bottom:0;width:15px;height:15px;background:var(--chart-ink);color:var(--chart-paper);border:1px solid var(--chart-paper);border-radius:50%}
  .pin.quiet:not(:hover,:focus-visible) .pl,.pin:has(.peek) .pl{visibility:hidden}
  .pin:focus-visible,.pin:hover{z-index:2}
  .bar .trail .crumb :global(svg){flex-shrink:0}
  .card .crumb{text-align:left;overflow-wrap:anywhere}
  .card .crumb :global(svg){flex-shrink:0}
  .peek{
    position:absolute;left:calc(var(--size)*.5 + 16px);top:calc(var(--size)*-1 - 14px);width:262px;text-align:left;pointer-events:none;z-index:3;
    color:var(--chart-ink);background:var(--chart-paper);border:1px solid var(--chart-edge);box-shadow:0 0 0 3px var(--chart-paper),0 0 0 4px var(--chart-edge),0 6px 16px #0005;
    font:13.5px/1.45 var(--font-ui);overflow-wrap:anywhere
  }
  /* The pointer sits level with the marker. */
  .peek::before{content:"";position:absolute;left:-10px;top:calc(var(--size)*.5 + 6px);width:13px;height:13px;background:var(--chart-paper);border:solid var(--chart-edge);border-width:0 0 1px 1px;transform:rotate(45deg)}
  .peek.north{top:auto;bottom:-14px}
  .peek.north::before{top:auto;bottom:calc(var(--size)*.5 + 6px)}
  .peek.west{left:auto;right:calc(var(--size)*.5 + 16px)}
  .peek.west::before{left:auto;right:-10px;border-width:1px 1px 0 0}
  .peek-body{display:grid;gap:6px;padding:11px 14px 12px}
  .peek-body:empty{display:none}
  .gist{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden;font:15px/1.4 var(--font-display)}
  .peek em{display:flex;align-items:center;gap:7px;font-style:normal}
  .gist+em{border-top:1px solid var(--chart-edge);padding-top:7px}
  .marks{display:flex;flex-wrap:wrap;gap:2px}
  .marks button{padding:5px;color:var(--ink)}
  .marks button.on,.marks button:hover{color:var(--accent);background:var(--bg-input)}
  .foot{position:absolute;z-index:4;bottom:16px;left:16px;right:calc(180px + var(--pet-clearance,16px));display:flex;flex-wrap:wrap-reverse;align-items:stretch;gap:8px;pointer-events:none}
  .legend,.whereabouts{display:flex;align-items:center;gap:8px;background:var(--chart-paper);color:var(--chart-ink);border:1px solid var(--chart-edge);outline:1px solid var(--chart-edge);outline-offset:-4px;padding:6px 14px;box-shadow:0 2px 6px #0003}
  .legend{--rose-ground:var(--chart-paper)}
  .scale{font:600 13px var(--font-display);text-align:center;white-space:nowrap;margin:4px}
  .scale span{display:flex;height:7px;border:1px solid;margin-top:4px}
  .scale i{flex:1}.scale i:nth-child(odd){background:currentColor}
  .whereabouts{pointer-events:auto;min-width:0;max-width:100%;gap:11px}
  .whereabouts .btn{flex:none}
  .whereabouts .btn:not(.primary){color:var(--chart-ink);background:none;border-color:var(--chart-edge)}
  .whereabouts .btn.ghost{border-color:transparent}
  .whereabouts .btn:not(.primary):hover{background:color-mix(in srgb,var(--chart-ink) 10%,transparent)}
  .where-now{display:grid;gap:1px;min-width:0}
  .where-now small{font:12px var(--font-ui)}
  .where-now :is(button,strong){font:600 18px/1.2 var(--font-display);text-align:left;color:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .where-now button:hover{text-decoration:underline}
  .where-now i{font-style:normal;margin:0 6px;opacity:.65}
  .card.settings{width:min(344px,calc(100% - 32px))}
  .card.glass{background:var(--bg-raised);border-top:3px solid var(--accent)}
  .card.place:has(.card-head){border-top:1px solid var(--line-strong);padding-top:0}
  .card-head{margin:0 -16px 4px}
  .card-head :global(.plate){padding-right:44px}
  .card-head :global(.picture + .plate){padding-right:17px}
  .section-head,.pin-options label,.layer-list button{display:flex;justify-content:space-between;align-items:center;gap:8px}
  .settings label,.settings small,.pin-options{font:13px var(--font-ui);color:var(--ink-2)}
  .settings label input{display:block;width:100%;margin-block:5px}
  .pin-options,.layer-list{display:grid;gap:7px;padding:10px 0;border-block:1px solid var(--line);margin-block:6px}
  .pin-options .input{width:62%;height:29px;padding:0 6px;font-size:13px}
  .pin-options input[type=color]{background:transparent;border:1px solid var(--line-strong);width:38px;height:24px}
  .layer-list button{overflow-wrap:anywhere;text-align:left}
  .layer-list button small{margin-left:auto}
  .layer-list button[aria-pressed=false]{text-decoration:line-through;color:var(--ink-2)}
  .card {
    --heading-margin:-14px -16px 5px;
    position: absolute;
    z-index: 6;
    top: 76px;
    right: 16px;
    width: 300px;max-height:calc(100% - 92px);overflow-y:auto;
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    overflow: auto;
  }
  .card h3 {
    margin: 0;
    font-size: 24px;
  }

  .sum {
    margin: 4px 0;
    color: var(--ink-2);
    font-size: 15px;
  }
  .card .label {
    margin-top: 4px;
  }
  .row {
    display: flex;flex-wrap:wrap;
    gap: 6px;
    margin-top: 8px;
  }
  .sw {
    display: flex;
    gap: 6px;
  }
  .s {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 1px solid var(--line-strong);
    display: grid;
    place-items: center;
    color: var(--ink-3);
  }
  .s.on {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }
  .dock {
    position: absolute;
    z-index: 5;
    bottom: 16px;
    right:var(--pet-clearance,16px);
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 8px;
    border-radius: 999px;
  }
  .zoom {
    font-size: 12.5px;
    color: var(--ink-2);
    min-width: 44px;
    text-align: center;
  }
  .measure-bar{position:absolute;bottom:16px;left:16px;max-width:calc(100% - 206px - var(--pet-clearance,16px));display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 10px;background:var(--bg-raised);font-size:13px}
  .reading{position:absolute;pointer-events:none;white-space:nowrap;z-index:3;padding:5px 10px;background:var(--bg-note);border:1px solid var(--accent);color:var(--accent);font:600 16px var(--font-display)}
  .hint {
    position: absolute;
    z-index: 4;
    bottom: 16px;max-width:calc(100% - 206px - var(--pet-clearance,16px));background:var(--bg-note);padding:6px;pointer-events:none;
    left: 18px;
    margin: 0;
    font-size: 13px;
    font-style: italic;
  }
  .empty {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: var(--ink-3);
  }
  .empty h2 {
    margin: 4px 0 0;
    color: var(--ink);
  }
  .empty p {
    margin: 0 0 8px;
  }
  .map-screen{container-type:inline-size;--bar-height:76px}
  .bar{flex-wrap:wrap}
  .trail,.tools{display:flex;align-items:center;gap:6px;min-width:0;white-space:nowrap}
  .trail{flex:1;overflow-x:auto;scrollbar-width:thin}
  .bar .trail .crumb{font-size:13px;max-width:128px;flex:none;display:block;text-overflow:ellipsis}
  .bar .trail .crumb:first-child{display:flex;max-width:none}
  .bar .trail .name{font-size:20px;min-width:115px}
  .tools{flex-wrap:wrap}
  .tools .btn{white-space:nowrap}
  .card{top:var(--bar-height);max-height:calc(100% - var(--bar-height) - 68px);width:min(320px,calc(100% - 32px));overscroll-behavior:contain}
  .card>*{flex-shrink:0}
  .card.left{right:auto;left:16px}
  .card :global(.ib-title){padding-right:40px}
  .close-place{position:absolute;z-index:2;top:12px;right:12px;color:var(--ink);background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:50%;width:26px;height:26px;display:grid;place-items:center;padding:0}
  .enter,.owner-link,.territories .row,.estimate{display:flex;gap:10px;align-items:center}
  .portal{display:block;background:var(--bg-note);border:1px solid var(--line-strong);padding:0;color:var(--accent);text-align:left;margin-block:4px}
  .portal .enter{padding:10px 12px;border-top:1px solid var(--line-strong)}
  .enter span{font:600 18px var(--font-display);flex:1;overflow-wrap:anywhere}
  .portal small{display:block;color:var(--ink-2);font:600 10px var(--font-ui);letter-spacing:.08em;text-transform:uppercase;margin-bottom:4px}
  .portal:hover{border-color:var(--accent)}
  .territories .row,.estimate{justify-content:space-between}
  .territories label,.pace label{font:13px var(--font-ui);color:var(--ink-2)}
  .territories .input,.pace .input{width:100%;margin-block:5px}
  .territories p{font-size:14px;margin:5px 0;color:var(--ink-2);line-height:1.45}
  .owner{padding-left:8px;border-left:4px solid;flex:1;min-width:0}
  .owner-link{color:var(--accent);font-size:13px;margin-top:4px;overflow-wrap:anywhere;text-align:left}
  .settlements input{accent-color:var(--accent)}
  .hide-tools{margin-left:auto}
  .midpoint{position:absolute;z-index:2;width:16px;height:16px;background:var(--bg-raised);color:var(--accent);border:1px solid var(--line-strong);border-radius:50%;font:600 14px/14px var(--font-ui)}
  .midpoint:hover{background:var(--accent);color:var(--accent-ink)}
  .draw-mini{position:absolute;left:16px;bottom:62px;padding:4px;display:flex;align-items:center;gap:12px;font-size:13px}
  .regions{position:absolute;inset:0;pointer-events:none}
  .area-name{position:absolute;pointer-events:none;text-align:center;white-space:nowrap;font:600 17px/1.2 var(--font-display);letter-spacing:.09em;text-transform:uppercase;color:var(--on-art);text-shadow:0 1px 3px var(--binding),1px 0 3px var(--binding),-1px 0 3px var(--binding);overflow-wrap:anywhere}
  .road-name{font-family:var(--font-display);font-weight:600;letter-spacing:.03em;fill:var(--chart-ink);stroke:var(--chart-paper);stroke-linejoin:round;paint-order:stroke;text-rendering:geometricPrecision}
  .party-mark{position:absolute;z-index:2;width:0;height:0;transform-origin:0 0;cursor:grab;touch-action:none}
  .party-mark :global(.party-standard){position:absolute;left:-6px;bottom:-3px}
  .party-mark:focus-visible{outline:none}
  .party-mark:is(:hover,:focus-visible) :global(.party-standard path:nth-of-type(1)){stroke:var(--brass)}
  .party-mark.lifted{cursor:grabbing;z-index:4}
  .haul{position:absolute;left:14px;top:8px;white-space:nowrap;background:var(--chart-paper);color:var(--chart-ink);border:1px solid var(--chart-edge);padding:5px 10px;font:600 16px/1.25 var(--font-display);text-align:left}
  .haul small{display:block;font:13px var(--font-ui)}
  .trek{fill:none;stroke:var(--route-ink);stroke-linecap:round}
  .party-here{display:flex;align-items:center;gap:9px;margin:4px 0;font:600 17px/1.25 var(--font-display)}
  .party-here small{display:block;font:13px var(--font-ui);color:var(--ink-2)}
  .trips{display:flex;flex-wrap:wrap;margin-block:6px;border:1px solid var(--line-strong);background:var(--bg-note);font-size:13px;color:var(--ink-2)}
  .trips div{flex:1;display:grid;gap:2px;padding:9px 12px}
  .trips div+div{border-left:1px solid var(--line-strong)}
  .trips strong{font:600 19px/1.15 var(--font-display);color:var(--ink)}
  .trips>small{flex:1 0 100%;border-top:1px solid var(--line-strong);padding:6px 12px}
  .area-name small{display:block;font:500 12px var(--font-ui);text-transform:none;letter-spacing:.02em;margin-top:2px}
  .pace{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .estimate{padding:9px 0;margin-block:4px;border-block:1px solid var(--line)}
  .estimate span{font:600 16px var(--font-display);white-space:nowrap}
  .journey .route small{margin-top:3px}
  .pin.sel,.pin:hover{z-index:1}

  @container (max-width:1130px){
    .bar .tools .btn{padding-inline:6px}
    .bar.deep .trail{flex-basis:100%}

  }
  @container (max-width:1000px){
    .bar .trail{flex-basis:100%}

    .bar .trail .crumb{max-width:98px}
  }
  @container (max-width:690px){
    .bar .tools{max-width:100%}
    .bar .tools button{flex:none}
    .bar .trail .name{min-width:90px}
    .bar .tools :global(svg){display:none}
    .bar .tools{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin}
    .bar .tools button{font-size:12px;padding-inline:4px}
    .bar .trail .crumb{max-width:75px}
    .legend{display:none}
    .foot{bottom:62px;right:16px}
    .hint{display:none}
    .measure-bar{bottom:62px;max-width:calc(100% - 32px)}
  }
</style>
