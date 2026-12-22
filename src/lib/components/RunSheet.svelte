<script lang="ts">
  // The run sheet on a session note: where the party is, who is near them, and what is
  // written about it. It reads existing notes, pins and the party's place, and adds nothing to keep up.
  import {onMount} from 'svelte';
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {cardTypeIds} from '../seed';
  import {linkTitle} from '../links';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import {peopleFeed} from '../peopleFeed.svelte';
  import {findPeople,placeChains} from '../people';
  import {closed,type Source} from '../threads';
  import type {MapPin,MapSummary,WorldMap} from '../types';
  import {emptyParty,type Entry,type PartyDesk} from '../party';
  import {ancestors,type MapIndex} from '../maps/atlas';
  import {homePin,liveSpot,moveTo,nearest,partyOn,type Stop} from '../maps/whereabouts';
  import {boardLines,byTitle,closest,neighbours,placesNear,tickLine,type Found,type LineKind,type Near,type Reach} from '../maps/nearby';
  import BoardMap from '../maps/BoardMap.svelte';
  import SessionEncounters from '../tools/SessionEncounters.svelte';
  import Icon from './Icon.svelte';

  let {pageId,locked,secondary,renderBlock,follow}:{pageId:string;locked:boolean;secondary:boolean;renderBlock:(md:string)=>string;follow:(e:MouseEvent)=>void}=$props();

  const ids=$derived(cardTypeIds(app.types));
  const idOf=(key:string)=>ids.get(key)??key;
  const feed=peopleFeed();
  let sources=$state.raw<Source[]>([]);
  $effect(()=>{
    void app.pages;
    let current=true;
    api.threadSources().then(rows=>{if(current)sources=rows}).catch(()=>{if(current)app.notify('Could not read the notes for this run sheet.','error')});
    return ()=>{current=false};
  });

  // ----- the map -----
  let maps=$state.raw<MapSummary[]>([]),index=$state.raw<MapIndex>([]);
  let map=$state.raw<WorldMap|null>(null);
  let ready=$state(false),chosen=$state(''),aspect=$state(1);
  let board=$state<BoardMap>();
  onMount(()=>{
    if(!app.moduleOn('cartography')){ready=true;return}
    Promise.all([api.listMaps(),api.mapPins()]).then(([list,pins])=>{maps=list;index=pins})
      .catch(()=>app.notify('Could not load the maps.','error')).finally(()=>ready=true);
  });
  const pageOf=(pin:MapPin)=>pin.pageId?app.pageById.get(pin.pageId):pin.title?app.pageByTitle.get(linkTitle(pin.title).toLowerCase()):undefined;
  const nameOf=(pin:MapPin)=>pageOf(pin)?.title||(pin.title?linkTitle(pin.title):'')||pin.label||maps.find(m=>m.id===pin.map)?.name||'';
  const desk=$derived((app.settings.partyDeskV1 as PartyDesk|undefined)??emptyParty());
  const spot=$derived(liveSpot(desk));
  const nameNow=(e:{name?:string;note?:string}|undefined)=>e&&(app.pageById.get(e.note??'')?.title??e.name)||'';
  const isParty=(pin:MapPin)=>!!desk.location&&(desk.location.note?pageOf(pin)?.id===desk.location.note:nameOf(pin).toLowerCase()===desk.location.name.trim().toLowerCase());
  const partyMap=$derived((spot&&maps.some(m=>m.id===spot.map)?spot.map:undefined)??index.find(m=>m.pins.some(isParty))?.id);
  const mapId=$derived(maps.some(m=>m.id===chosen)?chosen:partyMap??maps[0]?.id??'');
  $effect(()=>{
    const id=mapId;
    looking='';
    if(!id){map=null;return}
    let current=true;
    api.getMap(id).then(m=>{if(current&&m)map={...m,data:{...m.data,pins:m.data?.pins??[]}}}).catch(()=>{if(current)app.notify('Could not load the map.','error')});
    return ()=>{current=false};
  });
  const standing=$derived(map?partyOn(map.id,map.data.pins,index,spot,isParty):undefined);
  const place=$derived(nameNow(spot)||nameNow(desk.location));

  // Looking somewhere else shows who is there without moving the party.
  let looking=$state('');
  const looked=$derived(map?.data.pins.find(p=>p.id===looking));
  let reach=$state<Reach>('near');
  const reaches:[Reach,string][]=[['here','Just here'],['near','Nearby'],['map','Whole map']];

  let undo=$state.raw<PartyDesk>();
  async function setParty(next:PartyDesk){
    const world=app.worldPath,before=$state.snapshot(desk) as PartyDesk;
    try{await app.setSetting('partyDeskV1',next);return before}
    catch{if(world===app.worldPath){app.settings.partyDeskV1=before;app.notify('Could not save the party location.','error')}}
  }
  const entryOf=(pin:MapPin):Entry=>{const page=pageOf(pin);return {name:nameOf(pin),...(page&&{note:page.id})}};
  async function moveParty(at:MapPin|{x:number;y:number}){
    if(!map)return;
    const pin='id' in at?at:undefined;
    const close=pin?undefined:nearest(at,map.data.pins.filter(p=>nameOf(p)),aspect);
    const stop:Stop={x:at.x,y:at.y,...(pin?{pin:pin.id,entry:entryOf(pin)}:{near:close&&nameOf(close)})};
    const home=homePin(map.id,ancestors(map.id,index),index,(p,m)=>maps.find(v=>v.id===m)?.category||pageOf(p)?.subtype||'');
    const before=await setParty(moveTo($state.snapshot(desk) as PartyDesk,{id:map.id,name:map.name},stop,home&&nameOf(home)?entryOf(home):undefined));
    if(before){undo=before;looking=''}
  }
  async function undoMove(){
    if(!undo)return;
    // Only the place goes back; treasure and goals may have changed since.
    if(await setParty({...$state.snapshot(desk) as PartyDesk,location:undo.location,spot:undo.spot}))undo=undefined;
  }
  function enter(pin:MapPin){if(pin.map&&maps.some(m=>m.id===pin.map))chosen=pin.map}

  // ----- who and what is in reach -----
  const near=$derived.by(()=>{
    const focus=looked?{x:looked.x,y:looked.y,pin:looked}:standing;
    const list=focus&&map?placesNear(focus,map.data.pins,index,nameOf,{aspect,scale:map.data.scale,reach}):[];
    if(!looked){
      // Without a pin, the place on the Party page still says who is here.
      const at=nameNow(spot),town=nameNow(desk.location);
      if(at&&!at.startsWith('Near ')&&(!map||spot?.map===map.id||!standing))list.unshift({title:at,d:0,here:true,far:''});
      if(town&&town!==at)list.push({title:town,d:0,here:!at,far:''});
    }else if(reach!=='here'&&map){
      const home=homePin(map.id,ancestors(map.id,index),index,(p,m)=>maps.find(v=>v.id===m)?.category||pageOf(p)?.subtype||'');
      if(home)list.push({title:nameOf(home),d:0,here:false,far:''});
    }
    const kept=reach==='here'?list.filter(n=>n.here):list;
    // The first mention of a place wins, unless a later one says it is right here.
    const all=new Map<string,Near>();
    for(const n of kept){const k=n.title.toLowerCase();if(!all.has(k)||n.here&&!all.get(k)!.here)all.set(k,n)}
    return all;
  });
  const everyone=$derived(neighbours(feed.people,near));
  let query=$state(''),more=$state(false);
  const matching=$derived.by(()=>{
    if(!query.trim())return everyone;
    const hits=new Set(findPeople(everyone.map(n=>n.person),query));
    return everyone.filter(n=>hits.has(n.person));
  });
  const SHOW=24;
  const shown=$derived(more?matching:matching.slice(0,SHOW));
  const initials=(name:string)=>name.split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();

  const chain=$derived(placeChains(app.pages,feed.rows,idOf('location')));
  const placeKeys=['location','settlement','residence','home'];
  const questPlace=$derived(new Map(feed.rows.filter(([,k])=>placeKeys.includes(k)).map(([id,,v])=>[id,linkTitle(String(Array.isArray(v)?v[0]:v))])));
  const givers=$derived(new Map(feed.rows.filter(([,k])=>k==='giver').map(([id,,v])=>[id,app.pageByTitle.get(linkTitle(String(v)).toLowerCase())?.id])));
  const lines=$derived.by(()=>{
    const people=new Map(everyone.map(n=>[n.person.page.id,n.near]));
    const out:Found[]=[],quests:{page:Found['note'];status:string;near:Near}[]=[];
    for(const [id,status,body] of sources){
      const note=app.pageById.get(id);
      if(!note)continue;
      const own=id===pageId;
      const at=own?undefined:people.get(id)??(note.type_id===idOf('location')?closest(chain(note.title),near):
        (questPlace.has(id)?closest(chain(questPlace.get(id)!),near):undefined)??people.get(givers.get(id)??''));
      if(!own&&(!at||note.type_id===idOf('session')))continue;
      if(note.type_id===idOf('quest')){if(!closed(status))quests.push({page:note,status,near:at!});else continue}
      for(const line of boardLines(body))out.push({...line,note,near:at});
    }
    const far=(n?:Near)=>n?(n.here?0:1+n.d):-1;
    return {found:out.sort((a,b)=>Number(!!a.done)-Number(!!b.done)||far(a.near)-far(b.near)||a.note.title.localeCompare(b.note.title)||a.line-b.line),
      quests:quests.sort((a,b)=>far(a.near)-far(b.near))};
  });
  const secret=$derived(app.settings.showSecrets===false);
  const of=(kinds:LineKind[])=>lines.found.filter(l=>kinds.includes(l.kind)&&!(secret&&l.kind==='Clue'));
  let sheet=$state<'plots'|'rumours'|'encounters'>('plots');
  const plots=$derived(of(['Plot','Clue'])),rumours=$derived(of(['Rumour'])),encounters=$derived(of(['Encounter']));
  const linked=$derived(((app.settings.sessionEncountersV1 as Record<string,string[]>|undefined)?.[pageId]??[]).length);
  const sheets=$derived([['plots','Plots & clues',plots.filter(l=>!l.done).length+lines.quests.length],['rumours','Rumours',rumours.filter(l=>!l.done).length],
    ['encounters','Encounters',encounters.filter(l=>!l.done).length+linked]] as const);

  async function tick(line:Found){
    let ok=false;
    try{
      await app.editNote(line.note.id,p=>{const body=tickLine(p.body,line,!line.done);if(body!==undefined){p.body=body;ok=true}});
      if(!ok)app.notify('That line has changed in its note.','error');
    }catch{app.notify('Could not save the note.','error')}
  }
  function open(e:MouseEvent,id:string){
    if(e.ctrlKey||e.metaKey||e.shiftKey||secondary)app.openPage(id);
    else app.openSplit(id);
  }
</script>

{#snippet rows(list:Found[])}
  {#each list as line (line.note.id+':'+line.line)}
    <li class:done={line.done}>
      {#if line.done!==undefined}<input type="checkbox" checked={line.done} disabled={locked&&line.note.id===pageId} aria-label={'Done: '+line.text} onchange={()=>tick(line)}/>{:else}<i></i>{/if}
      <b data-kind={line.kind}>{line.kind}</b>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions, a11y_no_static_element_interactions -->
      <div class="text" onclick={follow}>{@html renderBlock(line.text)}</div>
      {#if line.note.id!==pageId}<button class="from" data-preview={line.note.id} onclick={e=>open(e,line.note.id)}>{line.note.title}</button>{/if}
    </li>
  {/each}
{/snippet}

<section class="sheet" aria-label="Run sheet">
  <div class="top" class:mapless={ready&&!map}>
    {#if maps.length}
      <div class="map">
        <header>
          {#if maps.length>1}
            <select class="input" aria-label="Map" value={mapId} onchange={e=>chosen=e.currentTarget.value}>
              {#each maps as m (m.id)}<option value={m.id}>{m.name}{m.id===partyMap?' (party)':''}</option>{/each}
            </select>
          {:else}<strong>{maps[0].name}</strong>{/if}
          {#if undo}<button class="link" onclick={undoMove}>Undo move</button>{/if}
          {#if standing}<button class="link" onclick={()=>{looking='';board?.find()}}>Find party</button>
          {:else if partyMap&&mapId!==partyMap}<button class="link" onclick={()=>chosen=''}>Go to party</button>{/if}
        </header>
        <div class="pane">
          {#if map}
            {#key map.id}<BoardMap bind:this={board} bind:aspect {map} {standing} {looking} {nameOf} {enter} move={moveParty}
              look={pin=>looking=pin&&pin.id!==standing?.pin?.id&&pin.id!==looking?pin.id:''}/>{/key}
          {/if}
        </div>
      </div>
    {/if}

    <div class="people">
      <header>
        <h3>{looked?nameOf(looked)||'Unnamed pin':place||'Where is the party?'}</h3>
        <div class="reach" role="group" aria-label="How far to look">
          {#each reaches as [key,label]}<button aria-pressed={reach===key} onclick={()=>reach=key}>{label}</button>{/each}
        </div>
      </header>
      {#if looked}
        <p class="away">Looking ahead. The party {place?'is still at '+place:'has no place yet'}.
          {#if looked.map&&maps.some(m=>m.id===looked!.map)}<button class="link" onclick={()=>enter(looked!)}>Open its map</button>{/if}
          <button class="link" onclick={()=>moveParty(looked!)}>Move them here</button>
          <button class="link" onclick={()=>looking=''}>Back</button></p>
      {/if}
      <div class="count"><span aria-live="polite">{matching.length} {matching.length===1?'NPC':'NPCs'}</span>
        {#if everyone.length>8}<input class="input" type="search" aria-label="Search nearby NPCs" placeholder="Search" bind:value={query}/>{/if}</div>
      <div class="grid">
        {#each shown as {person,near:at} (person.page.id)}
          {@const p=person.page}
          <button class="card" class:gone={person.gone} data-preview={p.id} onclick={e=>open(e,p.id)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
            <span class="face">{#if p.banner}<img src={app.asset(p.banner)} alt="" loading="lazy" draggable="false"/>{:else}{initials(p.title)}{/if}</span>
            <strong title={p.title}>{p.title}</strong>
            <span>{person.gone||person.role||person.kind}</span>
            <small class:here={at.here}>{person.place||at.title}{at.far?' · '+at.far:''}</small>
          </button>
        {:else}
          <p class="empty">
            {#if !ready}{:else if query}No one nearby matches that.
            {:else if !place&&!looked}{maps.length?'Right-click the map to put the party somewhere. Anyone whose note says they live nearby then shows up here.':'Set the party’s location on the Party page. Anyone whose note says they live there then shows up here.'}
            {:else}No one is written down {reach==='here'?'here':'around here'} yet. Characters appear once their note has this place in Where, or sits inside it.{/if}
          </p>
        {/each}
      </div>
      {#if matching.length>SHOW}<button class="link all" onclick={()=>more=!more}>{more?'Show fewer':'Show all '+matching.length}</button>{/if}
    </div>
  </div>

  <div class="sheets" role="tablist" aria-label="Session material">
    {#each sheets as [key,label,count]}
      <button role="tab" aria-selected={sheet===key} onclick={()=>sheet=key}>{label}{#if count}<span>{count}</span>{/if}</button>
    {/each}
  </div>
  <div class="lines" role="tabpanel">
    {#if sheet==='plots'}
      <ul>
        {#each lines.quests as q (q.page.id)}
          <li><i></i><b data-kind="Quest">Quest</b><div class="text"><button class="quest" data-preview={q.page.id} onclick={e=>open(e,q.page.id)}>{q.page.title}</button>{#if q.page.summary}<span class="gist">{q.page.summary}</span>{/if}</div><span class="from">{q.near.title}</span></li>
        {/each}
        {@render rows(plots)}
      </ul>
      {#if !plots.length&&!lines.quests.length}<p class="empty">Nothing yet. Start a line with #plot or #clue in this session, or in the note of a place or NPC nearby. Quests set around here show up too.</p>{/if}
    {:else if sheet==='rumours'}
      <ul>{@render rows(rumours)}</ul>
      {#if !rumours.length}<p class="empty">Nothing yet. Start a line with #rumour in this session, or in the note of a place or NPC nearby.</p>{/if}
    {:else}
      <SessionEncounters {pageId} reading={locked}/>
      <ul>{@render rows(encounters)}</ul>
      {#if !encounters.length&&!linked}<p class="empty">Nothing yet. Link a fight from the Encounter Builder, or start a line with #encounter in a nearby note.</p>{/if}
    {/if}
  </div>
</section>

<style>
  .sheet{container-type:inline-size;font:14px/1.45 var(--font-ui)}
  .top{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:18px;height:clamp(400px,58vh,640px)}
  .top.mapless{grid-template-columns:minmax(0,1fr);height:auto;max-height:640px}
  .top.mapless .map{display:none}
  .map,.people{display:flex;flex-direction:column;min-width:0;min-height:0}
  .pane{position:relative;flex:1;min-height:0;border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden}
  header{display:flex;align-items:center;gap:14px;min-height:38px;margin-bottom:8px}
  header select{width:auto;max-width:60%;margin-right:auto}
  header strong,h3{margin:0 auto 0 0;font:600 20px/1.2 var(--font-display);color:var(--ink);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .link{color:var(--accent);font-weight:600;padding:4px 0}
  .link:hover,.quest:hover,button.from:hover{text-decoration:underline;text-underline-offset:3px}
  .reach{display:flex;flex:none;border:1px solid var(--line-strong);border-radius:var(--radius-sm)}
  .reach button{padding:6px 10px;font-size:13px;color:var(--ink-2)}
  .reach button+button{border-left:1px solid var(--line-strong)}
  .reach button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  .away{margin:0 0 8px;color:var(--ink-2)}
  .away .link{margin-left:10px}
  .count{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:32px;margin-bottom:8px;color:var(--ink-2)}
  .count input{width:min(200px,60%);height:32px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));align-content:start;gap:14px 12px;overflow:auto;min-height:0;flex:1;padding-right:4px}
  .card{display:block;text-align:left;min-width:0;color:var(--ink-2);font-size:13px;line-height:1.35}
  .card>strong,.card>span,.card>small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .card strong{font:600 15px/1.3 var(--font-display);color:var(--ink);margin-top:6px}
  .card small{font-size:12px;color:var(--ink-2)}
  .card small.here{color:var(--accent)}
  .card:hover strong{color:var(--accent)}
  .card .face{display:grid;place-items:center;aspect-ratio:1;background:var(--bg-embed);border:1px solid var(--line-strong);border-radius:var(--radius-sm);font:500 30px var(--font-display);color:var(--ink-3)}
  .card:hover .face{border-color:var(--accent)}
  .face img{width:100%;height:100%;object-fit:cover;object-position:50% 20%;display:block}
  .gone .face{filter:grayscale(1);opacity:.6}
  .all{align-self:start;margin-top:8px}
  .empty{grid-column:1/-1;color:var(--ink-2);max-width:56ch;margin:6px 0}
  .sheets{display:flex;gap:22px;margin-top:22px;border-bottom:1px solid var(--line-strong);overflow-x:auto}
  .sheets button{padding:8px 0;margin-bottom:-1px;border-bottom:2px solid transparent;color:var(--ink-2);font-size:15px;white-space:nowrap}
  .sheets button[aria-selected=true]{color:var(--ink);border-color:var(--accent);font-weight:600}
  .sheets span{margin-left:6px;font-size:12px;font-weight:400;color:var(--ink-2)}
  .lines{padding:10px 0 20px;min-height:120px}
  ul{list-style:none;margin:0;padding:0}
  li{display:grid;grid-template-columns:18px 72px minmax(0,1fr) auto;gap:10px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--line)}
  li input{margin:0;accent-color:var(--accent);align-self:center}
  li b{font-weight:600;font-size:13px;color:var(--accent)}
  li b[data-kind=Clue]{color:var(--h3)}
  .text{font:16px/1.45 var(--font-display);color:var(--ink);overflow-wrap:anywhere}
  .text :global(p){margin:0;display:inline}
  .quest{font:inherit;color:var(--link)}
  .gist{margin-left:10px}
  .from{font-size:13px;color:var(--ink-2);text-align:right;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .done .text,.done b{text-decoration:line-through;opacity:.6}
  @container(max-width:760px){
    .top{grid-template-columns:minmax(0,1fr);height:auto}
    .pane{flex:none;height:320px}
    .grid{max-height:420px}
    li{grid-template-columns:18px 64px minmax(0,1fr)}
    li .from{grid-column:3;text-align:left;justify-self:start}
  }
</style>
