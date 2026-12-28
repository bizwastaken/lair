<script lang="ts">
  import {untrack,type Snippet} from 'svelte';
  import {app} from '../../lib/store.svelte';
  import {api} from '../../lib/api';
  import {beforeClosing} from '../../lib/unsaved';
  import {initiative, type Combatant} from '../../lib/tools/initiative.svelte';
  import {detached} from '../../lib/panes.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import type {BattleMap} from '../../lib/types';
  import {newScene,freshSight,untouched,place,calibrate,distance,squareCenter,squares,pathCells,areaInks,areaStart,areaEnd,areaSize,slideArea,roomWalls,type Area,type AreaKind,type MapNote,type Scene,type Point,type Token,type Stroke,type Wall} from './scene';
  import {bendTo,nearest,opening,openWall,part,roundWall,wallAt,wallPath,type Run} from './walls';
  import {sightOutline,outlinePath,crosses,cutWalls} from './sight';
  import {circlePath,reaches,shapePath,squaresAlong,type Reach} from './fog';
  import {bounds,free,glide as glideTo,settle,stopped,type Bounds} from './glide';
  import {camera,slideView,tvBox,zoomRange} from './tvView';
  import MapBackdrop from '../../lib/maps/MapBackdrop.svelte';
  import {onPixel} from '../../lib/screenFit';
  import SceneryBackdrop from './SceneryBackdrop.svelte';
  import {ownKey,sceneryPicture} from './scenery';
  import {tv} from './tv.svelte';
  import Mist from './Mist.svelte';
  import Wheel from '../../lib/components/Wheel.svelte';
  import {zoomFactor,type Choice} from '../../lib/wheel';
  import AreaMark from './AreaMark.svelte';
  import ToolRail,{type RailGroup} from './ToolRail.svelte';
  import ToolBar from './ToolBar.svelte';
  import NoteCard from './NoteCard.svelte';
  import WallPart from './WallPart.svelte';
  import WallCard from './WallCard.svelte';
  import {mapPicture} from './picture';
  import MovingMap from '../../lib/components/MovingMap.svelte';
  import {isMoving} from '../../lib/moving';
  import {defaultGround,groundOf,isWide,tvSquares} from './grounds';
  import {barrierName,matchAll,shutters,wallStyles,type WallStyle} from './barriers';
  import {along} from './walls';
  import {changePart,freeSpan,kindAt,lasting,moveEnd,moveJoint,pieceAt,replacePart,slidePart,span as cells,stops,trace,wallKind,type Span,type WallKind} from './wallEdit';
  import {showMenu,type MenuItem} from '../../lib/contextmenu.svelte';
  import {covered,kindOf,markerSize,noteKinds,noteName,noteSpot,setKind,type NoteKind} from './notes';
  import VttSettings from './VttSettings.svelte';
  import Weather from './Weather.svelte';
  import {sceneWeather} from '../../lib/tools/sceneWeather.svelte';
  import {lights,setWeather,weatherIcons,weathers,type Weather as WeatherKind} from './light';
  import {readStart,readTable,startFrom} from './tablePrefs';
  import {relink} from '../../lib/links';

  let {map,settings=$bindable(false),basics}:{map?:BattleMap;settings?:boolean;basics?:Snippet}=$props();
  const key=untrack(()=>'battle.'+(map?.id??'blank'));
  /** The grounds that come with the app start at the TV's size. */
  function startSize():Partial<Scene>{
    const kept=app.settings[key] as Scene|undefined;
    if(map)return !kept&&isWide(map.image)?{grid:tvSquares.across}:{};
    const ground=defaultGround(kept);
    return ground!==undefined&&kept?.ground===undefined?{ground,grid:tvSquares.across,dx:0,dy:0}:{ground};
  }
  let scene=$state<Scene>({...newScene(),...untrack(()=>app.settings[key]?{}:readStart(app.settings.vttStartV1)),...freshSight(structuredClone($state.snapshot(app.settings[key] as Scene|undefined))),...untrack(startSize)});
  const image=$derived(map?map.image:scene.ground);
  const picturePath=$derived(mapPicture(image));
  /** The map's video or GIF. It lies under the drawing, which then leaves its picture out. */
  const moving=$derived(isMoving(image)?image!:'');
  initiative.sync();
  const ownScenery=untrack(()=>ownKey(map?.id??'blank'));
  const behind=$derived(sceneryPicture(scene.scenery,app.settings[ownScenery]));
  const table=$derived(readTable(app.settings.vttV1));
  let height=$state(untrack(()=>!map&&scene.ground===''?1200*tvSquares.down/tvSquares.across:800)), zoom=$state(1), pan=$state({x:0,y:0});
  let picture=$state.raw<HTMLImageElement>(),room=$state({w:0,h:0});
  /** Screen pixels to one map unit, and where the map's corner is. */
  const unit=$derived(Math.min(room.w/1200,room.h/height)*zoom);
  const corner0=$derived({x:room.w/2-(pan.x+600/zoom)*unit,y:room.h/2-(pan.y+height/2/zoom)*unit});
  // While zooming, the picture already drawn is stretched. It is drawn again, sharp, once the zoom rests or has gone far.
  let drawnAt=$state(0);
  $effect(()=>{
    const to=unit,far=to/untrack(()=>drawnAt);
    if(!(far>.5&&far<3)){drawnAt=to;return}
    const rest=setTimeout(()=>drawnAt=to,140);
    return ()=>clearTimeout(rest);
  });
  const mapHeight=$derived(height);
  const glide=$derived(`translate(${onPixel(corner0.x)}px,${onPixel(corner0.y)}px)`+(drawnAt&&drawnAt!==unit?` scale(${unit/drawnAt})`:''));
  let board:HTMLDivElement;
  let panel=$state<HTMLElement>();
  // One card at a time: picking something on the map puts the TV settings away.
  const openSettings=()=>{toTop();settings=true};
  const toTop=()=>{settings=tv.panel=tv.sizing=tv.ruler=false;if(panel)panel.scrollTop=0};
  // The map has the screen to itself. The list is opened when wanted, and this computer remembers it.
  let listing=$state(localStorage.getItem('gamemaster-vtt-list')==='1');
  function list(open:boolean){
    listing=open;if(open)toTop();
    try{localStorage.setItem('gamemaster-vtt-list',open?'1':'')}catch{/* Only this time then. */}
  }
  /** Where the right-click wheel is open, on screen and on the map. */
  let wheel=$state.raw<{x:number;y:number}>();
  let wheelSpot:Point|undefined;
  let current=$state(''), name=$state(''), foe=$state(true), query=$state('');
  const selected=$derived(scene.tokens.find(t=>t.id===current));
  const combat=$derived(initiative.combat.list.find(c=>c.id===selected?.combat));
  const away=$derived(!combat&&selected?.combat?initiative.others.find(f=>f.list.some(c=>c.id===selected.combat)):undefined);
  const size=$derived(1200/scene.grid);
  const roster=$derived(app.pages.filter(p=>['character','creature'].includes(p.type_id) && p.title.toLowerCase().includes(query.trim().toLowerCase())).slice(0,12));
  type Tool='Move'|'Party'|'Measure'|'Area'|'Wall'|'Door'|'Edit'|'Reveal'|'Hide'|'Note'|'Remove';
  const hotkeys={v:'Move',p:'Party',m:'Measure',a:'Area',w:'Wall',d:'Door',e:'Edit',r:'Reveal',h:'Hide',n:'Note',x:'Remove'} as const;
  const kinds:[AreaKind,string,string][]=[['circle','Circle','circle'],['cone','Cone','triangle'],['line','Line','minus'],['square','Square','square']];
  let kind=$state<AreaKind>('circle'),ink=$state<string>(areaInks[0][1]);
  let noteId=$state(''),noteKind=$state<NoteKind>('journal');
  let wide=$state(localStorage.getItem('gamemaster-vtt-note')==='wide');
  const widen=()=>{wide=!wide;localStorage.setItem('gamemaster-vtt-note',wide?'wide':'')};
  const note=$derived(scene.notes.find(n=>n.id===noteId));
  // Walls are traced corner by corner; the chain holds the first and latest corner.
  let chain=$state.raw<{from:Point;last:Point}>(),spacebar=$state(false);
  let build=$state<'wall'|'curve'|'room'|'round'>('wall'),glass=$state(false);
  // A curve's ends are set first, then the pointer bends it. A door or window in a curve follows that wall.
  let style=$state<WallStyle>('solid');
  // The wall, door or window whose settings are open. Undo and cutting make new ones, which closes the card.
  let opened=$state.raw<Wall>();
  const chosen=$derived(opened&&scene.walls.includes(opened)?opened:undefined);
  const alike=(w:Wall)=>scene.walls.filter(v=>!!v.door===!!w.door&&!!v.window===!!w.window).length;
  const dropWall=(w:Wall)=>{scene.walls=scene.walls.filter(v=>v!==w);opened=undefined;picked=undefined;save()};
  const wallReach=()=>Math.max(size*.3,10/unit);
  /** The part of a wall under a point: a whole door or window, or one square of plain wall. */
  function partAt(p:Point,free=false){
    let at=-1,best=wallReach();
    scene.walls.forEach((w,i)=>{const {away}=nearest(w,p);if(away<=best){best=away;at=i}});
    if(at<0)return;
    const line=trace(scene.walls,scene.walls[at]),mine=line.pieces.find(v=>v.wall===scene.walls[at])!,t=nearest(line.run,p).t;
    const cover=(to:number,loose:boolean)=>loose||!scene.snap?freeSpan(line.run,t,to,size):cells(stops(line,scene),t,to);
    return {at,line,t,mine,cover,where:wallKind(mine.wall)==='wall'?cover(t,free):{from:mine.from,to:mine.to}};
  }
  /** Take hold of what Edit was pressed on. Nothing there means the map itself is dragged. */
  function grasp(e:PointerEvent,p:Point){
    const before=picked,walls=scene.walls,line=pickedLine;
    const put=(next:{walls:Wall[];at:number})=>{scene.walls=next.walls;return next.at};
    const end=grips.findIndex(g=>Math.hypot(g.x-p.x,g.y-p.y)*unit<11);
    const back=()=>{scene.walls=walls;picked=before};
    if(line&&end>=0&&!e.shiftKey){
      const inner=end>0&&end<line.pieces.length,start=grips[end],own=line.pieces[inner?(wallKind(line.pieces[end].wall)==='wall'?end-1:end):Math.max(0,end-1)].wall,at=walls.indexOf(own),marks=stops(line,scene);
      grip={back,move:(q,free)=>{
        if(inner){
          const t=nearest(line.run,q).t,low=line.pieces[end-1].from,high=line.pieces[end].to;
          const to=free||!scene.snap?t:marks.filter(v=>v>=low-1e-6&&v<=high+1e-6).reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a);
          scene.walls=moveJoint(walls,line,end-1,to);
        }else scene.walls=moveEnd(walls,start,corner(q,free));
        showPart(at);
      },done:()=>{
        const kept=scene.walls[at];
        scene.walls=scene.walls.filter(lasting);
        const now=scene.walls.indexOf(kept);
        if(now<0)picked=undefined;else showPart(now);
        look();save();
      }};
      return true;
    }
    const hit=partAt(p,e.altKey);
    if(!hit)return false;
    // Pressing a pointer doesn't count clicks, so a double-click is worked out here.
    const again=e.timeStamp-lastPress.at<450&&Math.hypot(e.clientX-lastPress.x,e.clientY-lastPress.y)<6;
    lastPress={at:again?0:e.timeStamp,x:e.clientX,y:e.clientY};
    if(e.shiftKey&&before&&line&&line.pieces.some(v=>v.wall===hit.mine.wall)){
      // Shift stretches what is picked as far as here.
      const t=nearest(line.run,p).t,to=scene.snap&&!e.altKey?cells(stops(line,scene),t,t):{from:t,to:t};
      picked={at:before.at,from:Math.min(before.from,to.from),to:Math.max(before.to,to.to)};
      grip={move:()=>{},back};return true;
    }
    const own=wallKind(hit.mine.wall)!=='wall',already=!!before&&before.at===hit.at&&Math.abs(before.from-hit.mine.from)<1e-6&&Math.abs(before.to-hit.mine.to)<1e-6;
    if(own&&already){
      // A picked door or window slides along its wall.
      const marks=stops(hit.line,scene);
      grip={back,move:(q,free)=>{
        const want=hit.mine.from+nearest(hit.line.run,q).t-hit.t;
        const from=free||!scene.snap?want:marks.reduce((a,b)=>Math.abs(b-want)<Math.abs(a-want)?b:a);
        showPart(put(slidePart(walls,hit.line,hit.mine.wall,from)));
      },done:()=>{look();save()}};
      return true;
    }
    picked={at:hit.at,...again?{from:hit.mine.from,to:hit.mine.to}:hit.where};
    grip={back,move:(q,free)=>{
      const next=hit.cover(nearest(hit.line.run,q).t,free);
      picked={at:hit.at,from:own?Math.min(next.from,hit.mine.from):next.from,to:own?Math.max(next.to,hit.mine.to):next.to};
    }};
    return true;
  }
  /** Pick the whole of one wall, door or window. */
  function showPart(at:number){
    const p=trace(scene.walls,scene.walls[at]).pieces.find(v=>v.wall===scene.walls[at])!;
    picked={at,from:p.from,to:p.to};
  }
  function editPart(p:Point){const hit=partAt(p);mode('Edit');opened=undefined;if(hit)picked={at:hit.at,...hit.where}}
  function turnInto(kind:WallKind){
    if(!picked||!pickedLine||kindAt(pickedLine,picked)===kind)return;
    const {from,to}=picked,middle=along(pickedLine.run,(from+to)/2),next=changePart(scene.walls,pickedLine,picked,kind);
    scene.walls=next.walls;lastPress.at=0;
    if(kind==='wall'){
      // Joined to the wall beside it, but still the same part.
      const line=trace(scene.walls,scene.walls[next.at]),t=nearest(line.run,middle).t,half=(to-from)/2;
      picked={at:next.at,from:Math.max(0,t-half),to:Math.min(1,t+half)};
    }else showPart(next.at);
    look();save();
  }
  function removePart(){
    if(!picked||!pickedLine)return;
    scene.walls=replacePart(scene.walls,pickedLine,picked).walls;picked=undefined;save();
  }
  function curvePart(){
    if(!picked||!pickedLine||!pickedPart)return;
    recurve={line:pickedLine,where:picked};
    line=bending={...pickedPart};
  }
  function partSettings(){
    if(!picked||!pickedLine)return;
    const {from,to}=picked,own=pieceAt(pickedLine,picked);
    if(!own)return;
    if(Math.abs(own.from-from)<1e-6&&Math.abs(own.to-to)<1e-6){openWallCard(own.wall);return}
    // Only this part should change, so it becomes a wall of its own.
    const next=replacePart(scene.walls,pickedLine,picked,{...own.wall,style:own.wall.style??'solid',...part(pickedLine.run,from,to)},false);
    scene.walls=next.walls;showPart(next.at);openWallCard(scene.walls[next.at]);
  }
  function openWallCard(w:Wall){noteId='';current='';toTop();opened=w}
  const drawn1=()=>style==='solid'?{}:{style};
  let bending=$state.raw<Run>(),into:{wall:Wall;from:number;to:number}|undefined;
  let clearing=$state(false),gridOpen=$state(false);
  let hover=$state<Point>();
  let tool=$state<Tool>('Move');
  const building=$derived(tool==='Wall'||tool==='Door'||tool==='Edit');
  // The part of a wall picked with Edit: one wall on its line, and where on that line the part starts and ends.
  let picked=$state.raw<{at:number}&Span>();
  const pickedLine=$derived(picked&&scene.walls[picked.at]?trace(scene.walls,scene.walls[picked.at]):undefined);
  const pickedPart=$derived(picked&&pickedLine?part(pickedLine.run,picked.from,picked.to):undefined);
  /** Ends that can be dragged: of the line, and of every door and window in it. */
  const grips=$derived(pickedLine?[pickedLine.run.a,...pickedLine.pieces.map(p=>along(pickedLine.run,p.to))]:[]);
  /** What a drag with Edit is doing. */
  let grip=$state.raw<{move:(p:Point,free:boolean)=>void;back:()=>void;done?:()=>void}>();
  let lastPress={at:0,x:0,y:0};
  let recurve:{line:ReturnType<typeof trace>;where:Span}|undefined;
  /** What a click with Edit would pick. */
  const hovered=$derived.by(()=>{
    if(tool!=='Edit'||!hover)return;
    if(grips.some(g=>Math.hypot(g.x-hover!.x,g.y-hover!.y)*unit<11))return;
    const hit=partAt(hover);
    return hit&&part(hit.line.run,hit.where.from,hit.where.to);
  });
  const overGrip=$derived(tool==='Edit'&&!!hover&&grips.some(g=>Math.hypot(g.x-hover!.x,g.y-hover!.y)*unit<11));
  let line=$state<Run>(), brush=$state<Stroke>();
  let box=$state<{a:Point;b:Point}>(), reach=$state<Reach>('brush');
  // An outline is drawn in one go, or clicked corner by corner. Holding Alt swaps Reveal and Hide.
  let loop=$state.raw<Point[]>([]),trail:Point[]=[],showing=true;
  const fogging=$derived(tool==='Reveal'||tool==='Hide');
  const within=(p:Point)=>({x:Math.max(0,Math.min(1200,p.x)),y:Math.max(0,Math.min(height,p.y))});
  function closeLoop(){
    if(loop.length>2){scene.strokes.push({path:shapePath(loop),radius:0,reveal:showing,area:true});save()}
    loop=[];
  }
  let shelf=$state('');
  let drag=$state.raw<{sx:number;sy:number;note?:Point;area?:Area;start:Point;origin?:Point;party?:Point;frame?:Point;pointer:number;pan:boolean}>();
  // A token or the party being dragged: where the pointer wants its middle, and what holds it back on the way.
  let aim=$state.raw<Point>(),held:Bounds=free,through=$state(false),loose=$state(false),stuck=$state(false);
  let frameId=0,frameAt=0,seenFrom:Point|undefined;
  /** The one that was just let go or stepped, so it eases into its square. */
  let easing=$state(''),easeTimer:ReturnType<typeof setTimeout>|undefined;
  /** The token moved last lies on top of the others. */
  let topmost=$state('');
  const pile=$derived(topmost?[...scene.tokens].sort((a,b)=>+(a.id===topmost)-+(b.id===topmost)):scene.tokens);
  const mover=()=>drag?.party?scene.party:drag?.origin?selected:undefined;
  const landingFor=(p:Point,cells=1)=>settle(p,loose?{...scene,snap:false}:scene,height,cells,held);
  const landing=$derived(aim&&drag?.party&&scene.party?landingFor(scene.party):aim&&drag?.origin&&selected?landingFor(selected,selected.cells):undefined);
  function ease(id:string){easing=id;clearTimeout(easeTimer);easeTimer=setTimeout(()=>easing='',180)}
  const view=()=>board?.ownerDocument.defaultView??window;
  function chase(){if(!frameId){frameAt=performance.now();frameId=view().requestAnimationFrame(follow)}}
  function follow(){
    frameId=0;
    const it=mover();
    if(!it||!aim)return;
    const now=performance.now(),left=Math.hypot(aim.x-it.x,aim.y-it.y);
    // Close behind the pointer. Coming round a corner it travels there instead of jumping.
    const reach=left*unit<.5?Infinity:left*(1-Math.exp(-Math.max(4,Math.min(50,now-frameAt))/26));
    const next=glideTo(it,aim,through?free:held,reach),moved=Math.hypot(next.x-it.x,next.y-it.y)*unit;
    Object.assign(it,next);
    stuck=!through&&Math.hypot(aim.x-next.x,aim.y-next.y)>size*.6&&stopped(next,aim,held);
    if(drag?.party)uncover();
    if(moved>.05)chase();
  }
  /** Clear the fog square by square as the party goes, not at every point along the way. */
  function uncover(last=false){
    if(!brush||!scene.party)return;
    const spot=landingFor(scene.party),far=seenFrom?Math.hypot(spot.x-seenFrom.x,spot.y-seenFrom.y):size;
    if(last?far<.01:far<size*.5)return;
    seenFrom=spot;
    const path=glance(spot);
    if(path&&!brush.path.includes(path))brush.path+=' '+path;
  }
  /** Let go: go all the way to the pointer, then into the square there. */
  function land(){
    const it=mover();
    if(!it||!aim)return;
    Object.assign(it,glideTo(it,aim,through?free:held));
    if(drag?.party)uncover(true);
    ease(drag?.party?'party':selected!.id);
    Object.assign(it,landingFor(it,drag?.party?1:selected!.cells));
  }
  function letGo(){aim=undefined;stuck=through=loose=false;view().cancelAnimationFrame(frameId);frameId=0}
  function shift(e:KeyboardEvent){if(e.key==='Shift'&&aim){through=e.type==='keydown';chase()}}
  $effect(()=>()=>{clearTimeout(easeTimer);letGo()});
  let failed=$state(false), aligning=$state(false), span=$state(5), brushSize=$state(1.4);
  let amount=$state(1);
  $effect(()=>{if(current)amount=1});
  let past=$state.raw<Scene[]>([]), future=$state.raw<Scene[]>([]);
  let saved=untrack(()=>$state.snapshot(scene));
  let revision=0;
  // The picture sets the map's height, so nothing goes to the TV before it loads.
  let ready=$state(untrack(()=>!image));
  const onTv=$derived(tv.open&&tv.key===key);
  $effect(()=>{
    if(!onTv||!ready)return;
    tv.scene=scene;tv.height=height;tv.image=picturePath;tv.moving=moving;
    tv.live=drag?.party?brush:undefined;
    tv.shape=line&&(tool==='Measure'||tool==='Area')?{...line,area:drawn,label:readout(line.a,line.b)}:undefined;
  });
  $effect(()=>()=>{if(tv.key===key){tv.live=undefined;tv.shape=undefined}});
  const drawn=$derived<Area|undefined>(tool==='Area'&&line?{kind,ink,...line}:undefined);
  const frame=$derived.by(()=>{
    if(!tv.sizing&&(!onTv||tv.setup.mode!=='real'))return;
    const {center,width,height:h}=tvBox({...tv.setup,mode:'real'},tv.fullSize,tv.screen,scene.grid,height,tv.center[key]);
    const [w,t]=tv.setup.rotation%180?[h,width]:[width,h];
    return {x:center.x-w/2,y:center.y-t/2,width:w,height:t,center};
  });
  // Checking the size is pointless if the frame is out of sight, so step back far enough to see it.
  $effect(()=>{
    if(!tv.sizing||!frame)return;
    const {width,height:h,center}=frame,reach=Math.max(zoomRange.min,.9*Math.min(1200/Math.max(1200,width),height/Math.max(height,h)));
    untrack(()=>{
      if(drag||zoom<=reach)return;
      zoom=reach;pan=camera(zoom,{x:center.x-600/zoom,y:center.y-height/2/zoom},height);
    });
  });
  const glance=(p:Point)=>outlinePath(sightOutline(p,scene.walls,height,scene.sight/scene.feet*size,{unit:size/scene.feet,half:size/2}));
  // Whatever can be seen through, it is still the room's edge. Low walls and bushes stand inside rooms.
  const roomView=(p:Point)=>outlinePath(sightOutline(p,scene.walls.filter(w=>w.style!=='low'&&w.style!=='cover'&&!(w.door&&w.open)).map(({a,b,bend})=>({a,b,bend})),height));
  const sighting=(path:string):Stroke=>({path,radius:size*.12,reveal:true,area:true});
  // Clear the fog from where the party stands. The caller saves.
  function look(){
    if(!covered(scene)||!scene.party||!scene.clears)return;
    const path=glance(scene.party);
    if(path)scene.strokes.push(sighting(path));
  }
  /** Move what the TV shows at miniature scale to this spot. */
  function lookAt(to:Point){if(frame)tv.center[key]=slideView(frame.center,to,size,height)}
  /** Bring the TV to the party, when it shows only part of the map. */
  export const toParty=()=>onTv&&frame&&scene.party?()=>lookAt(scene.party!):undefined;
  function setParty(p:Point){
    const first=!scene.party;
    scene.party=place(p,scene,height);
    if(first&&scene.clears&&!scene.fog&&!scene.strokes.length)scene.fog=true;
    look();save();
  }
  function step(x:number,y:number){
    if(!scene.party)return;
    const to=place({x:scene.party.x+x*size,y:scene.party.y+y*size},scene,height);
    if(to.x===scene.party.x&&to.y===scene.party.y||scene.blocks&&crosses(scene.party,to,scene.walls))return;
    ease('party');scene.party=to;look();save();
  }
  function persist(){
    const n=++revision;
    app.setSetting(key,saved).then(()=>{if(n===revision)failed=false}).catch(()=>{if(n===revision)failed=true});
  }
  // A note renamed while this battlemap is open. Its links are in the notes on the map.
  let heard=app.renamed;
  $effect(()=>{
    const now=app.renamed;
    if(!now||now===heard)return;
    heard=now;
    untrack(()=>{
      const notes=relink(scene.notes,now.from,now.to);
      if(notes!==scene.notes){scene.notes=notes;save()}
    });
  });
  // Typing is saved after a pause, and before anything else changes.
  let typing:ReturnType<typeof setTimeout>|undefined;
  function typed(){clearTimeout(typing);typing=setTimeout(save,600)}
  $effect(()=>()=>{if(typing)save()});
  $effect(()=>beforeClosing(()=>{if(typing)save()}));
  function save(){
    clearTimeout(typing);typing=undefined;
    past=[...past.slice(-29),saved];
    future=[];
    saved=$state.snapshot(scene);
    persist();
  }
  $effect(()=>{
    const cue=sceneWeather.next;
    if(!cue||cue.world!==app.worldPath||cue.key!==key)return;
    untrack(()=>{
      sceneWeather.next=undefined;
      setWeather(scene,cue.weather);
      save();
    });
  });
  function restore(redo=false){
    if(typing)save();
    const stack=redo?future:past;
    if(drag||!stack.length)return;
    if(redo){past=[...past,saved];future=stack.slice(0,-1)}
    else{future=[...future,saved];past=stack.slice(0,-1)}
    saved=stack[stack.length-1];
    scene=structuredClone(saved);
    line=undefined;chain=undefined;bending=undefined;recurve=undefined;picked=undefined;loop=[];
    aligning=false;
    persist();
  }
  function mode(t:typeof tool){
    cancel();
    // On a small screen the list would cover the map that is about to be worked on.
    if(t!=='Move'&&board?.clientWidth<760)listing=false;
    wheel=undefined;tool=t;aligning=false;gridOpen=false;line=undefined;chain=undefined;picked=undefined;loop=[];clearing=false;
    if(shelf!==homes[t])shelf='';
  }
  // Which part of the tool bar each tool belongs to.
  const homes:Partial<Record<Tool,string>>={Area:'areas',Wall:'walls',Door:'walls',Edit:'walls',Reveal:'fog',Hide:'fog',Note:'notes'};
  function keep(){
    if(!drawn||areaSize(drawn,scene).startsWith('0 '))return;
    scene.areas.push({...drawn,id:crypto.randomUUID()});
    line=undefined;save();
  }
  function erase(id?:string){scene.areas=scene.areas.filter(a=>a.id!==id);save()}
  function addNote(p:Point,page?:string,kind:NoteKind='journal',free=false){
    const id=crypto.randomUUID(),n:MapNote={id,...noteSpot(p,scene,height,free),text:'',page};
    setKind(n,kind);scene.notes.push(n);
    mode('Move');current='';opened=undefined;noteId=id;toTop();save();
  }
  function removeNote(n:MapNote){scene.notes=scene.notes.filter(v=>v.id!==n.id);noteId='';save()}
  function findNote(n:MapNote){
    mode('Move');current='';opened=undefined;noteId=n.id;toTop();
    if(zoom>1)pan={x:n.x-600/zoom,y:n.y-height/2/zoom};
  }
  const markerScale=$derived(Math.min(1,1.6/zoom));
  const noteTitle=(n:MapNote)=>(n.page&&app.pageById.get(n.page)?.title)||noteName(n);
  $effect(()=>{
    void detached.vtt;
    const win=board?.ownerDocument.defaultView??window;
    const release=(e:Event)=>{if(e.type==='blur'||(e as KeyboardEvent).key===' ')spacebar=false};
    win.addEventListener('keydown',shift);win.addEventListener('keyup',shift);
    win.addEventListener('keydown',keys);win.addEventListener('keyup',release);win.addEventListener('blur',release);
    return ()=>{win.removeEventListener('keydown',shift);win.removeEventListener('keyup',shift);win.removeEventListener('keydown',keys);win.removeEventListener('keyup',release);win.removeEventListener('blur',release)};
  });
  function keys(e:KeyboardEvent){
    if(e.defaultPrevented||(!detached.vtt&&(document.querySelector('aside.wide:not([hidden])')||(e.target as Element)?.closest('.combat-sidebar')))||app.paletteOpen||app.gallery||document.querySelector('dialog[open]')||
      (e.target as Element)?.closest('input,textarea,select,[contenteditable]'))return;
    const key=e.key.toLowerCase();
    if(key==='escape'){if(wheel)wheel=undefined;else if(grip)cancel();else if(settings)settings=false;else if(loop.length)loop=[];else if(chain||bending){chain=undefined;cancel()}else if(opened)opened=undefined;else if(picked)picked=undefined;else mode('Move');return}
    if(drag)return;
    if(e.ctrlKey||e.metaKey){
      if(key==='z'||key==='y'){e.preventDefault();restore(key==='y'||e.shiftKey)}
      return;
    }
    if(e.altKey)return;
    if(key===' '&&!(e.target as Element)?.closest('button,summary,a')){e.preventDefault();spacebar=true;return}
    if(e.repeat)return;
    if(Object.hasOwn(hotkeys,key)){mode(hotkeys[key as keyof typeof hotkeys]);return}
    if(key==='g'){const open=!gridOpen;mode('Move');gridOpen=open;return}
    if(key==='enter'&&loop.length){e.preventDefault();closeLoop();return}
    if(key==='enter'&&drawn&&!(e.target as Element)?.closest('button,summary,a')){keep();return}
    if(key==='delete'&&chosen){dropWall(chosen);return}
    if(key==='delete'&&picked&&!bending){removePart();return}
    if(key==='delete'&&note&&!selected&&tool==='Move'){removeNote(note);return}
    if(key==='delete'&&selected&&tool==='Move'&&!aligning)remove(selected);
    if(key==='f')fit();
    // Only ever hides: showing the map again takes a click, so a slip gives nothing away.
    if(key==='b'&&tv.open)tv.blackout();
    if(key==='q'){if(wheel)wheel=undefined;else openWheel()}
    const arrow={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key];
    if(arrow&&tool==='Party'&&scene.party){e.preventDefault();step(arrow[0],arrow[1])}
  }
  function point(e:MouseEvent){
    const r=board.getBoundingClientRect();
    return {x:(e.clientX-r.left-corner0.x)/unit,y:(e.clientY-r.top-corner0.y)/unit};
  }
  function fit(){zoom=zoomRange.fit;pan={x:600-600/zoom,y:height/2-height/2/zoom}}
  function scale(factor:number,p:Point={x:pan.x+600/zoom,y:pan.y+height/2/zoom}){
    const before=zoom;
    zoom=Math.max(zoomRange.min,Math.min(zoomRange.max,zoom*factor));
    pan=camera(zoom,{x:p.x-(p.x-pan.x)*before/zoom,y:p.y-(p.y-pan.y)*before/zoom},height);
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
    current=id;noteId='';name='';mode('Move');toTop();save();
  }
  function drop(e:DragEvent){
    e.preventDefault();
    const title=e.dataTransfer?.getData('text/lair-page');
    if(!title)return;
    const page=app.pageByTitle.get(title.toLowerCase());
    if(page)addNote(point(e),page.id);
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
    mode('Move');current=t.id;toTop();
    if(zoom>1)pan={x:t.x-600/zoom,y:t.y-height/2/zoom};
  }
  /** Go round the fights when there are several. */
  function nextFight(){
    const all=initiative.fights,next=all[(all.findIndex(f=>f.id===initiative.combat.id)+1)%all.length];
    if(next.id)initiative.view(next.id);
  }
  async function link(t:Token){
    if(t.page){
      const world=app.worldPath;
      const p=await api.getPage(t.page);
      if(world!==app.worldPath||!scene.tokens.includes(t)||initiative.find(t.combat))return;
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
  function corner(p:Point,free=false){
    function axis(n:number,offset:number,max:number){
      const o=offset/100;
      return Math.min(max,Math.max(0,scene.snap&&!free?(Math.round(n/size-o)+o)*size:n));
    }
    return {x:axis(p.x,scene.dx,1200),y:axis(p.y,scene.dy,height)};
  }
  function readout(a:Point,b:Point){
    if (tool==='Move' && selected && (!scene.snap||loose)) {
      const grid={...scene,snap:true};
      a=place(a,grid,height,selected.cells);
      b=place(b,grid,height,selected.cells);
    }
    if(tool==='Area')return areaSize({kind,a,b,ink},scene);
    return squares(a,b,scene)+' sq · '+distance(a,b,scene)+' '+scene.unit;
  }
  function down(e:PointerEvent){
    if(drag || (e.button!==0&&e.button!==1))return;
    // Keys should act on the map now, not on the last button or text box used.
    (board.ownerDocument.activeElement as HTMLElement|null)?.blur?.();
    const p=point(e);
    if(bending&&e.button===0&&!spacebar){
      e.preventDefault();
      const {a,b}=bending,bend=bendTo(a,b,p,scene.snap&&!e.altKey?size/4:0);
      if(recurve){
        const {line:from,where}=recurve,{bend:_,...own}=pieceAt(from,where)?.wall??{};
        const next=replacePart(scene.walls,from,where,{...own,a,b,...bend?{bend}:{}});
        scene.walls=next.walls;recurve=undefined;showPart(next.at);look();
      }else scene.walls.push({...drawn1(),...bend?{a,b,bend}:{a,b}});
      bending=line=undefined;save();return;
    }
    if(tool==='Remove'&&e.button===0&&!spacebar){thing(e.target as Element)?.remove.run?.();return}
    if(tool==='Edit'&&e.button===0&&!spacebar&&grasp(e,p)){
      e.preventDefault();opened=undefined;
      board.setPointerCapture(e.pointerId);
      drag={sx:e.clientX,sy:e.clientY,pointer:e.pointerId,start:p,pan:false};
      return;
    }
    const id=(e.target as Element).closest('[data-token]')?.getAttribute('data-token')??'';
    const handles=!aligning&&e.button===0&&(tool==='Move'||tool==='Party');
    const door=handles?(e.target as Element).closest('[data-door]')?.getAttribute('data-door'):undefined;
    if(door){
      const w=scene.walls[+door];
      if(w.locked&&!w.open){app.notify('That door is locked. Right-click it to unlock it.');return}
      w.open=!w.open;
      if(w.open)look();
      save();return;
    }
    const party=handles&&scene.party&&(e.target as Element).closest('[data-party]')?{...scene.party}:undefined;
    const framing=handles&&frame&&(e.target as Element).closest('[data-frame]')?frame.center:undefined;
    const pinned=handles&&(e.target as Element).closest('[data-note]')?.getAttribute('data-note');
    const held=handles&&tool==='Move'&&(e.target as Element).closest('[data-area]')?.getAttribute('data-area');
    const mark=pinned?scene.notes.find(n=>n.id===pinned):undefined;
    const area=held&&!pinned&&!id&&!party&&!framing?scene.areas.find(a=>a.id===held):undefined;
    const panning=e.button===1||spacebar||tool==='Edit'||(!aligning&&tool==='Move'&&!id&&!party&&!framing&&!mark&&!area);
    const at={sx:e.clientX,sy:e.clientY,pointer:e.pointerId,start:p};
    const outlining=fogging&&reach==='outline';
    if(!panning&&!framing&&!outlining&&(p.x<0||p.x>1200||p.y<0||p.y>height))return;
    e.preventDefault();
    if(tool==='Party'&&!party&&!framing&&!mark&&!panning&&!aligning){setParty(p);return}
    if(tool==='Note'&&!panning&&!aligning){addNote(p,undefined,noteKind,e.altKey);return}
    if(fogging&&!panning&&!loop.length)showing=(tool==='Reveal')!==e.altKey;
    if(fogging&&reach==='room'&&!panning){sweep(p);return}
    board.setPointerCapture(e.pointerId);
    if(party||framing){
      drag={...at,party,frame:framing,pan:false};
      if(party){seenFrom=party;hold()}
      if(party&&covered(scene)&&scene.clears)brush=sighting(glance(party));
      return;
    }
    if(!spacebar&&(mark||area)){
      if(mark){noteId=mark.id;current='';opened=undefined;toTop()}
      drag={...at,note:mark&&{x:mark.x,y:mark.y},area:area&&$state.snapshot(area),pan:false};
      return;
    }
    if(tool==='Move'&&!aligning&&e.button===0&&!spacebar){current=id;noteId='';opened=undefined;if(id)toTop()}
    const origin=!panning&&!aligning&&tool==='Move'&&selected?{x:selected.x,y:selected.y}:undefined;
    drag={...at,origin,pan:panning};
    if(origin)hold();
    if(panning)return;
    if(aligning)line={a:p,b:p};
    else if(tool==='Measure'||tool==='Area'){
      const a=tool==='Area'?areaStart(kind,p,scene,height):squareCenter(p,scene,height);
      line={a,b:a};
    }
    if(tool==='Wall'&&build==='room')box={a:corner(p,e.altKey),b:corner(p,e.altKey)};
    else if(tool==='Door'&&(into=grab(p)))line=part(into.wall,into.from,into.to);
    else if(building)line={a:chain?.last??corner(p,e.altKey),b:corner(p,e.altKey)};
    if(!fogging)return;
    if(reach==='box')box={a:p,b:p};
    else if(reach==='outline')trail=[within(p)];
    else if(reach==='circle')brush={path:circlePath(p,0),radius:0,reveal:showing,area:true};
    // A hair wider than the squares, so no seam shows between them.
    else if(reach==='squares'){trail=[p];brush={path:squaresAlong(p,p,scene,height).join(''),radius:size*.01,reveal:showing,area:true}}
    else brush={path:'M'+p.x+' '+p.y+' l0.01 0',radius:size*brushSize,reveal:showing};
  }
  function hold(){held=scene.blocks?bounds($state.snapshot(scene.walls),size):free}
  /** The middle of what is dragged goes where the pointer took it, and never off the map. */
  function steer(e:PointerEvent,from:Point,p:Point,cells=1){
    through=e.shiftKey;loose=e.altKey;
    if(!aim){if(!dragged(e))return;if(drag?.origin)topmost=current}
    aim=place({x:from.x+p.x-drag!.start.x,y:from.y+p.y-drag!.start.y},{...scene,snap:false},height,cells);
    chase();
  }
  function move(e:PointerEvent){
    if(fogging)hover=point(e);
    else if(tool==='Edit')hover=point(e);
    else if(tool==='Note')hover=noteSpot(point(e),scene,height,e.altKey);
    if(!drag&&bending)line={...bending,bend:bendTo(bending.a,bending.b,point(e),scene.snap&&!e.altKey?size/4:0)};
    else if(!drag&&chain)line={a:chain.last,b:corner(point(e),e.altKey)};
    if(!drag||drag.pointer!==e.pointerId)return;
    const p=point(e);
    if(grip){if(moved||dragged(e)){moved=true;grip.move(p,e.altKey)}return}
    if(tool==='Wall'&&chain&&line&&!drag.pan&&dragged(e)){
      // A drag is a wall of its own, so it ends the chain.
      chain=undefined;line={a:corner(drag.start,e.altKey),b:line.b};
    }
    if(drag.pan){
      pan=camera(zoom,{x:pan.x+drag.start.x-p.x,y:pan.y+drag.start.y-p.y},height);
    }else if(drag.party&&scene.party){
      // Walls hold the marker back, so a slip never uncovers the next room.
      steer(e,drag.party,p);
    }else if(drag.note){
      if(note&&dragged(e))Object.assign(note,noteSpot({x:drag.note.x+p.x-drag.start.x,y:drag.note.y+p.y-drag.start.y},scene,height,e.altKey));
    }else if(drag.area){
      const next=slideArea(drag.area,{x:p.x-drag.start.x,y:p.y-drag.start.y},scene);
      const area=scene.areas.find(a=>a.id===next.id);
      if(area){area.a=next.a;area.b=next.b}
    }else if(drag.frame)tv.center[key]=slideView(drag.frame,{x:drag.frame.x+p.x-drag.start.x,y:drag.frame.y+p.y-drag.start.y},size,height);
    else if(box&&tool==='Wall')box.b=corner(p,e.altKey);
    else if(box)box.b={x:Math.max(0,Math.min(1200,p.x)),y:Math.max(0,Math.min(height,p.y))};
    else if(fogging&&reach==='outline'){
      const last=trail[trail.length-1],q=within(p);
      if(!loop.length&&dragged(e)&&Math.hypot(q.x-last.x,q.y-last.y)*unit>3){
        trail.push(q);
        brush={path:shapePath(trail),radius:0,reveal:showing,area:true};
      }
    }else if(brush&&reach==='circle')brush.path=circlePath(drag.start,Math.hypot(p.x-drag.start.x,p.y-drag.start.y));
    else if(brush&&reach==='squares'){
      for(const cell of squaresAlong(trail[0],p,scene,height))if(!brush.path.includes(cell))brush.path+=cell;
      trail=[p];
    }
    else if(brush)brush.path+=' L'+p.x.toFixed(1)+' '+p.y.toFixed(1);
    else if(line){
      if(aligning)line.b=p;
      else if(into){into.to=nearest(into.wall,p).t;line=part(into.wall,Math.min(into.from,into.to),Math.max(into.from,into.to))}
      else if(building)line.b=corner(p,e.altKey);
      else if(tool==='Measure')line.b=squareCenter(p,scene,height);
      else line.b=areaEnd(kind,line.a,p,scene);
    }
    else if(drag.origin && selected){
      steer(e,drag.origin,p,selected.cells);
    }
  }
  /** An Edit drag has started. It then follows the pointer, even back to where it was pressed. */
  let moved=false;
  const dragged=(e:PointerEvent)=>!!drag&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>5;
  // Everything in view from one spot, so a click fills a room.
  function sweep(p:Point){
    if(!scene.walls.length){app.notify('Draw the room’s walls first, or use Outline.');return}
    const path=roomView(p);
    if(!path)return;
    if(!showing&&!scene.fog)scene.fog=true;
    scene.strokes.push({path,radius:showing?size*.12:0,reveal:showing,area:true});
    save();
  }
  function up(e:PointerEvent){
    if(!drag||drag.pointer!==e.pointerId)return;
    if((line||box||aim)&&!drag.pan)move(e);
    if(grip){const {done}=grip;if(moved)done?.();grip=undefined;moved=false;drag=undefined;return}
    land();
    const clicked=!dragged(e);
    if(tool==='Edit'&&clicked&&e.button===0&&!spacebar)picked=opened=undefined;
    if(drag.note||drag.area){
      const moved=drag.note?note&&(note.x!==drag.note.x||note.y!==drag.note.y):scene.areas.some(a=>a.id===drag!.area!.id&&(a.a.x!==drag!.area!.a.x||a.a.y!==drag!.area!.a.y));
      drag=undefined;
      if(moved)save();
      return;
    }
    const {origin,party,frame:framing,pan:panning,start:drop0}=drag;
    drag=undefined;letGo();
    if(panning||framing)return;
    if(fogging&&reach==='outline'){
      const drawing=brush;
      brush=undefined;
      if(drawing&&trail.length>2){scene.strokes.push(drawing);save();return}
      const q=within(point(e)),near=(c?:Point)=>!!c&&Math.hypot(c.x-q.x,c.y-q.y)*unit<10;
      // Back at the first corner, or a double-click, closes it.
      if(loop.length>2&&(near(loop[0])||near(loop[loop.length-1])))closeLoop();
      else if(!near(loop[loop.length-1]))loop=[...loop,q];
      return;
    }
    if(fogging&&reach==='circle'&&clicked){brush=undefined;return}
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
        if(tool==='Wall'){
          const added=roomWalls(a,b,scene.walls);
          if(added.length){scene.walls.push(...added.map(w=>({...w,...drawn1()})));save()}
          return;
        }
        scene.strokes.push({path:`M${a.x.toFixed(1)} ${a.y.toFixed(1)} H${b.x.toFixed(1)} V${b.y.toFixed(1)} H${a.x.toFixed(1)} Z`,radius:0,reveal:showing,area:true});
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
    }else if(building&&line){
      const kind=tool!=='Door'?{}:glass?{window:true}:{door:true,open:false};
      const hit=tool==='Door'&&clicked?wallAt(scene.walls,drop0,size*.4):undefined;
      const target=hit?{wall:hit.wall,...span1(hit)}:into;
      into=undefined;
      if(target){
        const before=scene.walls.length;
        scene.walls=openWall(scene.walls,target.wall,target.from,target.to,kind);
        line=undefined;
        if(scene.walls.length!==before||hit)save();
        return;
      }
      const same=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)<=1;
      const last=$state.snapshot(line.b);
      if(!same(line.a,line.b)){
        if(tool==='Door'){
          const door:Wall={a:line.a,b:line.b,...kind};
          scene.walls=[...cutWalls(scene.walls,door,size*.2),door];
        }else if(build==='curve'){chain=undefined;bending={a:$state.snapshot(line.a),b:last};return}
        else if(build==='round'){scene.walls.push(...roundWall(line.a,Math.hypot(last.x-line.a.x,last.y-line.a.y)).map(w=>({...w,...drawn1()})));save();line=undefined;return}
        else scene.walls.push({a:line.a,b:line.b,...drawn1()});
        save();
        if(tool==='Wall'&&clicked&&chain)chain=same(last,chain.from)?undefined:{from:chain.from,last};
      }else if(tool==='Wall'&&clicked&&build!=='round')chain=chain?undefined:{from:last,last};
      line=undefined;
    }else if(brush){scene.strokes.push(brush);brush=undefined;save();}
    else if(origin&&selected&&(origin.x!==selected.x||origin.y!==selected.y))save();
  }
  function cancel(){
    if(drag?.origin&&selected)Object.assign(selected,drag.origin);
    if(drag?.party)scene.party=drag.party;
    if(drag?.frame)tv.center[key]=drag.frame;
    if(drag?.note&&note)Object.assign(note,drag.note);
    if(drag?.area){const area=scene.areas.find(a=>a.id===drag!.area!.id);if(area)Object.assign(area,drag.area)}
    grip?.back();grip=undefined;moved=false;
    drag=undefined;brush=undefined;line=undefined;box=undefined;bending=undefined;recurve=undefined;into=undefined;letGo();
  }
  // A door or window drawn on a curve starts where it was pressed. Straight walls keep to the grid's corners.
  function grab(p:Point){
    const hit=wallAt(scene.walls,p,size*.4);
    return hit?.wall.bend?{wall:hit.wall,from:hit.t,to:hit.t}:undefined;
  }
  const span1=(hit:{wall:Wall;t:number})=>{const [from,to]=opening(hit.wall,hit.t,size,scene.snap);return {from,to}};
  function remove(t:Token){scene.tokens=scene.tokens.filter(v=>v.id!==t.id);current='';save();}
  function fog(on:boolean){
    // Undo brings the old fog back, so there is nothing to confirm.
    scene.fog=on;scene.strokes=[];look();save();
  }
  /** What can be cleared off this map, for the Clear button. Undo brings it back. */
  /** Give the grid another size, if nothing stands on it yet. Returns how it was. */
  export function regrid(to:Pick<Scene,'grid'|'dx'|'dy'>){
    if(!untouched(scene))return;
    const {grid,dx,dy}=scene;
    Object.assign(scene,to);save();
    return {grid,dx,dy};
  }
  export function clearable():MenuItem[]{
    const doors=scene.walls.length,parts:[number,string,string,string,()=>void][]=[
      [scene.tokens.length,'Tokens','users','Tokens',()=>{scene.tokens=[]}],
      [scene.notes.length,'Notes','notebook-text','Notes',()=>{scene.notes=[]}],
      [doors,'Walls, doors and windows','brick-wall','Walls',()=>{scene.walls=[]}],
      [scene.areas.length,'Spell areas','flame','Spell areas',()=>{scene.areas=[]}],
    ];
    const some=parts.filter(p=>p[0]);
    if(!some.length&&!scene.fog&&!scene.strokes.length&&!scene.party&&scene.weather==='none')return [];
    const wipe=(what:string,run:()=>void)=>()=>{noteId='';current='';opened=undefined;cancel();picked=undefined;run();save();app.notify(what+' cleared. Press Ctrl+Z to undo.')};
    return [{label:'Everything on this map',icon:'eraser',run:wipe('Map',()=>{
      // Without fog the whole picture would show, so the TV goes black first.
      if(onTv&&scene.fog)tv.blackout();
      for(const part of some)part[4]();
      scene.fog=false;scene.strokes=[];scene.party=undefined;scene.weather='none';
    })},...(some.length?[{sep:true} as MenuItem]:[]),...some.map(([count,label,icon,what,run])=>({label,icon,hint:String(count),run:wipe(what,run)}))];
  }
  function openWheel(e?:MouseEvent){
    const g=board.getBoundingClientRect();
    const [x,y]=e?[e.clientX-g.left,e.clientY-g.top]:[g.width/2,g.height/2];
    const spot=e?point(e):{x:pan.x+600/zoom,y:pan.y+height/2/zoom};
    cancel();
    wheelSpot=spot;
    wheel={x,y};
  }
  /** What was clicked on the map, what can be done with it, and how to take it away. */
  function thing(target:Element,spot?:Point):{items:MenuItem[];remove:MenuItem}|undefined{
    const id=(name:string)=>target.closest?.('[data-'+name+']')?.getAttribute('data-'+name)??undefined;
    const gone=(label:string,run:()=>void):MenuItem=>({label:'Remove '+label,icon:'trash-2',danger:true,run});
    const n=scene.notes.find(v=>v.id===id('note'));
    if(n){
      const kind=kindOf(n);
      return {items:[{label:'Open',icon:kind.icon,run:()=>findNote(n)},{label:n.done?'Not '+kind.done.toLowerCase():kind.done,icon:n.done?'rotate-ccw':'check',run:()=>{n.done=!n.done;save()}}],remove:gone('note',()=>removeNote(n))};
    }
    const t=scene.tokens.find(v=>v.id===id('token'));
    if(t)return {items:[{label:'Copy token',icon:'copy',run:()=>duplicate(t)}],remove:gone(t.name,()=>remove(t))};
    if(target.closest?.('[data-party]'))return {items:[],remove:gone('party marker',()=>{scene.party=undefined;save()})};
    const at=id('wall'),wall=at?scene.walls[+at]:undefined;
    if(wall){
      const swing=(open:boolean)=>{wall.open=open;if(open)wall.locked=false;look();save()};
      return {items:[
        ...(wall.door?[{label:wall.open?'Close':'Open',icon:wall.open?'door-closed':'door-open',run:()=>swing(!wall.open)}]:[]),
        ...(wall.door&&!wall.open?[{label:wall.locked?'Unlock':'Lock',icon:wall.locked?'lock-open':'lock',run:()=>{wall.locked=!wall.locked;save()}}]:[]),
        ...(wall.window?[{label:wall.view==='shut'?'Open shutters':'Close shutters',icon:wall.view==='shut'?'door-open':'door-closed',run:()=>{shutters(wall);look();save()}}]:[]),
        ...(spot?[{label:wall.door||wall.window?'Edit':'Edit this part',icon:'pencil',run:()=>editPart(spot)}]:[]),
        {label:barrierName(wall)+' settings',icon:'sliders-horizontal',run:()=>openWallCard(wall)},
      ],remove:gone(barrierName(wall).toLowerCase(),()=>dropWall(wall))};
    }
    const a=scene.areas.find(v=>v.id===id('area'));
    if(a)return {items:[],remove:gone(areaSize(a,scene),()=>erase(a.id))};
  }
  const onMap=(p:Point)=>p.x>=0&&p.x<=1200&&p.y>=0&&p.y<=height;
  const fogWith=(t:'Reveal'|'Hide'):Choice=>({label:t,on:tool===t,sub:[
    ...reaches.map(([value,label])=>({label,on:tool===t&&reach===value,run:()=>{reach=value;mode(t)}})),
    {label:t==='Reveal'?'Reveal all':'Hide all',run:()=>fog(t==='Hide')},
  ]});
  const live=$derived(onTv&&!tv.black);
  function noteHere(kind:NoteKind){noteKind=kind;const at=wheelSpot;if(at&&onMap(at))addNote(at,undefined,kind);else mode('Note')}
  const making=(b:typeof build)=>()=>{build=b;mode('Wall')},cutting=(g:boolean)=>()=>{glass=g;mode('Door')};
  const builds=[
    {icon:'minus',label:'Wall',on:()=>tool==='Wall'&&build==='wall',run:making('wall')},
    {icon:'spline',label:'Curve',on:()=>tool==='Wall'&&build==='curve',run:making('curve')},
    {icon:'square',label:'Room',on:()=>tool==='Wall'&&build==='room',run:making('room')},
    {icon:'circle',label:'Round room',on:()=>tool==='Wall'&&build==='round',run:making('round')},
    {icon:'door-closed',label:'Door',on:()=>tool==='Door'&&!glass,run:cutting(false)},
    {icon:'grid-2x2',label:'Window',on:()=>tool==='Door'&&glass,run:cutting(true)},
    {icon:'pencil',label:'Edit',on:()=>tool==='Edit',run:()=>mode('Edit')},
  ];
  const choices=$derived<Choice[]>(!wheel?[]:[
    fogWith('Reveal'),
    {label:'Party',on:tool==='Party',run:()=>mode('Party')},
    {label:'Measure',on:tool==='Measure',run:()=>mode('Measure')},
    {label:'Area',on:tool==='Area',sub:kinds.map(([value,label])=>({label,on:tool==='Area'&&kind===value,run:()=>{kind=value;mode('Area')}}))},
    fogWith('Hide'),
    {label:'Build',on:building||gridOpen,sub:[
      ...builds.map(b=>({label:b.label,on:b.on(),run:b.run})),
      {label:'Grid',on:gridOpen,run:()=>{mode('Move');gridOpen=true}},
    ]},
    {label:'Note',on:tool==='Note',sub:(Object.keys(noteKinds) as NoteKind[]).map(k=>({label:noteKinds[k].label,run:()=>noteHere(k)}))},
    {label:'TV',on:live,sub:[
      ...(!tv.open?[{label:'Open',run:()=>{tv.show();if(tv.open)tv.key=key;tv.panel=true}}]:
        !onTv?[{label:'This map',run:()=>{tv.clear();tv.key=key;tv.panel=true}}]:
        [tv.black?{label:'Show map',run:()=>tv.showMap()}:{label:'Hide map',run:()=>tv.blackout()}]),
      {label:'Whole map',on:tv.setup.mode==='full',run:()=>tv.remember({mode:'full'})},
      {label:'Miniature scale',on:tv.setup.mode==='real',run:()=>tv.remember({mode:'real'})},
      ...(onTv&&tv.setup.mode==='real'?[{label:'Centre here',run:()=>{if(wheelSpot)lookAt(wheelSpot)}}]:[]),
      {label:'Settings',run:()=>tv.panel=true},
    ]},
  ]);
  // Right-click finishes what is being drawn. On something that was put
  // there it offers what to do with that. Anywhere else it opens the wheel.
  function rightClick(e:MouseEvent){
    e.preventDefault();e.stopPropagation();
    if(chain||bending){chain=undefined;cancel();return}
    if(loop.length){closeLoop();return}
    if(drag)return;
    const it=thing(e.target as Element,point(e));
    if(!it){openWheel(e);return}
    wheel=undefined;cancel();
    showMenu(e,[...it.items,it.remove,{sep:true},{label:'All tools',icon:'compass',hint:'Q',run:()=>openWheel(e)}]);
  }
  // The same tools as the wheel, down the left side for those who like them in sight.
  const rail=$derived.by<RailGroup[]>(()=>{
    const how=tool==='Hide'?'Hide':'Reveal',fogIcons:Record<Reach,string>={brush:'brush',squares:'grid-3x3',box:'square-dashed',circle:'circle',outline:'lasso',room:'scan'};
    return [
      {id:'move',icon:'hand',label:'Move',key:'V',on:tool==='Move'&&!gridOpen,run:()=>mode('Move')},
      {id:'party',icon:'users',label:'Party',key:'P',on:tool==='Party',run:()=>mode('Party')},
      {id:'measure',icon:'ruler',label:'Measure',key:'M',on:tool==='Measure',run:()=>mode('Measure')},
      {id:'fog',icon:'cloud-fog',label:'Fog',key:'R',on:fogging,run:()=>{if(!fogging)mode('Reveal')},items:[
        {pick:true,icon:'eye',label:'Reveal',on:tool==='Reveal',run:()=>mode('Reveal')},
        {pick:true,icon:'eye-off',label:'Hide',on:tool==='Hide',run:()=>mode('Hide')},
        ...reaches.map(([value,label],i)=>({pick:true,icon:fogIcons[value],label,on:fogging&&reach===value,under:i?undefined:'With',run:()=>{reach=value;mode(how)}})),
        {icon:'sun',label:'Reveal all',under:'Everything',run:()=>fog(false)},
        {icon:'cloud-fog',label:'Hide all',run:()=>fog(true)},
      ]},
      {id:'areas',icon:'flame',label:'Areas',key:'A',on:tool==='Area',run:()=>{if(tool!=='Area')mode('Area')},items:[
        ...kinds.map(([value,label,icon])=>({pick:true,icon,label,on:tool==='Area'&&kind===value,run:()=>{kind=value;mode('Area')}})),
        ...(scene.areas.length?[{icon:'trash-2',label:'Clear areas',under:'Kept',run:()=>{scene.areas=[];save()}}]:[]),
      ]},
      {id:'walls',icon:'brick-wall',label:'Walls',key:'W',on:building,run:()=>{if(!building)mode('Wall')},items:[
        ...builds.map((b,i)=>({pick:true,icon:b.icon,label:b.label,on:b.on(),under:i===4?'Openings':i===6?'Change':undefined,run:b.run})),
      ]},
      {id:'grid',icon:'grid-3x3',label:'Grid',key:'G',on:gridOpen,run:()=>{const open=!gridOpen;mode('Move');gridOpen=open}},
      {id:'notes',icon:'notebook-text',label:'Notes',key:'N',on:tool==='Note',items:[
        ...(Object.keys(noteKinds) as NoteKind[]).map(k=>({pick:true,icon:noteKinds[k].icon,label:noteKinds[k].label,on:tool==='Note'&&noteKind===k,run:()=>{noteKind=k;mode('Note')}})),
        {icon:'list',label:'Notes and tokens',under:'On this map',on:listing,run:()=>list(!listing)},
      ]},
      {id:'weather',icon:scene.weather==='none'?'cloud-sun':weatherIcons[scene.weather],label:'Weather',on:false,items:[
        ...(Object.keys(weathers) as WeatherKind[]).map(w=>({icon:weatherIcons[w],label:weathers[w],on:scene.weather===w,run:()=>{setWeather(scene,w);save()}})),
        {icon:'sliders-horizontal',label:'Light and strength',under:'More',run:openSettings},
      ]},
      {id:'remove',icon:'eraser',label:'Remove',key:'X',on:tool==='Remove',run:()=>mode('Remove')},
    ];
  });
  // The bar at the bottom: the tool in hand, in as few words as will do.
  const inHand=$derived.by(()=>{
    const group=rail.find(g=>g.id===(gridOpen?'grid':homes[tool]??tool.toLowerCase()));
    const hint=aligning?'Drag along '+span+' printed squares.':gridOpen?'Line it up with your map.':
      loop.length?'Click the next corner. Enter to finish.':
      fogging?(tool==='Reveal'&&!covered(scene)?'No hidden areas.':reaches.find(r=>r[0]===reach)![2]):
      tool==='Area'?(drawn&&!drag?'Keep it, or drag a new one.':'Drag to draw it.'):
      bending?'Move to bend it, then click.':
      tool==='Wall'?(build==='room'?'Drag a box.':build==='round'?'Drag out from the middle.':build==='curve'?'Drag from one end to the other.':chain?'Click the next corner. Right-click to stop.':'Click each corner.'):
      tool==='Edit'?(!scene.walls.length?'Draw a wall first.':pickedPart?'Drag a square handle to move an end. Shift-click to pick more.':'Click a wall, or drag along it to pick a part.'):
      tool==='Door'?'Click a wall, or drag along it.':
      tool==='Party'?(scene.party?'Drag it, or use the arrow keys.':'Click where they are.'):
      tool==='Note'?'Click a square, corner or line. Only you see it.':
      tool==='Remove'?'Click anything to remove it. Ctrl+Z brings it back.':'Drag to measure.';
    return {icon:tool==='Note'?noteKinds[noteKind].icon:tool==='Hide'?'eye-off':tool==='Reveal'?'eye':group?.icon??'hand',hint,
      name:gridOpen?'Grid':fogging?tool+' · '+reaches.find(r=>r[0]===reach)![1]:tool==='Area'?kinds.find(k=>k[0]===kind)![1]:building?builds.find(b=>b.on())!.label:tool==='Note'?noteKinds[noteKind].label:tool,
      picks:gridOpen||shelf&&shelf===group?.id?[]:group?.items?.filter(i=>i.pick)??[]};
  });
  const hasOptions=$derived(gridOpen||['Area','Party'].includes(tool)||fogging&&(reach==='brush'||tool==='Reveal'&&!covered(scene))||tool==='Wall'||tool==='Door'&&!!scene.walls.length);
  let tokensOpen=$state(untrack(()=>!!scene.tokens.length));
  let unreadable=$state(false);
  untrack(fit);
</script>


{#snippet marker(n:Point&{kind?:string;done?:boolean;text?:string;id?:string;page?:string;title?:string},grow:number,id?:string)}
  {@const side=markerSize(scene)}
  {@const kind=kindOf(n)}
  <g data-note={id} class="grab marker" class:over={n.done} style:--kind={kind.ink} transform={'translate('+n.x+','+n.y+') scale('+grow+')'}>
    {#if id}<title>{noteTitle(n as MapNote)}{n.done?' ('+kind.done.toLowerCase()+')':''}</title>{/if}
    <rect x={-side/2} y={-side/2} width={side} height={side} rx={side*.16} stroke-width={side*(id&&noteId===id?.12:.065)}/>
    <svg x={-side*.34} y={-side*.34} width={side*.68} height={side*.68} viewBox="0 0 24 24"><Icon name={kind.icon} size={24}/></svg>
  </g>
{/snippet}
{#snippet options()}
  {#if gridOpen}
    {#if aligning}
      <label>Squares <input type="number" min="1" max="200" bind:value={span}/></label>
      <button class="btn small" onclick={()=>aligning=false}>Cancel</button>
    {:else}
      <label>Squares across <input type="number" min="2" max="200" step="any" value={+scene.grid.toFixed(2)} onchange={e=>{const n=+e.currentTarget.value;if(n>=2&&n<=200){scene.grid=n;save()}else e.currentTarget.value=String(+scene.grid.toFixed(2))}}/></label>
      <label>Left, right <input type="range" min="-50" max="50" step="any" bind:value={scene.dx} onchange={save}/></label>
      <label>Up, down <input type="range" min="-50" max="50" step="any" bind:value={scene.dy} onchange={save}/></label>
      <button class="btn small primary" title="Drag along a few squares printed on the map" onclick={()=>{if(!(span>=1&&span<=200))span=5;aligning=true}}>Match the map</button>
      <button class="btn small" onclick={openSettings}>More</button>
    {/if}
  {:else if fogging&&tool==='Reveal'&&!covered(scene)}
    <button class="btn small primary" onclick={()=>fog(true)}>Hide the map</button>
  {:else if fogging&&reach==='brush'}
    <label>Size <input type="range" min=".2" max="5" step=".1" bind:value={brushSize}/></label>
  {:else if tool==='Area'}
    <span class="inks" role="group" aria-label="Colour">
      {#each areaInks as [label,value]}<button title={label} aria-label={label} aria-pressed={ink===value} style:background={value} onclick={()=>ink=value}></button>{/each}
    </span>
    {#if drawn&&!drag}<button class="btn small primary" title="Enter" onclick={keep}>Keep</button>{/if}
  {:else if building&&tool!=='Edit'}
    {#if tool==='Wall'}<select class="input" aria-label="Kind of wall" title={wallStyles[style][1]} bind:value={style}>{#each Object.entries(wallStyles) as [id,[name]]}<option value={id}>{name}</option>{/each}</select>{/if}
    {#if !scene.walls.length||chain||bending}<!-- Nothing to clear yet. -->
    {:else if clearing}<button class="btn small danger" onclick={()=>{scene.walls=[];clearing=false;save()}}>Remove all {scene.walls.length}</button><button class="btn small" onclick={()=>clearing=false}>Keep</button>
    {:else}<button class="btn small" onclick={()=>clearing=true}>Remove all</button>{/if}
  {:else if tool==='Party'}
    <label>Sees <input type="number" min="0" step="5" placeholder="All" value={scene.sight||''} onchange={e=>{scene.sight=Math.max(0,+e.currentTarget.value||0);look();save()}}/> {scene.unit}</label>
    {#if scene.party}<button class="btn small" onclick={()=>{scene.party=undefined;save()}}>Remove</button>{/if}
  {/if}
{/snippet}

<div class="field">
  <div class="surface">
    {#if image}
      <img hidden alt="" src={picturePath} onerror={()=>unreadable=true} onload={e=>{unreadable=false;ready=true;picture=e.currentTarget as HTMLImageElement;height=1200*(e.currentTarget as HTMLImageElement).naturalHeight/(e.currentTarget as HTMLImageElement).naturalWidth;fit()}}/>
    {/if}
    {#if unreadable}<span>This map’s picture can’t be shown. Choose it again under Settings, This map.</span>{/if}
    <div class="ground" bind:clientWidth={room.w} bind:clientHeight={room.h}>
    {#if behind}<SceneryBackdrop picture={behind} tint={lights[scene.light][1]} strength={scene.lightStrength} x={corner0.x} y={corner0.y}/>
    {:else}<MapBackdrop {picture} x={corner0.x} y={corner0.y}/>{/if}
    <!-- Moving the map only slides this finished picture. Zooming is what draws it again. -->
    <div class="glide" style:transform={glide} style:width={1200*drawnAt+'px'} style:height={height*drawnAt+'px'}><div class="lift">{#if moving}<MovingMap image={moving} playing={table.moveHere} tint={scene.light==='day'?'':lights[scene.light][1]} strength={scene.lightStrength}/>{/if}</div></div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="mat" class:aim={(tool!=='Move'&&tool!=='Edit'||aligning)&&!spacebar} class:onwall={!!hovered&&!spacebar} class:ongrip={overGrip&&!spacebar} class:panning={spacebar||drag?.pan} class:removing={tool==='Remove'} class:building bind:this={board}
      onpointerleave={()=>hover=undefined} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={cancel} onlostpointercapture={e=>{if(drag?.pointer===e.pointerId)cancel()}}
      oncontextmenu={rightClick} ondragover={e=>e.preventDefault()} ondrop={drop}
      onwheel={e=>{e.preventDefault();if(!drag)scale(zoomFactor(e,table.zoomSpeed/100),point(e))}}>
      <svg class="glide" viewBox="0 0 1200 {height}" width={1200*drawnAt} height={height*drawnAt} style:transform={glide}>
      <defs>
        <pattern id="squares" patternUnits="userSpaceOnUse" width={size} height={size} x={scene.dx*size/100} y={scene.dy*size/100}>
          <path d={'M0 '+size+' V0 H'+size} fill="none" stroke={scene.gridInk||(image?'var(--on-art)':'var(--ink)')} stroke-width={size*.046*scene.gridWidth/100} opacity={scene.opacity/100}/>
        </pattern>
        <pattern id="veil" patternUnits="userSpaceOnUse" width={size*.4} height={size*.4} patternTransform="rotate(45)">
          <rect width={size*.4} height={size*.4} fill="var(--mat-dark)" fill-opacity={table.shade/100}/>
          <line x1="0" y1="0" x2="0" y2={size*.4} stroke="var(--brass)" stroke-opacity=".3" stroke-width={size*.07}/>
        </pattern>
        <Mist id="mist" {scene} {height} live={brush}/>
      </defs>
      <rect width="1200" {height} fill={moving?'transparent':'var(--bg-note)'}/>
      {#if image&&!moving}<image href={picturePath} width="1200" {height}/>{/if}
      {#if scene.light!=='day'&&!moving}<rect class="tint" width="1200" {height} pointer-events="none" fill={lights[scene.light][1]} fill-opacity={scene.lightStrength/100}/>{/if}
      {#if scene.show&&!aligning}<rect width="1200" {height} fill="url(#squares)"/>{/if}
      {#each scene.walls as wall,i}
        <g fill="none" stroke-linecap={wall.bend?'butt':'square'} data-wall={i} data-door={wall.door?i:undefined} class:door={wall.door&&tool==='Move'} class:wall={!wall.door} class:chosen={wall===chosen}>
          <path d={wallPath(wall)} stroke="transparent" stroke-width={size*.45} pointer-events="stroke"/>
          {#if wall.door}
            <title>{wall.open?'Open':wall.locked?'Locked':'Closed'} {barrierName(wall).toLowerCase()}. Right-click for settings.</title>
            <path d={wallPath(wall)} stroke="var(--ink)" stroke-width={size*.25} opacity={wall.open?.35:1}/>
            <path d={wallPath(wall)} stroke="var(--brass)" stroke-width={size*.13} stroke-linecap="butt" stroke-dasharray={wall.open?size*.14+' '+size*.2:wall.bars?size*.07+' '+size*.08:undefined}/>
            {#if wall.secret||wall.locked&&!wall.open}
              {@const m=along(wall,.5)}
              <g transform={'translate('+m.x+','+m.y+')'} pointer-events="none" stroke="none">
                <circle r={size*.2} fill="var(--bg-note)" stroke="var(--ink)" stroke-width={size*.035}/>
                {#if wall.secret}<text text-anchor="middle" y={size*.1} font-size={size*.28} font-weight="700" fill="var(--ink)">S</text>
                {:else}<svg x={-size*.12} y={-size*.12} width={size*.24} height={size*.24} viewBox="0 0 24 24" color="var(--ink)"><Icon name="lock" size={24}/></svg>{/if}
              </g>
            {/if}
          {:else if wall.window}
            <title>Window. Right-click for settings.</title>
            <path d={wallPath(wall)} stroke="var(--ink)" stroke-width={size*.25}/>
            <path d={wallPath(wall)} stroke={wall.view==='shut'?'#8a6a45':'#a9d3e6'} stroke-width={size*.13} stroke-linecap="butt" stroke-dasharray={wall.view==='near'||wall.view==='fade'?size*.12+' '+size*.06:undefined}/>
          {:else if wall.style&&wall.style!=='solid'}
            <path d={wallPath(wall)} stroke={wall.style==='curtain'?'#7d3b3b':wall.style==='cover'?'#4f6030':'var(--ink)'} stroke-width={size*(wall.style==='low'?.08:.17)} stroke-linecap={wall.style==='cover'?'round':'butt'} stroke-dasharray={wall.style==='cover'?size*.01+' '+size*.2:wall.style==='curtain'?size*.16+' '+size*.05:undefined}/>
          {:else}
          <path d={wallPath(wall)} stroke="var(--ink)" stroke-width={size*.21}/>
          <path d={wallPath(wall)} stroke="var(--bg-note)" stroke-width={size*.09} stroke-dasharray={wall.bend?undefined:size*.3+' '+size*.05}/>
          {/if}
        </g>
      {/each}
      {#if tool==='Edit'&&!grip&&!bending&&hovered}<path d={wallPath(hovered)} pointer-events="none" fill="none" stroke="var(--accent)" stroke-opacity=".45" stroke-width={Math.max(size*.3,8/unit)}/>{/if}
      <rect width="1200" {height} mask="url(#mist)" pointer-events="none" fill="url(#veil)"/>
      {#each scene.areas as area (area.id)}
        <g data-area={area.id} class="grab" pointer-events={tool==='Move'||tool==='Remove'?undefined:'none'}><title>{areaSize(area,scene)}. Drag to move, right-click to remove.</title><AreaMark {area} {scene} {height}/></g>
      {/each}
      {#if box}<rect x={Math.min(box.a.x,box.b.x)} y={Math.min(box.a.y,box.b.y)} width={Math.abs(box.a.x-box.b.x)} height={Math.abs(box.a.y-box.b.y)} fill="var(--brass)" fill-opacity=".25" stroke="var(--brass)" stroke-width={3/zoom}/>{/if}
      {#if fogging&&brush&&(reach==='circle'||reach==='outline')}<path d={brush.path} pointer-events="none" fill="var(--brass)" fill-opacity=".2" stroke="var(--brass)" stroke-width={3/zoom}/>{/if}
      {#if loop.length}
        <g pointer-events="none" stroke="var(--brass)" stroke-width={3/zoom}>
          <path d={shapePath(hover?[...loop,within(hover)]:loop)} fill="var(--brass)" fill-opacity=".2"/>
          {#each loop as p,i}<circle cx={p.x} cy={p.y} r={(i?4:7)/unit} fill="var(--brass)" stroke="var(--mat-dark)" stroke-width={1.5/unit}/>{/each}
        </g>
      {/if}
      {#if hover&&reach==='brush'&&fogging}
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
      {#if landing}
        {@const wide=size*(drag?.party?1:selected?.cells??1)}
        <rect x={landing.x-wide/2} y={landing.y-wide/2} width={wide} height={wide} rx={size*.08} pointer-events="none" fill="var(--brass)" fill-opacity=".22" stroke="var(--brass)" stroke-opacity=".8" stroke-width={size*.035}/>
      {/if}
      {#each pile as t (t.id)}
        {@const c=initiative.find(t.combat)}
        {@const active=!!c && initiative.isCurrent(c.id)}
        {@const portrait=t.page?app.pageById.get(t.page)?.banner:undefined}
        {@const d=size*(t.cells??1)}
        <g class:easing={easing===t.id} style:transform={`translate(${t.x}px,${t.y}px)`} data-token={t.id}>
          <title>{t.name}{c?' · HP '+c.hp+' · AC '+c.ac+' '+c.conditions.join(', '):''}</title>
          {#if active||current===t.id}<circle r={d*.51} fill="none" stroke={active?'var(--brass)':'var(--accent)'} stroke-width={size*.07}/>{/if}
          <circle r={d*.46} fill="var(--mat-dark)" stroke="var(--on-art)" stroke-width={size*.02}/>
          <circle r={d*.4} fill={t.foe?'var(--foe)':'var(--ally)'} stroke="var(--brass)" stroke-width={size*.04}/>
          <text text-anchor="middle" y={d*.13} font-size={d*.39} font-weight="600" fill="var(--on-art)">{t.name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()}</text>
          {#if portrait}
            <clipPath id={'portrait-'+t.id}><circle r={d*.34}/></clipPath>
            <image href={app.asset(portrait)} x={-d*.34} y={-d*.34} width={d*.68} height={d*.68} preserveAspectRatio="xMidYMid slice" clip-path={'url(#portrait-'+t.id+')'}/>
          {/if}
          {#if c&&c.max>0&&scene.bars}
            <rect x={-d*.34} y={d*.32} width={d*.68} height={size*.09} fill="var(--mat-dark)"/>
            <rect x={-d*.34} y={d*.32} width={d*.68*Math.max(0,Math.min(1,c.hp/c.max))} height={size*.09} fill={c.hp*2<=c.max?'var(--foe)':'var(--brass)'}/>
          {/if}
          {#if c?.conditions.length}<circle cx={d*.33} cy={-d*.33} r={size*.105} fill="var(--brass)" stroke="var(--mat-dark)" stroke-width={size*.035}/>{/if}
          {#if scene.labels}
            <text pointer-events="none" text-anchor="middle" y={d*.49+size*.22} font-size={size*.26} font-weight="600" fill="var(--on-art)" stroke="var(--mat-dark)" paint-order="stroke" stroke-width={size*.08}>{t.name}</text>
          {/if}
        </g>
      {/each}
      {#each scene.notes as n (n.id)}
        {@render marker(n,markerScale,n.id)}
      {/each}
      {#if hover&&tool==='Note'}<g opacity=".55" pointer-events="none">{@render marker({...hover,kind:noteKind},markerScale)}</g>{/if}
      {#if frame&&unit}
        {@const {x,y,width,height}=frame}
        <!-- The faint edge keeps it visible on grey stone. Nothing is shaded when the whole map fits. -->
        <rect {x} {y} {width} {height} pointer-events="none" fill="#5c5d62" fill-opacity={x<=0&&y<=0&&x+width>=1200&&y+height>=mapHeight?0:.3} stroke="#e4e4e6" stroke-opacity=".6" stroke-width={1.25/unit}/>
        <g data-frame class="grab">
          <title>Player screen area. Drag the edge to move it.</title>
          <rect {x} {y} {width} {height} fill="none" stroke="transparent" stroke-width={22/unit} pointer-events="stroke"/>
        </g>
      {/if}
      {#if scene.party}
        <g data-party class="grab" class:easing={easing==='party'} style:transform={`translate(${scene.party.x}px,${scene.party.y}px)`}>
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
        {#if drawn}<AreaMark area={drawn} {scene} {height}/>{/if}
        {#if building&&build==='round'&&tool==='Wall'}<circle cx={line.a.x} cy={line.a.y} r={Math.hypot(line.b.x-line.a.x,line.b.y-line.a.y)} fill="none" stroke="var(--accent)" stroke-width={5/zoom}/>{/if}
        <path d={wallPath(line)} fill="none" stroke={drawn?ink:'var(--accent)'} stroke-width={drawn?2/zoom:5/zoom} stroke-dasharray={drawn?6/zoom+' '+4/zoom:undefined}/>
      {/if}
      {#if tool==='Edit'&&pickedLine&&pickedPart&&!bending}
        <g pointer-events="none">
          <path d={wallPath(pickedPart)} fill="none" stroke="var(--accent)" stroke-opacity=".55" stroke-width={Math.max(size*.34,9/unit)}/>
          {#each stops(pickedLine,scene) as t}{@const c=along(pickedLine.run,t)}<circle cx={c.x} cy={c.y} r={3/unit} fill="var(--bg-note)" stroke="var(--ink)" stroke-width={1/unit}/>{/each}
          {#each grips as g}<rect x={g.x-6/unit} y={g.y-6/unit} width={12/unit} height={12/unit} rx={2/unit} fill="var(--bg-note)" stroke="var(--accent)" stroke-width={2.5/unit}/>{/each}
        </g>
      {/if}
      {#if chain}<circle cx={chain.from.x} cy={chain.from.y} r={size*.17} fill="var(--brass)" stroke="var(--mat-dark)" stroke-width={size*.05} pointer-events="none"/>{/if}
      {#if !aligning&&!building&&(line||drag?.origin&&selected)}
        {@const a=line?.a??drag!.origin!}
        {@const b=line?.b??selected!}
        {@const label=readout(a,line?b:landing??b)}
        {@const width=Math.max(148,13*label.length)}
        <g pointer-events="none" transform={'translate('+b.x+','+b.y+') scale('+1/zoom+')'}>
          <rect x={-width/2} y="-59" {width} height="35" rx="4" fill="var(--mat-dark)" stroke="var(--brass)" stroke-width="2"/>
          <text x="0" y="-34" text-anchor="middle" font-size="21" font-weight="600" fill="var(--on-art)">{label}</text>
        </g>
      {/if}
    </svg>
    </div>
    {#if table.skyHere&&scene.weather!=='none'}<div class="sky" style:clip-path={`inset(${Math.max(0,corner0.y)}px ${Math.max(0,room.w-corner0.x-1200*unit)}px ${Math.max(0,room.h-corner0.y-height*unit)}px ${Math.max(0,corner0.x)}px)`}><Weather kind={scene.weather} strength={scene.weatherStrength} wind={scene.wind}/></div>{/if}
    {#if table.rail}<ToolRail groups={rail} bind:open={shelf}/>{/if}
    {#if tool==='Edit'&&picked&&pickedLine&&pickedPart&&!drag&&!bending&&!wheel&&!chosen}
      {@const middle=along(pickedPart,.5)}
      <WallPart x={corner0.x+middle.x*unit} y={corner0.y+middle.y*unit} upright={Math.abs(pickedPart.b.y-pickedPart.a.y)>Math.abs(pickedPart.b.x-pickedPart.a.x)} {room} left={table.rail?shelf?220:66:12}
        kind={kindAt(pickedLine,picked)} turn={turnInto} curve={curvePart} settings={pieceAt(pickedLine,picked)?partSettings:undefined} remove={removePart}/>
    {/if}
    {#if (tool!=='Move'||gridOpen)&&!wheel}
      <ToolBar icon={inHand.icon} name={inHand.name} hint={inHand.hint} picks={inHand.picks} beside={!!shelf} card={listing||!!note||!!chosen} done={()=>mode('Move')} children={hasOptions?options:undefined}/>
    {/if}
    <footer class="corner">
      <button title="Zoom out" onclick={()=>scale(.8)}>−</button>
      <button onclick={fit}>Fit</button>
      <button title="Zoom in" onclick={()=>scale(1.25)}>+</button>
      <button title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!past.length} onclick={()=>restore()}><Icon name="undo-2" size={14}/></button>
      <button title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled={!future.length} onclick={()=>restore(true)}><Icon name="redo-2" size={14}/></button>
    </footer>
    {#if line&&!building||drag?.origin||stuck||failed||!table.rail&&!listing}
    <footer class="corner right">
      {#if stuck}<b>Wall in the way. Hold Shift to go through.</b>
      {:else if drag?.origin&&selected}<b>{readout(drag.origin,landing??selected)} moved</b>
      {:else if line&&!building}<b>{readout(line.a,line.b)} </b>
      {:else if !listing&&!table.rail}<button title="Or press Q" onclick={()=>openWheel()}>Right-click for tools</button>{/if}
      {#if failed}<button onclick={persist}>Save failed · Retry</button>{/if}
      {#if !listing&&!table.rail}<button onclick={()=>list(true)}>Notes and tokens</button>{/if}
    </footer>
    {/if}
    {#if initiative.current&&!listing&&table.turnBar}
      {@const active=scene.tokens.find(t=>t.combat===initiative.current?.id)}
      <div class="corner turn" class:beside={table.rail} class:further={!!shelf}>
        {#if initiative.others.length}<button title="Show the next fight" onclick={nextFight}>{initiative.combat.name}</button>{/if}
        <span>Round {initiative.combat.round}</span>
        {#if active}<button title="Find on the map" onclick={()=>focusToken(active)}>{initiative.current.name}</button>{:else}<b>{initiative.current.name}</b>{/if}
        <button class="next" onclick={()=>initiative.next()}>{initiative.combat.paused?'Resume':'Next turn'}</button>
      </div>
    {/if}
    {#if wheel}<Wheel at={wheel} {room} {choices} hub={{label:tool==='Move'&&!gridOpen?'Close':'Done',run:()=>{if(tool!=='Move'||gridOpen)mode('Move')}}} onclose={()=>wheel=undefined}
      onagain={e=>{e.preventDefault();e.stopPropagation();openWheel(e)}}/>{/if}
    </div>
  </div>
  {#if settings}
    <VttSettings bind:scene own={typeof app.settings[ownScenery]==='string'?app.settings[ownScenery] as string:''} {save} {basics} onclose={()=>settings=false}
      align={()=>{mode('Move');settings=false;gridOpen=aligning=true}}
      start={()=>app.setSetting('vttStartV1',startFrom($state.snapshot(scene))).then(()=>app.notify('New battlemaps will use these settings.')).catch(()=>app.notify('Could not save that.','error'))}/>
  {/if}
  {#if (listing||selected||note||chosen)&&!tv.panel&&!settings}
  <aside bind:this={panel} class:peek={!listing} class:peek2={!!chosen&&!note} class:writes={!!note} class:wide={!!note&&wide}>
    {#if note}
      {#key note.id}<NoteCard {note} change={(edit,typing)=>{edit(note!);if(typing)typed();else save()}} remove={()=>removeNote(note!)} {wide} {widen} onclose={()=>noteId=''}/>{/key}
    {:else if chosen}
      {@const w=chosen}
      <section class="barrier"><WallCard wall={w} unit={scene.unit} others={alike(w)-1} change={edit=>{edit(w);look();save()}}
        all={()=>{const n=matchAll(scene.walls,w);look();save();app.notify(n+(n===1?' other changed.':' others changed.'))}} remove={()=>dropWall(w)} onclose={()=>opened=undefined}/></section>
    {:else}
    <button class="shut" title="Close" aria-label="Close" onclick={()=>{if(listing)list(false);current='';noteId=''}}><Icon name="x" size={15}/></button>
    {#if listing&&initiative.combat.list.length}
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
            {#each initiative.choices(c.conditions) as cond}<option value={cond}>{c.conditions.includes(cond)?'Remove ':'Add '}{cond}</option>{/each}
          </select>
          {#if c.conditions.length}<span>{c.conditions.join(', ')}</span>{/if}
          <div class="actions">
            <button class="btn small" disabled={!amount||amount<1} onclick={()=>initiative.hurt(c.id,amount)}>−{amount} HP</button>
            <input type="number" aria-label="Damage or healing" min="1" bind:value={amount}/>
            <button class="btn small" disabled={!amount||amount<1} onclick={()=>initiative.hurt(c.id,-amount)}>+{amount} HP</button>
          </div>
        {:else if away}
          <span>Fighting in {away.name}.</span>
          <button class="btn" onclick={()=>initiative.view(away.id!)}>Show that fight</button>
        {:else}
          <label><input type="checkbox" bind:checked={token.foe} onchange={save}/> Hostile token</label>
          <button class="btn" onclick={()=>link(token)}>Add to initiative</button>
        {/if}
        {#if token.page&&app.pages.some(p=>p.id===token.page)}<button class="entry" onclick={()=>app.go({name:'page',id:token.page!})}>Open notes</button>{/if}
        <button class="entry" onclick={()=>remove(token)}>Remove from map</button>
      </section>
    {/if}
    {#if listing}
    <section>
      <h3><Icon name="notebook-text" size={15}/> Notes on this map</h3>
      {#each scene.notes as n (n.id)}
        <div class="line" class:over={n.done}><button class="entry" onclick={()=>findNote(n)}><span class="mark" style:--kind={kindOf(n).ink}><Icon name={kindOf(n).icon} size={14}/></span><span class="cut">{noteTitle(n)}</span></button><button class="off" title="Remove note" aria-label="Remove note" onclick={()=>removeNote(n)}><Icon name="trash-2" size={14}/></button></div>
      {:else}<span class="aside">Right-click the map and choose Note, or drag a note here from the sidebar.</span>{/each}
    </section>
    <details bind:open={tokensOpen}>
      <summary>Creature tokens{scene.tokens.length?' · '+scene.tokens.length:''}</summary>
      <section>
      <span>Visible only to you, never on the player screen.</span>
      <div class="reserves">
        {#each initiative.combat.list as c}
          {#if !scene.tokens.some(t=>t.combat===c.id)}<button class="entry" onclick={()=>add(c.name,c.side==='foe',c.page,c)}>+ {c.name}</button>{/if}
        {/each}
      </div>
      <label><input type="checkbox" bind:checked={scene.labels} onchange={save}/> Show names on map</label>
      <label><input type="checkbox" bind:checked={scene.bars} onchange={save}/> Show health bars</label>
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
      <input class="input" placeholder="Find character or creature" bind:value={query}/>
      {#if query.trim()}
        {#each roster as p}<button class="entry" onclick={()=>{add(p.title,p.type_id==='creature',p.id);query=''}}>+ {p.title}</button>
        {:else}<span>No matching pages</span>{/each}
      {/if}
      </section>
    </details>
    {/if}
    {/if}
  </aside>
  {/if}
</div>
<style>
.field{--foe:#892e24;--ally:#264866;--mat-dark:#211912;position:relative;min-height:0;flex:1;display:grid}
.surface{min-height:0;display:flex;flex-direction:column;background:var(--bg-app)}
.ground{position:relative;flex:1;min-height:0;overflow:hidden}
.corner{position:absolute;z-index:2;display:flex;align-items:center;gap:2px;padding:3px;background:color-mix(in srgb,var(--bg-raised) 90%,transparent);border:1px solid var(--line);border-radius:20px;box-shadow:0 3px 12px #0003}
.corner{left:12px;bottom:12px}
.corner.right{left:auto;right:12px}
.corner.turn{top:12px;bottom:auto;padding-left:12px;gap:8px}
.corner.beside{left:66px}.corner.further{left:220px}
/* Fainter than on the TV: the DM has to read the map through it. */
.sky{opacity:.8;position:absolute;inset:0;overflow:hidden;pointer-events:none}
.tint{mix-blend-mode:multiply}
.corner button{padding:5px 10px;border-radius:16px;color:var(--ink-2)}
.corner b{padding:0 10px}
.corner .next{color:var(--accent);font-weight:600}
.glide{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
div.glide{pointer-events:none}
svg.glide{overflow:visible}
.lift{position:absolute;inset:0;box-shadow:0 10px 40px #0006,0 2px 8px #0005}
.mat{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab;user-select:none}
.mat.aim{cursor:crosshair}
.mat.onwall{cursor:pointer}.mat.ongrip{cursor:move}
button{font:inherit;color:inherit}
.entry{padding:6px 8px;border-radius:var(--radius-sm)}
.corner button:hover,.entry:hover,.chosen{background:color-mix(in srgb,var(--accent) 12%,transparent);color:var(--accent)}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.stats label{min-width:0;align-items:start;flex-direction:column}
.stats input[type=number]{width:100%}
.reserves{max-height:110px;overflow:auto}
.reserves:empty{display:none}
.actions{display:flex;align-items:center;gap:5px}
.actions input,.actions select{flex:1;min-width:0}
.actions button{white-space:nowrap}
.mat.panning{cursor:grabbing}
.mat:not(.building) .wall{opacity:.6}
.grab{cursor:grab}
.easing{transition:transform .15s ease-out}
@media (prefers-reduced-motion:reduce){.easing{transition:none}}
.inks{display:inline-flex;gap:6px}
.inks button{width:20px;height:20px;border-radius:50%;border:1px solid var(--line-strong)}
.inks button[aria-pressed=true]{outline:2px solid var(--ink);outline-offset:2px}
.mat.removing{cursor:default}
.mat.removing :is([data-note],[data-token],[data-party],[data-wall],[data-area]){cursor:pointer}
.mat.removing :is([data-note],[data-token],[data-party],[data-wall],[data-area]):hover{opacity:.4}
.marker,.mark{color:color-mix(in srgb,var(--kind) 82%,var(--ink))}
.marker rect{fill:var(--bg-note);stroke:currentColor}
.marker svg{pointer-events:none}
.over{opacity:.6}
.mark{flex:none;display:grid;place-items:center;width:24px;height:24px;border:1.5px solid;border-radius:5px}
.line{display:flex;align-items:center}
.line .entry{flex:1;min-width:0}
.line .off{padding:7px;opacity:.55}
.off:hover{opacity:1;color:var(--danger)}
.cut{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.aside{color:var(--ink-2)}
.off{margin-left:auto;padding:2px}
.door{cursor:pointer}
details{border-bottom:1px solid var(--line-strong)}
details section{border:0;padding-top:0}
summary{padding:13px 15px;cursor:pointer;color:var(--ink-2)}
aside{position:absolute;z-index:3;top:12px;right:12px;bottom:12px;width:min(288px,calc(100% - 24px));padding-bottom:var(--pet-clearance,0px);overflow:auto;border:1px solid var(--line-strong);background:var(--bg-note);box-shadow:0 10px 30px #0005}
aside.peek{bottom:auto;max-height:calc(100% - 70px);padding-bottom:0}
.shut{position:absolute;top:10px;right:8px;z-index:1;padding:6px;color:var(--ink-2)}
.shut:hover{color:var(--accent)}
aside.writes{display:flex;flex-direction:column;overflow:hidden;width:min(400px,calc(100% - 24px))}
aside.writes.peek{max-height:calc(100% - 82px)}
aside.writes.wide{width:min(820px,calc(100% - 90px))}
aside.peek2{width:min(320px,calc(100% - 24px));height:auto;bottom:auto}
.barrier{border:0}
.chosen{filter:drop-shadow(0 0 5px var(--accent))}
aside h3{padding-right:22px}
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
