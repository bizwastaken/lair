<script lang="ts">
  // The Dashboard: one page of widgets the DM chooses. DeskGrid.svelte places them; what each one shows is here.
  // Planning a session and reading threads at full width open over it (`desk` in the view).
  import {app} from '../store.svelte';
  import {cardTypeIds} from '../seed';
  import {kindName} from '../books';
  import {render} from '../markdown';
  import {isPartyMember} from '../noteFolders';
  import {addDays,fmtDay,fmtIso,fmtLong,moonPhase,parseDate} from '../calendar';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import {inspectCreature,showTool} from '../toolkit.svelte';
  import {ADDED,type DeskWidget,type Placed} from '../deskLayout';
  import ModulePanel from '../modules/ModulePanel.svelte';
  import CalendarWidget from '../widgets/CalendarWidget.svelte';
  import DiceWidget from '../widgets/DiceWidget.svelte';
  import InitiativeWidget from '../widgets/InitiativeWidget.svelte';
  import RulesWidget from '../widgets/RulesWidget.svelte';
  import SoundWidget from '../widgets/SoundWidget.svelte';
  import RollWidget from '../widgets/RollWidget.svelte';
  import DeskTimer from '../widgets/DeskTimer.svelte';
  import DeskNote from '../widgets/DeskNote.svelte';
  import DeskPicture from '../widgets/DeskPicture.svelte';
  import DeskNames from '../widgets/DeskNames.svelte';
  import DeskSound from '../widgets/DeskSound.svelte';
  import TravelWidget from '../widgets/TravelWidget.svelte';
  import DeskGrid from './DeskGrid.svelte';
  import {hinted} from '../shortcuts.svelte';
  import {moduleForView} from '../modules/core';
  import {SCREENS} from '../screens';
  import {api} from '../api';
  import {initiative} from '../tools/initiative.svelte';
  import {wayfarer} from '../tools/wayfarer.svelte';
  import WayfarerDialog from '../tools/WayfarerDialog.svelte';
  import {threadFeed} from '../threadFeed.svelte';
  import {glance,readDraft,sessionDesk,sessionTitle,written,type Draft,type SessionPlan} from '../sessionPlan';
  import type {PartyDesk} from '../party';
  import Icon from './Icon.svelte';
  import Painting from './Painting.svelte';
  import Frontispiece from './Frontispiece.svelte';
  import Home from './Home.svelte';
  import PartyStrip from './PartyStrip.svelte';
  import ThreadsPanel from './ThreadsPanel.svelte';
  import SessionPlanning from './SessionPlanning.svelte';
  import Scratchpad from './Scratchpad.svelte';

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
  const coming=$derived(feed.threads.filter(t=>t.kind==='Event').slice(0,4));

  const draft=$derived(readDraft(app.settings.sessionPlanV1 as Draft|SessionPlan|null,app.pageById,fmtIso(app.today)));
  const drafting=$derived(!!draft.body.trim());
  const played=$derived(sessionDesk(sessions,feed.sources));
  const scenes=$derived(glance(drafting?draft.body:played.next?.body??''));
  const moon=$derived(moonPhase(app.calendar,app.today));

  let pins=$state(false);
  const notes=$derived(pins?app.pinned:app.recent);
  let scroller=$state<HTMLElement>();
  $effect(()=>{void desk;if(scroller)scroller.scrollTop=0});

  // Every button here opens a full page. Tools that open in the right sidebar are in the Tools menu.
  const screens=$derived(SCREENS.filter(([view])=>app.moduleOn(moduleForView(view)?.id??'')));
  // Wayfarer needs the desktop app. The light is green only while players can be reached.
  const online=$derived(api.backend==='sqlite'&&app.moduleOn('initiative'));
  const live=$derived(!!wayfarer.linked&&!wayfarer.broken);
  const link=$derived(live?'Online':'Offline');
  const linkHint=$derived('Wayfarer '+(live?'is connected':wayfarer.broken?'has a sync problem':'is not connected')+'. Click to open sync.');
  let sync=$state(false);
  let editing=$state(false);
  $effect(()=>{if(desk)editing=false});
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
  const ordered=$derived([...sessions].sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true})));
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
  const step=(n:number)=>app.setToday(addDays(app.calendar,app.today,n));
</script>

{#snippet nextSession()}
  <section class="card" aria-label="Next session">
    <h2><Icon name="feather" size={16}/>Next session</h2>
    {#if drafting||played.next}
      <button class="title" onclick={e=>drafting?app.go({name:'home',desk:'plan'}):app.openPage(played.next!.page.id,e)}>
        {drafting?draft.title||sessionTitle(sessions.length,app.pageByTitle):played.next!.page.title}</button>
      {#if scenes.length}
        <ol>{#each scenes.slice(0,6) as scene,i (i)}<li>{scene}</li>{/each}</ol>
        {#if scenes.length>6}<small>and {scenes.length-6} more</small>{/if}
      {/if}
    {:else}
      <p>Nothing planned yet.</p>
    {/if}
    <div class="row">
      {#if !drafting&&played.next}<button class="btn primary" onclick={e=>app.openPage(played.next!.page.id,e)}>Open session</button>
      {:else}<button class="btn primary" onclick={()=>app.go({name:'home',desk:'plan'})}>{drafting?'Continue planning':'Plan a session'}</button>{/if}
    </div>
    {#if drafting&&played.next}
      {@const next=played.next.page}
      <div class="last">
        <small>Already planned</small>
        <button class="link" data-preview={next.id} onclick={e=>app.openPage(next.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(next.id))}>{next.title}</button>
      </div>
    {/if}
    {#if played.last}
      {@const last=played.last.page}
      <div class="last">
        <small>Last time</small>
        <button class="link" data-preview={last.id} onclick={e=>app.openPage(last.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(last.id))}>{last.title}</button>
        {#if last.summary}<p>{last.summary}</p>{/if}
      </div>
    {/if}
  </section>
{/snippet}

{#snippet widget(w:DeskWidget,item:Placed,change:(c:Partial<Placed>)=>void)}
  {#if w.id==='party'}<PartyStrip members={party} typeId={people} compact={item.size==='S'} pairs={item.size==='M'}/>
  {:else if w.id==='session'}{@render nextSession()}
  {:else if w.id==='threads'}<ThreadsPanel fill items={feed.threads} loaded={feed.loaded} failed={feed.failed} retry={feed.retry}/>
  {:else if w.id==='timer'}<DeskTimer {item} {change}/>
  {:else if w.id==='note'}<DeskNote {item} {change}/>
  {:else if w.id==='picture'}<DeskPicture {item} {change}/>
  {:else if w.id==='names'}<DeskNames {item} {change}/>
  {:else if w.id==='weather'||w.id==='rest'}<section class="card roll" aria-label={w.name}><RollWidget kind={w.id} compact/></section>
  {:else if w.id==='soundbar'&&item.size==='S'}<DeskSound/>
  {:else if w.id==='ideas'}<section class="card pad"><Scratchpad/></section>
  {:else if w.id==='story'}
    <section class="card story" aria-label="The adventure">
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
  {:else if w.id==='sessions'}
    <section class="card" aria-label="Sessions">
      <h2>Sessions</h2>
      {#each ordered as p (p.id)}
        <button class="entry" data-preview={p.id} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}><b>{p.title}</b></button>
      {/each}
    </section>
  {:else if w.id==='cast'}
    <section class="card cast" aria-label="In this adventure">
      {#each cast as {type,pages} (type.id)}
        <h3>{type.plural}<button class="glyph" title={'New '+type.name.toLowerCase()} aria-label={'New '+type.name.toLowerCase()} onclick={()=>app.chooseNote(type.id)}><Icon name="plus" size={15}/></button></h3>
        {#each pages.slice(0,12) as p (p.id)}
          <button class="entry" data-preview={p.id} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}><b>{p.title}</b><small>{p.subtype}</small></button>
        {/each}
        {#if pages.length>12}<button class="link" onclick={()=>app.go({name:'type',id:type.id})}>See all {pages.length}</button>{/if}
      {/each}
    </section>
  {:else if w.id==='calendar'&&item.size==='S'}
    <section class="card day" aria-label="Today">
      <div class="today">
        <button class="glyph" title="Back one day" onclick={()=>step(-1)}><Icon name="chevron-left" size={16}/></button>
        <div><strong>{app.today.day}</strong></div>
        <button class="glyph" title="Forward one day" onclick={()=>step(1)}><Icon name="chevron-right" size={16}/></button>
      </div>
      <b title={fmtDay(app.calendar,app.today)}>{app.calendar.months[app.today.month]?.name}</b>
      {#if coming[0]}{@const t=coming[0]}<button class="link" data-preview={t.note.id} onclick={e=>app.openPage(t.note.id,e)}>{t.text}, {t.detail.split(' · ')[0].toLowerCase()}</button>
      {:else if moon}<small>{moon.name}: {moon.phase}</small>{/if}
    </section>
  {:else if w.id==='calendar'&&item.size==='M'}
    <section class="card" aria-label="Calendar">
      <h2><Icon name="calendar-days" size={16}/>Today</h2>
      <div class="today">
        <button class="glyph" title="Back one day" onclick={()=>step(-1)}><Icon name="chevron-left" size={16}/></button>
        <div><b>{fmtDay(app.calendar,app.today)}</b>{#if moon}<small>{moon.name}: {moon.phase}</small>{/if}</div>
        <button class="glyph" title="Forward one day" onclick={()=>step(1)}><Icon name="chevron-right" size={16}/></button>
      </div>
      {#each coming as t (t.key)}
        <button class="entry" data-preview={t.note.id} title={fmtLong(app.calendar,parseDate(t.note.date)??app.today)}
          onclick={e=>app.openPage(t.note.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(t.note.id))}>
          <b>{t.text}</b><small>{t.detail.split(' · ')[0]}</small></button>
      {:else}<p>No dated events ahead.</p>{/each}
      <div class="row"><button class="link" onclick={()=>showTool('Travel')}>Weather and rest</button><button class="link" onclick={()=>app.go({name:'timeline'})}>Timeline</button></div>
    </section>
  {:else if w.id==='recent'}
    <section class="card" aria-label={pins?'Pinned pages':'Recent pages'}>
      <h2><Icon name={pins?'pin':'hourglass'} size={16}/>{pins?'Pinned':'Recent'}
        <button class="link" onclick={()=>pins=!pins}>{pins?'Show recent':'Show pinned'}</button></h2>
      {#each notes.slice(0,8) as p (p.id)}
        {@const type=app.typeById.get(p.type_id)}
        <button class="entry" data-preview={p.id} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
          <Icon name={type?.icon??'file-text'} size={15}/><b>{p.title}</b><small>{p.type_id===sessionId?'Session':p.subtype||type?.name||'Page'}</small></button>
      {:else}
        {#if pins}<p>Pin a page from its header to keep it here.</p>
        {:else}<p>Pages you write will show up here.</p>{/if}
      {/each}
    </section>
  {:else}
    <section class="card tool" aria-label={w.name}>
      <!-- The calendar shows its own name. -->
      {#if w.id!=='calendar'}<h2><Icon name={w.icon} size={16}/>{w.name}</h2>{/if}
      <div class="scroll">
        {#if w.id.startsWith(ADDED)}<ModulePanel id={w.id.slice(ADDED.length)}/>
        {:else if w.id==='calendar'}<CalendarWidget/>
        {:else if w.id==='initiative'}<InitiativeWidget inspect={inspectCreature}/>
        {:else if w.id==='dice'}<DiceWidget/>
        {:else if w.id==='soundbar'}<SoundWidget/>
        {:else if w.id==='travel'}<TravelWidget/>
        {:else if w.id==='rules'}<RulesWidget/>
        {/if}
      </div>
    </section>
  {/if}
{/snippet}

{#if app.view.name==='home'&&app.view.board}
  <Home/>
  <button class="btn board-exit" onclick={()=>app.go({name:'home'})}><Icon name="book-open" size={15}/> Dashboard</button>
{:else}
  <article class:parchment={app.paintings} bind:this={scroller}>
    <div class="paper">
      <header>
        {#if app.paintings}<Painting scope="dashboard" painting="departure" custom={app.settings.banner?app.asset(String(app.settings.banner)):''}/>
        {:else if app.settings.banner}<div class="photo" style:background-image={'url("'+app.asset(String(app.settings.banner))+'")'}></div>
        {:else}<Frontispiece/>{/if}
        <h1 class:painted-title={app.paintings}>{app.settings.name||'Gamemaster'}</h1>
        <div class="facts">
          {#if short}<span><Icon name="book-open" size={14}/>{kindName(app.kind)}</span>{/if}
          {#if app.moduleOn('timeline')}<button onclick={()=>app.go({name:'timeline'})}><Icon name="calendar-days" size={14}/>{fmtLong(app.calendar,app.today)}</button>{/if}
          {#if place}<button data-preview={place.id} onclick={e=>app.openPage(place.id,e)}><Icon name="map-pin" size={14}/>{place.title}</button>
          {:else if partyDesk?.location}<span><Icon name="map-pin" size={14}/>{partyDesk.location.name}</span>{/if}
        </div>
      </header>

      <div class="bar">
      <nav aria-label="World views">
        {#each screens as [view,label,icon] (view)}
          <button title={hinted(label,'view:'+view)} onclick={()=>app.go({name:view})}><Icon name={icon} size={16}/>{label}</button>
        {/each}
      </nav>
      {#if !desk&&!editing}<button class="custom" aria-pressed={editing} title="Choose and arrange the widgets on this page" onclick={()=>editing=!editing}><Icon name="sliders-horizontal" size={15}/>Customise</button>{/if}
      {#if online}
        <button class="wayfarer" class:live aria-haspopup="dialog" aria-label={'Wayfarer '+link.toLowerCase()} title={linkHint} onclick={()=>sync=true}><i></i>{link}</button>
      {/if}
      </div>
      {#if sync}<WayfarerDialog combat={initiative.combat} close={()=>sync=false}/>{/if}

      {#if desk}
        <button class="back" onclick={()=>app.go({name:'home'})}><Icon name="arrow-left" size={15}/>Dashboard</button>
      {/if}
      {#if desk==='plan'}
        <SessionPlanning/>
      {:else if desk==='threads'&&threadsOn}
        <ThreadsPanel full items={feed.threads} loaded={feed.loaded} failed={feed.failed} retry={feed.retry}/>
      {:else}
        <DeskGrid {widget} members={party.length} bind:editing/>
      {/if}
    </div>
  </article>
{/if}

<style>
  article{height:100%;overflow-y:auto;background:var(--bg-note);container-type:inline-size;font:14px/1.45 var(--font-ui)}
  .paper{max-width:1960px;margin:auto;padding:18px clamp(14px,2.4cqw,40px) var(--pet-clearance,50px)}
  .board-exit{position:absolute;top:12px;right:18px;background:var(--bg-raised);z-index:6}

  header{position:relative;isolation:isolate;min-height:104px;padding:18px clamp(20px,2.4cqw,36px);display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;border-bottom:1px solid var(--line-strong)}
  .photo{position:absolute;inset:0 0 0 58%;background:center/cover}
  h1{position:relative;margin:0 0 7px;font:600 clamp(28px,2.7cqw,40px)/1.05 var(--font-display);letter-spacing:-.02em;overflow-wrap:anywhere}
  .facts{position:relative;display:flex;flex-wrap:wrap;gap:4px 20px;font-size:13px;color:var(--ink-2)}
  .facts>*{display:flex;align-items:center;gap:7px}
  .facts button:hover{text-decoration:underline;text-underline-offset:3px}
  .parchment header{min-height:var(--banner-height,clamp(132px,17cqw,262px))}
  .parchment .facts{color:var(--on-art);text-shadow:0 1px 4px #201107}

  .bar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:10px 0 14px}
  nav{display:flex;flex-wrap:wrap;gap:4px}
  nav button,.wayfarer,.custom{display:flex;align-items:center;gap:7px;height:34px;padding:0 12px;font-size:13px;font-weight:500;color:var(--ink-2);border-radius:var(--radius-sm)}
  nav button :global(svg),.custom :global(svg){color:var(--accent)}
  .custom{margin-left:auto}
  nav+.wayfarer{margin-left:auto}
  .wayfarer i{width:9px;height:9px;border-radius:50%;background:var(--danger)}
  .wayfarer.live i{background:var(--good)}
  nav button:hover,.wayfarer:hover,.custom:hover,.custom[aria-pressed=true]{color:var(--ink);background:var(--accent-soft)}

  .back{display:flex;align-items:center;gap:7px;margin:0 0 14px;font-size:13px;color:var(--accent)}
  .back:hover{text-decoration:underline}

  .story h2 .title{font-size:24px;color:var(--h1)}
  .story h2{margin-bottom:16px}
  .edit{margin-left:auto;font:500 13px var(--font-ui)}
  .story .prose{max-width:78ch;font-size:15px;line-height:1.6}
  .cast h3{display:flex;align-items:center;justify-content:space-between;margin:12px 0 2px;font:600 16px/1.2 var(--font-display);color:var(--h1)}
  .cast h3:first-child{margin-top:0}
  .tool{display:flex;flex-direction:column}
  .tool .scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}
  .card{min-width:0;height:100%;overflow:auto;overscroll-behavior:contain;padding:15px 17px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  h2{display:flex;align-items:center;gap:9px;margin:0 0 9px;font:600 20px/1.2 var(--font-display);color:var(--h1)}
  h2 .link{margin-left:auto}
  .link{font:500 12.5px var(--font-ui);color:var(--link);text-align:left}
  .link:hover,.title:hover{text-decoration:underline;text-underline-offset:3px}
  .title{font:600 18px/1.2 var(--font-display);color:var(--ink);text-align:left;overflow-wrap:anywhere}
  p{margin:4px 0;font-size:13px;color:var(--ink-2)}
  small{font-size:12px;color:var(--ink-2)}
  ol{margin:8px 0 2px;padding-left:20px;font-size:13px}
  li{padding:2px 0;overflow-wrap:anywhere}
  li::marker{color:var(--accent)}
  .row{display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:12px}
  .last{display:grid;justify-items:start;gap:2px;margin-top:15px;padding-top:12px;border-top:1px solid var(--line)}
  .last .link{font-size:14px}
  .last p{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden}
  .today{display:flex;align-items:center;gap:4px;padding-bottom:8px;margin:0 -7px}
  .today div{flex:1;display:grid;text-align:center}
  .today b{font-weight:600}
  .day{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;text-align:center}
  .day .today{align-self:stretch;padding:0;margin:0}
  .day strong{font:600 44px/1 var(--font-display);color:var(--h1)}
  .day b{font-weight:600}
  .day .link{text-align:center}
  .roll{padding:14px}
  .roll :global(.roll){height:100%}
  .roll :global(.roll){gap:7px}
  .roll :global(.result){padding:7px 10px;font-size:14px;line-height:1.3}
  .roll :global(.top){display:contents}
  .roll :global(.top .hint){flex:none}
  .roll :global(.top .btn){order:1;align-self:flex-start;margin-top:auto}
  .glyph{display:grid;place-items:center;width:28px;height:28px;flex:none;color:var(--ink-2);border-radius:var(--radius-sm)}
  .glyph:hover{color:var(--accent);background:var(--accent-soft)}
  .entry{display:flex;align-items:center;gap:10px;width:100%;padding:8px 0;text-align:left;border-top:1px solid var(--line)}
  .entry :global(svg){flex:none;color:var(--accent)}
  .entry b{flex:1;min-width:0;font-weight:500;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .entry small{flex:none}
  .entry:hover b{color:var(--link)}
  /* The card already frames it. */
  .pad :global(h2){font-size:20px}
  .pad :global(h2::after){display:none!important}

  @container(max-width:820px){
    header :global(svg[viewBox="0 0 540 150"]),.photo{display:none}
  }
</style>
