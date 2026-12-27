<script lang="ts">
  // Full-width threads share the Dashboard banner and navigation.
  import {app} from '../store.svelte';
  import {cardTypeIds} from '../seed';
  import {kindName} from '../books';
  import {render} from '../markdown';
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
  import {sessionDesk,written} from '../sessions';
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

  const played=$derived(sessionDesk(sessions,feed.sources));

  const recent=$derived([...app.pinned,...app.recent.filter(p=>!p.pinned)].slice(0,6));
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
    const page=sessions.find(p=>p.subtype==='One-shot')??sessions[0];
    return page&&{page,body:written(feed.sources.find(s=>s[0]===page.id)?.[2]??'')};
  });
  const cast=$derived((['character','location','creature','item','quest'] as const).flatMap(key=>{
    const type=app.typeById.get(ids.get(key)??key);
    if(!type)return [];
    const pages=app.pages.filter(p=>p.type_id===type.id&&!(key==='character'&&isPartyMember(p.subtype))).sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true}));
    return key==='quest'&&!pages.length&&app.kind==='oneshot'?[]:[{type,pages}];
  }));
  function startOneshot(){
    const t=app.templatesFor(sessionId).find(t=>t.id==='one-shot');
    const title=app.settings.name??'';
    void(t?app.createFrom(t,title):app.newPage(sessionId,title,{subtype:'One-shot'}));
  }
  function follow(e:MouseEvent){
    const link=(e.target as HTMLElement).closest('a');
    if(!link||link.target)return;
    e.preventDefault();
    app.openTitle(link.dataset.title??link.textContent??'');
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
        {#if party.length}<PartyStrip members={party}/>{/if}
        <div class="overview">
          {#if short}
            <div>
              {#if app.kind==='oneshot'}
                <section class="story" aria-label="The adventure">
                  {#if oneshot}
                    <h2><button class="title" onclick={e=>app.openPage(oneshot.page.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(oneshot.page.id))}>{oneshot.page.title}</button>
                      <button class="btn edit" onclick={e=>app.openPage(oneshot.page.id,e)}>Edit</button></h2>
                    {#if oneshot.body}
                      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
                      <div class="prose" onclick={follow}>{@html render(oneshot.body,{resolve:t=>app.pageByTitle.get(t.toLowerCase()),showSecrets:app.settings.showSecrets!==false,asset:src=>app.asset(src)})}</div>
                    {:else}<p>What you write in this note shows up here, ready to run from.</p>{/if}
                  {:else}
                    <h2>The adventure</h2>
                    <p>Write the whole one-shot in one note. It shows up here, ready to run from.</p>
                    <div class="row"><button class="btn primary" onclick={startOneshot}>Write the one-shot</button></div>
                  {/if}
                </section>
              {:else}
                <h2>Sessions</h2>
                {#each sessions as p (p.id)}
                  <button class="entry" data-preview={p.id} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}><b>{p.title}</b></button>
                {:else}
                  <button class="link" onclick={()=>app.openGallery(sessionId)}>New session</button>
                {/each}
              {/if}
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
            <div class="agenda">
              <h2>Campaign notes</h2>
              {#if played.next||played.last}
                <section aria-label="Sessions">
                  {#each [played.next,played.last] as item,i}
                    {#if item}
                      {@const p=item.page}
                      <button class="entry" data-preview={p.id} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
                        <small>{i?'Last session':'Next session'}</small><b>{p.title}</b>
                      </button>
                    {/if}
                  {/each}
                </section>
              {/if}
              <section aria-label="Pinned and recent notes">
                {#each recent.filter(p=>p.id!==played.next?.page.id&&p.id!==played.last?.page.id) as p (p.id)}
                  {@const type=app.typeById.get(p.type_id)}
                  <button class="entry" data-preview={p.id} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
                    <Icon name={p.pinned?'pin':type?.icon||'file-text'} size={15}/><b>{p.title}</b><small>{p.subtype||type?.name}</small>
                  </button>
                {:else}
                  {#if !played.last&&!played.next}
                    <div class="row">
                      <button class="btn" onclick={()=>app.openGallery(sessionId)}><Icon name="plus" size={14}/>Session note</button>
                      <button class="btn" onclick={()=>app.chooseNote(ids.get('location')??'location')}><Icon name="plus" size={14}/>Location</button>
                      <button class="btn" onclick={()=>app.chooseNote(ids.get('quest')??'quest')}><Icon name="plus" size={14}/>Quest</button>
                    </div>
                  {/if}
                {/each}
              </section>
            </div>
            {#if threadsOn}
              <ThreadsPanel dashboard items={feed.threads} loaded={feed.loaded} failed={feed.failed} retry={feed.retry}/>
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
  .lap .paper>:global(.party){min-height:84px;align-content:start}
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
  .parchment :is(nav button,.wayfarer){color:var(--on-art);text-shadow:0 1px 4px #201107}
  .parchment nav button :global(svg){color:var(--art-accent)}
  .parchment :is(nav button,.wayfarer):hover{background:color-mix(in srgb,var(--on-art) 16%,transparent)}
  .parchment .recruit{color:var(--accent-ink);background:var(--accent)}
  .parchment .recruit :global(svg){color:inherit}
  .parchment .recruit:hover{color:var(--accent-ink);background:var(--accent-lite)}

  .back{display:flex;align-items:center;gap:7px;margin:0 0 14px;font-size:13px;color:var(--accent)}
  .back:hover{text-decoration:underline}

  .story h2 .title{font-size:24px;color:var(--h1)}
  .story h2{margin-bottom:16px}
  .edit{margin-left:auto;font:500 13px var(--font-ui)}
  .story .prose{max-width:78ch;font-size:15px;line-height:1.6}
  .cast h3{display:flex;align-items:center;justify-content:space-between;margin:12px 0 2px;font:600 16px/1.2 var(--font-display);color:var(--h1)}
  .cast h3:first-child{margin-top:0}
  .overview{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;gap:28px clamp(20px,3cqw,44px);margin:24px auto 0}
  .agenda{display:grid;gap:0;grid-template-columns:minmax(0,1fr)}
  .agenda h2{display:block;font-size:24px;margin:0 0 12px}
  .agenda h2::after{content:"";display:block;width:120px;height:3px;margin-top:3px;background:var(--brass)}
  .agenda small{max-width:42%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .agenda .entry :global(svg){color:var(--accent)}
  @container(max-width:800px){.overview{grid-template-columns:minmax(0,1fr)}}
  h2{display:flex;align-items:center;gap:9px;margin:0 0 9px;font:600 20px/1.2 var(--font-display);color:var(--h1)}
  .link{font:500 12.5px var(--font-ui);color:var(--link);text-align:left}
  .link:hover,.title:hover{text-decoration:underline;text-underline-offset:3px}
  .title{font:600 18px/1.2 var(--font-display);color:var(--ink);text-align:left;overflow-wrap:anywhere}
  p{margin:4px 0;font-size:13px;color:var(--ink-2)}
  small{font-size:12px;color:var(--ink-2)}
  .row{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:12px}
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
