<script lang="ts">
  // The Dashboard: one page with the party, the next session, threads, dates and recent notes.
  // Planning a session and reading threads at full width open over it (`desk` in the view).
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {cardTypeIds} from '../seed';
  import {isPartyMember} from '../noteFolders';
  import {addDays,fmtDay,fmtIso,fmtLong,moonPhase,parseDate} from '../calendar';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import {isOpen,showTool,toggleTool,tools,type Tool} from '../toolkit.svelte';
  import {collectThreads,type Source} from '../threads';
  import {glance,readDraft,sessionDesk,sessionTitle,type Draft,type SessionPlan} from '../sessionPlan';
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
  const members=$derived(new Set(party.map(p=>p.id)));
  const partyDesk=$derived(app.settings.partyDeskV1 as PartyDesk|undefined);
  const place=$derived(partyDesk?.location?.note?app.pageById.get(partyDesk.location.note):undefined);

  let sources=$state.raw<Source[]>([]);
  let loaded=$state(false);
  let failed=$state(false);
  let retry=$state(0);
  $effect(()=>{
    void retry;
    void app.pages;
    void app.worldPath;
    if(app.view.name!=='home'||app.view.board)return;
    let current=true;
    api.threadSources().then(data=>{
      if(current){sources=data;failed=false;loaded=true}
    }).catch(()=>{if(current)failed=true});
    return ()=>{current=false};
  });
  const threads=$derived(collectThreads(sources,app.pageById,ids,members,partyDesk,app.calendar,app.today));
  const coming=$derived(threads.filter(t=>t.kind==='Event').slice(0,4));

  const draft=$derived(readDraft(app.settings.sessionPlanV1 as Draft|SessionPlan|null,app.pageById,fmtIso(app.today)));
  const drafting=$derived(!!draft.body.trim());
  const played=$derived(sessionDesk(sessions,sources));
  const scenes=$derived(glance(drafting?draft.body:played.next?.body??''));
  const moon=$derived(moonPhase(app.calendar,app.today));

  let pins=$state(false);
  const notes=$derived(pins?app.pinned:app.recent);
  let scroller=$state<HTMLElement>();
  $effect(()=>{void desk;if(scroller)scroller.scrollTop=0});

  const launch=(['Initiative','Encounter Builder','Soundbar','Dice','Travel','Shops','Rules','Compendium'] as const)
    .map(name=>tools.find(t=>t.name===name)!);
  const names:Partial<Record<Tool['name'],string>>={'Encounter Builder':'Encounters'};
  const step=(n:number)=>app.setToday(addDays(app.calendar,app.today,n));
</script>

{#if app.view.name==='home'&&app.view.board}
  <Home/>
  <button class="btn board-exit" onclick={()=>app.go({name:'home'})}><Icon name="book-open" size={15}/> Dashboard</button>
{:else}
  <article class:parchment={app.paintings} bind:this={scroller}>
    <div class="paper">
      <header>
        {#if app.paintings}<Painting painting="departure" custom={app.settings.banner?app.asset(String(app.settings.banner)):''}/>
        {:else if app.settings.banner}<div class="photo" style:background-image={'url("'+app.asset(String(app.settings.banner))+'")'}></div>
        {:else}<Frontispiece/>{/if}
        <h1 class:painted-title={app.paintings}>{app.settings.name||'Gamemaster'}</h1>
        <div class="facts">
          <button onclick={()=>app.go({name:'timeline'})}><Icon name="calendar-days" size={14}/>{fmtLong(app.calendar,app.today)}</button>
          {#if place}<button data-preview={place.id} onclick={e=>app.openPage(place.id,e)}><Icon name="map-pin" size={14}/>{place.title}</button>
          {:else if partyDesk?.location}<span><Icon name="map-pin" size={14}/>{partyDesk.location.name}</span>{/if}
        </div>
      </header>

      <nav aria-label="Quick tools">
        <button class="make" onclick={()=>app.quickCreate()}><Icon name="plus" size={16}/>Create</button>
        {#each launch as tool (tool.name)}
          <button aria-pressed={isOpen(tool.name)} title={tool.name+' (Alt + '+tool.key+')'} onclick={()=>toggleTool(tool)}><Icon name={tool.icon} size={16}/>{names[tool.name]??tool.name}</button>
        {/each}
        <button title="Battle maps (Alt + 7)" onclick={()=>app.go({name:'table'})}><Icon name="map" size={16}/>VTT</button>
      </nav>

      {#if desk}
        <button class="back" onclick={()=>app.go({name:'home'})}><Icon name="arrow-left" size={15}/>Dashboard</button>
      {/if}
      {#if desk==='plan'}
        <SessionPlanning/>
      {:else if desk==='threads'}
        <ThreadsPanel full items={threads} {loaded} {failed} retry={()=>retry++}/>
      {:else}
        <PartyStrip members={party} typeId={people}/>
        <div class="desk">
          <div class="col lead">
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
          </div>

          <div class="middle"><ThreadsPanel items={threads} {loaded} {failed} retry={()=>retry++}/></div>

          <div class="col tail">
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
            <section class="card pad"><Scratchpad/></section>
          </div>
        </div>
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
  .parchment .facts{color:var(--on-art);text-shadow:0 1px 4px #201107}

  nav{display:flex;flex-wrap:wrap;gap:4px;padding:10px 0 14px}
  nav button{display:flex;align-items:center;gap:7px;height:34px;padding:0 12px;font-size:13px;font-weight:500;color:var(--ink-2);border-radius:var(--radius-sm)}
  nav button :global(svg){color:var(--accent)}
  nav button:hover,nav button[aria-pressed=true]{color:var(--ink);background:var(--accent-soft)}
  nav .make{background:var(--accent);color:var(--accent-ink);margin-right:6px}
  nav .make :global(svg){color:inherit}
  nav .make:hover{background:var(--accent-lite);color:var(--accent-ink)}

  .back{display:flex;align-items:center;gap:7px;margin:0 0 14px;font-size:13px;color:var(--accent)}
  .back:hover{text-decoration:underline}

  .desk{display:grid;gap:18px;margin-top:18px;align-items:start;grid-template-columns:minmax(260px,300px) minmax(0,1fr) minmax(270px,320px)}
  .col{display:grid;gap:18px;min-width:0}
  .middle{min-width:0}
  .card{min-width:0;padding:15px 17px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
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

  @container(max-width:1280px){
    .desk{grid-template-columns:minmax(0,1fr) minmax(250px,300px);grid-template-rows:auto 1fr}
    .middle{grid-area:1/1/3/2}
    .lead,.tail{grid-column:2}
  }
  @container(max-width:820px){
    .desk{grid-template-columns:minmax(0,1fr);grid-template-rows:none}
    .middle,.lead,.tail{grid-area:auto}
    header :global(svg[viewBox="0 0 540 150"]),.photo{display:none}
  }
</style>
