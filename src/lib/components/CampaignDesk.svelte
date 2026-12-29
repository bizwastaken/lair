<script lang="ts">
  // Full-width threads share the Dashboard banner and navigation.
  import {app} from '../store.svelte';
  import {cardTypeIds} from '../seed';
  import {kindName} from '../books';
  import {isPartyMember} from '../noteFolders';
  import {fmtLong} from '../calendar';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import DeskTools from './DeskTools.svelte';
  import CalendarWidget from '../widgets/CalendarWidget.svelte';
  import {hinted} from '../shortcuts.svelte';
  import {moduleForView} from '../modules/core';
  import {SCREENS} from '../screens';
  import {api} from '../api';
  import {initiative} from '../tools/initiative.svelte';
  import {wayfarer} from '../tools/wayfarer.svelte';
  import WayfarerDialog from '../tools/WayfarerDialog.svelte';
  import {threadFeed} from '../threadFeed.svelte';
  import {liveSpot} from '../maps/whereabouts';
  import type {PartyDesk} from '../party';
  import Icon from './Icon.svelte';
  import Painting from './Painting.svelte';
  import Frontispiece from './Frontispiece.svelte';
  import Home from './Home.svelte';
  import PartyStrip from './PartyStrip.svelte';
  import ThreadsPanel from './ThreadsPanel.svelte';

  const desk=$derived(app.view.name==='home'?app.view.desk:undefined);
  const ids=$derived(cardTypeIds(app.types));
  const sessionId=$derived(ids.get('session')??'session');
  const people=$derived(ids.get('character')??'character');
  const sessions=$derived(app.pages.filter(p=>p.type_id===sessionId&&p.subtype!=='Scene').sort((a,b)=>b.updated-a.updated));
  const party=$derived(app.pages.filter(p=>p.type_id===people&&isPartyMember(p.subtype)));
  const partyDesk=$derived(app.settings.partyDeskV1 as PartyDesk|undefined);
  const place=$derived(partyDesk?.location?.note?app.pageById.get(partyDesk.location.note):undefined);

  const feed=threadFeed(()=>app.view.name==='home'&&!app.view.board);
  const threadsOn=$derived(app.moduleOn('threads'));

  const mapsOn=$derived(app.moduleOn('cartography'));
  const tableOn=$derived(app.moduleOn('vtt'));
  let scroller=$state<HTMLElement>();
  $effect(()=>{void desk;if(scroller)scroller.scrollTop=0});

  // Every button here opens a full page. Tools that open in the right sidebar are in the Tools menu.
  const screens=$derived(SCREENS.filter(([view])=>app.moduleOn(moduleForView(view)?.id??'')));
  // Wayfarer is an extra module and needs the desktop app. The light is green only while players can be reached.
  const online=$derived(api.backend==='sqlite'&&app.moduleOn('wayfarer'));
  const live=$derived(!!wayfarer.linked&&!wayfarer.broken);
  const link=$derived(live?'Online':'Offline');
  const linkHint=$derived('Wayfarer '+(live?'is connected':wayfarer.broken?'has a sync problem':'is not connected')+'. Click to open sync.');
  let sync=$state(false);
  const short=$derived(app.kind!=='campaign');
  const oneshot=$derived.by(()=>{
    if(app.kind!=='oneshot')return;
    return sessions.find(p=>p.subtype==='One-shot');
  });
  const sessionNote=$derived(sessions.find(p=>p.subtype!=='One-shot'));
  const cast=$derived((['character','location','creature','item','quest'] as const).flatMap(key=>{
    const type=app.typeById.get(ids.get(key)??key);
    if(!type)return [];
    const pages=app.pages.filter(p=>p.type_id===type.id&&!(key==='character'&&isPartyMember(p.subtype))).sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true}));
    return [{type,pages}];
  }));
  /** What happened on the night, kept apart from the adventure itself. */
  function startSession(){
    const t=app.templatesFor(sessionId).find(t=>t.id==='session');
    void(t?app.createFrom(t):app.newPage(sessionId));
  }
  function startOneshot(){
    const t=app.templatesFor(sessionId).find(t=>t.id==='one-shot');
    const title=app.settings.name??'';
    void(t?app.createFrom(t,title):app.newPage(sessionId,title,{subtype:'One-shot'}));
  }
</script>

{#if app.view.name==='home'&&app.view.board}
  <Home/>
  <button class="btn board-exit" onclick={()=>app.go({name:'home'})}><Icon name="book-open" size={15}/> Dashboard</button>
{:else}
  <article class:parchment={app.paintings} class:lap={app.paintings&&!desk&&!!party.length} bind:this={scroller}>
    <header>
      {#if app.paintings}<Painting scope="dashboard" painting="departure" custom={app.settings.banner?app.asset(String(app.settings.banner)):''}/>
      {:else if app.settings.banner}<div class="photo" style:background-image={'url("'+app.asset(String(app.settings.banner))+'")'}></div>
      {:else}<Frontispiece/>{/if}
      <h1 class:painted-title={app.paintings}>{app.settings.name||'Gamemaster'}</h1>
      <div class="facts">
        {#if short}<span><Icon name="book-open" size={14}/>{kindName(app.kind)}</span>{/if}
        {#if app.moduleOn('timeline')}<button onclick={()=>app.go({name:'timeline'})}><Icon name="calendar-days" size={14}/>{fmtLong(app.calendar,app.today)}</button>{/if}
        {#if place}<button data-preview={place.id} onclick={e=>app.openPage(place.id,e)}><Icon name="map-pin" size={14}/>{place.title}</button>
        {:else if partyDesk?.location&&!liveSpot(partyDesk)}<span><Icon name="map-pin" size={14}/>{partyDesk.location.name}</span>{/if}
      </div>
      <div class="bar">
      <nav aria-label="World views">
        {#if app.kind==='oneshot'}
          <button class="main" onclick={e=>oneshot?app.openPage(oneshot.id,e):startOneshot()} oncontextmenu={e=>{if(oneshot)showMenu(e,pageMenu(oneshot.id))}}><Icon name="hourglass" size={16}/>{oneshot?'Open the one-shot':'Write the one-shot'}</button>
          <button onclick={e=>sessionNote?app.openPage(sessionNote.id,e):startSession()} oncontextmenu={e=>{if(sessionNote)showMenu(e,pageMenu(sessionNote.id))}}><Icon name="feather" size={16}/>Session note</button>
        {/if}
        {#each screens as [view,label,icon] (view)}
          <button title={hinted(label,'view:'+view)} onclick={()=>app.go({name:view})}><Icon name={icon} size={16}/>{label}</button>
        {/each}
      </nav>
      {#if !desk}
        <div class="players">
          {#if party.length}
            <div class="look" role="group" aria-label="Show players as">
              {#each [['cards','Cards','grid-2x2'],['list','List','list']] as const as [look,label,icon] (look)}
                <button title={'Show players as '+(look==='list'?'a list':'cards')} aria-label={label} aria-pressed={app.prefs.partyView===look} onclick={()=>app.setPref('partyView',look)}><Icon name={icon} size={16}/></button>
              {/each}
            </div>
          {/if}
          <button class="recruit" onclick={()=>app.newPartyMember(people)}><Icon name="plus" size={15}/>Add a party member</button>
        </div>
      {/if}
      {#if online}
        <button class="wayfarer" class:live aria-haspopup="dialog" aria-label={'Wayfarer '+link.toLowerCase()} title={linkHint} onclick={()=>sync=true}><i></i>{link}</button>
      {/if}
      </div>
    </header>
    <div class="paper">
      {#if sync}<WayfarerDialog combat={initiative.combat} close={()=>sync=false}/>{/if}

      {#if desk}
        <button class="back" onclick={()=>app.go({name:'home'})}><Icon name="arrow-left" size={15}/>Dashboard</button>
      {/if}
      {#if desk==='threads'&&threadsOn}
        <ThreadsPanel full items={feed.threads} loaded={feed.loaded} failed={feed.failed} retry={feed.retry}/>
      {:else}
        {#if party.length}<div class="roster"><PartyStrip members={party}/></div>{/if}
        <div class="overview">
          {#if app.kind==='oneshot'}
            {#if app.moduleOn('travel')||app.moduleOn('timer')}<DeskTools pace={false}/>{/if}
            {#if tableOn}<div class="destinations table"><button class="battle" onclick={()=>app.go({name:'table'})}>
              <strong>VTT</strong>
              <span>Open the virtual tabletop to run an encounter.</span>
            </button></div>{/if}
          {:else if short}
            <div>
              <h2>Sessions</h2>
              {#each sessions as p (p.id)}
                <button class="entry" data-preview={p.id} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}><b>{p.title}</b></button>
              {:else}
                <button class="link" onclick={()=>app.openGallery(sessionId)}>New session</button>
              {/each}
            </div>
            <section class="cast" aria-label="In this adventure">
              {#each cast as {type,pages} (type.id)}
                <h3>{type.plural}<button class="glyph" title={'New '+type.name.toLowerCase()} aria-label={'New '+type.name.toLowerCase()} onclick={()=>app.chooseNote(type.id)}><Icon name="plus" size={15}/></button></h3>
                {#each pages.slice(0,12) as p (p.id)}
                  <button class="entry" data-preview={p.id} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}><b>{p.title}</b><small>{p.subtype}</small></button>
                {/each}
                {#if pages.length>12}<button class="link" onclick={()=>app.go({name:'type',id:type.id})}>See all {pages.length}</button>{/if}
              {/each}
            </section>
          {:else}
            <CalendarWidget dashboard/>
            {#if app.moduleOn('travel')||app.moduleOn('timer')}<DeskTools/>{/if}
            {#if mapsOn || tableOn || threadsOn}
              <div class="table-row" class:solo={!threadsOn || !(mapsOn || tableOn)}>
                {#if mapsOn || tableOn}
                  <div role="group" class="destinations" aria-label="Maps and tabletop">
                    {#if mapsOn}
                      <button class="world" onclick={()=>app.go({name:'maps'})}>
                        <strong>World map</strong>
                        <span>Explore regions, settlements and linked locations.</span>
                      </button>
                    {/if}
                    {#if tableOn}
                      <button class="battle" onclick={()=>app.go({name:'table'})}>
                        <strong>VTT</strong>
                        <span>Open the virtual tabletop to run an encounter.</span>
                      </button>
                    {/if}
                  </div>
                {/if}
                {#if threadsOn}
                  <ThreadsPanel dashboard items={feed.threads} loaded={feed.loaded} failed={feed.failed} retry={feed.retry}/>
                {/if}
              </div>
            {/if}
          {/if}
        </div>
      {/if}
    </div>
  </article>
{/if}

<style>
  article{height:100%;overflow-y:auto;background:var(--bg-note);container-type:inline-size;font:14px/1.45 var(--font-ui)}
  /* The banner runs edge to edge. What is in it lines up with the page below. */
  article{--side:max(clamp(14px,2.4cqw,40px),calc(50cqw - 620px))}
  .paper{padding:18px var(--side) var(--pet-clearance,50px)}
  /* The party's cards sit half on the banner, as they do on Wayfarer. */
  .lap header{padding-bottom:96px}
  .lap .paper{position:relative;z-index:1;margin-top:-84px;padding-top:0}
  /* A short list of players still clears the banner, so nothing below it sits on the banner's edge. */
  .roster{min-height:84px}
  .board-exit{position:absolute;top:12px;right:18px;background:var(--bg-raised);z-index:6}

  header{position:relative;isolation:isolate;min-height:104px;padding:18px var(--side) 12px;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;border-bottom:1px solid var(--line-strong)}
  .photo{position:absolute;inset:0 0 0 58%;background:center/cover}
  h1{position:relative;margin:0 0 7px;font:600 clamp(28px,2.7cqw,40px)/1.05 var(--font-display);letter-spacing:-.02em;overflow-wrap:anywhere}
  .facts{position:relative;display:flex;flex-wrap:wrap;gap:4px 20px;font-size:13px;color:var(--ink-2)}
  .facts>*{display:flex;align-items:center;gap:7px}
  .facts button:hover{text-decoration:underline;text-underline-offset:3px}
  .parchment header{min-height:var(--banner-height,clamp(150px,15cqw,240px))}
  .parchment.lap header{min-height:var(--banner-height,clamp(270px,23cqw,400px))}
  .parchment .facts{color:var(--on-art);text-shadow:0 1px 4px #201107}

  .bar{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding-top:12px}
  nav{display:flex;flex-wrap:wrap;gap:4px}
  nav button,.wayfarer,.recruit{display:flex;align-items:center;gap:7px;height:34px;padding:0 12px;font-size:13px;font-weight:500;color:var(--ink-2);border-radius:var(--radius-sm)}
  nav button :global(svg),.recruit :global(svg){color:var(--accent)}
  .players{display:flex;align-items:center;gap:10px;margin-left:auto}
  /* Cards or a list, for the players below. */
  .look{display:flex;padding:2px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius-sm)}
  .look button{display:grid;place-items:center;width:32px;height:28px;color:var(--ink-2);border-radius:var(--radius-sm)}
  .look button:hover{color:var(--accent)}
  .look button[aria-pressed=true]{color:var(--accent-ink);background:var(--accent)}
  nav+.wayfarer{margin-left:auto}
  .wayfarer i{width:9px;height:9px;border-radius:50%;background:var(--danger)}
  .wayfarer.live i{background:var(--good)}
  nav button:hover,.wayfarer:hover,.recruit:hover{color:var(--ink);background:var(--accent-soft)}
  nav{margin-left:-12px}
  nav .main,.parchment nav .main{margin:0 6px 0 12px;color:var(--accent-ink);background:var(--accent);text-shadow:none}
  nav .main :global(svg),.parchment nav .main :global(svg){color:inherit}
  nav .main:hover,.parchment nav .main:hover{color:var(--accent-ink);background:var(--accent-lite)}
  .table{min-height:260px;align-self:stretch}
  .parchment :is(nav button,.wayfarer){color:var(--on-art);text-shadow:0 1px 4px #201107}
  .parchment nav button :global(svg){color:var(--art-accent)}
  .parchment :is(nav button,.wayfarer):hover{background:color-mix(in srgb,var(--on-art) 16%,transparent)}
  .parchment .recruit{color:var(--accent-ink);background:var(--accent)}
  .parchment .recruit :global(svg){color:inherit}
  .parchment .recruit:hover{color:var(--accent-ink);background:var(--accent-lite)}

  .back{display:flex;align-items:center;gap:7px;margin:0 0 14px;font-size:13px;color:var(--accent)}
  .back:hover{text-decoration:underline}

  .cast h3{display:flex;align-items:center;justify-content:space-between;margin:12px 0 2px;font:600 16px/1.2 var(--font-display);color:var(--h1)}
  .cast h3:first-child{margin-top:0}
  .overview{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;gap:28px clamp(20px,3cqw,44px);margin:24px auto 0}
  .table-row{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:clamp(360px,37cqw,490px);gap:inherit}
  .table-row.solo{grid-template-columns:minmax(0,1fr)}
  .destinations{display:grid;grid-auto-rows:minmax(0,1fr);min-width:0;gap:12px;padding:12px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .destinations button{display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;gap:5px;min-width:0;text-align:left;padding:clamp(14px,1.8cqw,26px);background:var(--binding) center/cover;color:var(--on-art);border-radius:var(--radius-sm);border:1px solid var(--line);box-shadow:inset 0 -115px 85px -45px color-mix(in srgb,var(--binding) 92%,black);text-shadow:0 1px 4px var(--binding)}
  .destinations .world{background-image:url('/art/sierra.jpg');background-position:center 52%}
  .destinations .battle{background-image:url('/art/empire-destruction.jpg');background-position:center 50%}
  .destinations button:is(:hover,:focus-visible){border-color:var(--brass);outline:1px solid var(--brass);outline-offset:1px}
  .destinations strong{font:600 clamp(24px,2.5cqw,32px)/1.1 var(--font-display)}
  .destinations span{font:500 14px/1.4 var(--font-ui)}
  @container(max-width:800px){.overview,.table-row{grid-template-columns:minmax(0,1fr)}}
  h2{display:flex;align-items:center;gap:9px;margin:0 0 9px;font:600 20px/1.2 var(--font-display);color:var(--h1)}
  .link{font:500 12.5px var(--font-ui);color:var(--link);text-align:left}
  .link:hover{text-decoration:underline;text-underline-offset:3px}
  small{font-size:12px;color:var(--ink-2)}
  .glyph{display:grid;place-items:center;width:28px;height:28px;flex:none;color:var(--ink-2);border-radius:var(--radius-sm)}
  .glyph:hover{color:var(--accent);background:var(--accent-soft)}
  .entry{display:flex;align-items:center;gap:10px;width:100%;padding:8px 0;text-align:left;border-top:1px solid var(--line)}
  .entry b{flex:1;min-width:0;font-weight:500;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .entry small{flex:none}
  .entry:hover b{color:var(--link)}
  @container(max-width:820px){
    header :global(svg[viewBox="0 0 540 150"]),.photo{display:none}
  }
</style>
