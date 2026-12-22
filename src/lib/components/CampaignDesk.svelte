<script lang="ts">
  import { app } from '../store.svelte';
  import { cardTypeIds } from '../seed';
  import { isPartyMember } from '../noteFolders';
  import { fmtLong } from '../calendar';
  import { pageMenu, showMenu } from '../contextmenu.svelte';
  import Icon from './Icon.svelte';
  import Painting, { type PaintingKey } from './Painting.svelte';
  import Frontispiece from './Frontispiece.svelte';
  import Home from './Home.svelte';
  import OpenThreads from './OpenThreads.svelte';
  import {api} from '../api';
  import {collectThreads,type Source} from '../threads';
  import type {PartyDesk} from '../party';
  import SessionPlanning from './SessionPlanning.svelte';
  import type { Snippet } from 'svelte';
  import Scratchpad from './Scratchpad.svelte';

  const views = ['Session','Prep','Threads'] as const;
  type Desk = typeof views[number];
  const mode = $derived(views.find(v => v === app.settings.deskMode) ?? 'Session');
  const paintings:Record<Desk,PaintingKey> = {Session:'departure',Prep:'architects-dream',Threads:'return'};
  const today = $derived(fmtLong(app.calendar,app.today));
  const labels:Record<Desk,string> = {
    Session:'Overview', Prep:'Session Planning', Threads:'Open Threads'
  };
  const ids=$derived(cardTypeIds(app.types));
  const sessionId=$derived(ids.get('session')??'session');
  const sessions=$derived(app.pages.filter(p=>p.type_id===sessionId&&p.subtype!=='Scene').sort((a,b)=>b.updated-a.updated));
  const people=$derived(ids.get('character')??'character');
  const members=$derived(new Set(app.pages.filter(p=>p.type_id===people&&isPartyMember(p.subtype)).map(p=>p.id)));
  const party=$derived(app.settings.partyDeskV1 as PartyDesk|undefined);
  let sources=$state.raw<Source[]>([]);
  let failed=$state(false);
  let retry=$state(0);
  $effect(()=>{
    void retry;
    void app.pages;
    void app.worldPath;
    if(app.view.name!=='home'||app.view.board)return;
    let current=true;
    api.threadSources().then(data=>{
      if(current){sources=data;failed=false}
    }).catch(()=>{if(current)failed=true});
    return ()=>{current=false};
  });
  const threads=$derived(collectThreads(sources,app.pageById,ids,members,party,app.calendar,app.today));
  let pins = $state(false);
  const notes = $derived(pins ? app.pinned : app.recent);
  let scroller = $state<HTMLElement>();
  function display(view:Desk) {
    if (scroller) scroller.scrollTop = 0;
    if (view !== mode) void app.setSetting('deskMode',view);
  }
</script>

{#snippet section(title:string, icon:string, content:Snippet, action?:Snippet)}
  <section>
    <div class="heading"><Icon name={icon} size={17} /><h2>{title}</h2>
      {#if action}{@render action()}{/if}
    </div>
    {@render content()}
  </section>
{/snippet}

{#snippet recentActions()}
  <button class="light" onclick={() => pins=!pins}><Icon name={pins ? 'hourglass':'pin'} size={13} /> {pins ? 'Recent':'Pinned'}</button>
{/snippet}
{#snippet recent()}
  <div class="list">
    {#each notes.slice(0,6) as p (p.id)}
      {@const type = app.typeById.get(p.type_id)}
      <button class="entry" data-preview={p.id} onclick={(e) => app.openPage(p.id,e)} oncontextmenu={(e) => showMenu(e,pageMenu(p.id))}>
        <span style:color={type?.color}><Icon name={type?.icon ?? 'file-text'} size={16} /></span>
        <b>{p.title}</b><small>{p.type_id===sessionId?'Session':p.subtype || type?.name || 'Page'}</small><Icon name="chevron-right" size={14}/>
      </button>
    {:else}
      {#if pins}<p>Pin a page from its header to keep it here.</p>
      {:else}<button class="light" onclick={() => app.openGallery()}>Create your first page</button>{/if}
    {/each}
  </div>
{/snippet}
{#snippet campaignInfo()}
  <section class="campaign-info" aria-label="Campaign details">
    <h2>Campaign details</h2>
    <dl>
      {#if party?.location}
        {@const place=party.location.note&&app.pageById.get(party.location.note)}
        <dt>Whereabouts</dt><dd>{#if place}<button onclick={()=>app.openSplit(place.id)}>{place.title}</button>{:else}{party.location.name}{/if}</dd>
      {/if}
      <dt>Party</dt><dd><button onclick={() => app.go({name:"type",id:people,subtype:"Party member"})}>{members.size} {members.size === 1 ? "member" : "members"}</button></dd>
      <dt>Session log</dt><dd><button onclick={() => app.go({name:"type",id:sessionId})}>{sessions.length} {sessions.length === 1 ? "session" : "sessions"}</button></dd>
      {#if sessions[0]}
        <dt>Last edited</dt><dd><button data-preview={sessions[0].id} onclick={(e) => app.openPage(sessions[0].id,e)}>{sessions[0].title}</button></dd>
      {/if}
    </dl>
  </section>
{/snippet}
{#if app.view.name === 'home' && app.view.board}
  <Home />
  <button class="btn board-exit" onclick={() => app.go({name:'home'})}><Icon name="book-open" size={15}/> Dashboard</button>
{:else}
  <article class:parchment={app.paintings} bind:this={scroller}>
    <div class="cover">
      <div class="paper">
      <header>
        {#if app.paintings}<Painting painting={paintings[mode]} custom={app.settings.banner ? app.asset(String(app.settings.banner)) : ''}/>{/if}
        {#if !app.paintings && app.settings.banner}
          <div class="photo" style:background-image={'url("'+app.asset(String(app.settings.banner))+'")'}></div>
        {:else if !app.paintings}
          <Frontispiece />
        {/if}
        <div class="eyebrow"><span></span> {app.settings.genre || "Campaign"}</div>
        <h1 class:painted-title={app.paintings}>{app.settings.name || 'Gamemaster'}</h1>
        <button class="date" onclick={() => app.go({name:'timeline'})}><Icon name="calendar-days" size={14}/>{today}<i></i>{app.pages.length} {app.pages.length === 1 ? 'page' : 'pages'}</button>
      </header>
      <nav aria-label="Dashboard">
        {#each views as v}
          <button aria-pressed={mode===v} onclick={() => display(v)}>
            {labels[v]}
          </button>
        {/each}
      </nav>
      </div>
    </div>
    <div class="paper">
      {#if mode==='Prep'}
        <SessionPlanning/>
      {:else if mode==='Threads'}
        <OpenThreads items={threads} {failed} retry={()=>retry++}/>
      {:else}
        <div class="spread">
          <div class="stack">
            <section><Scratchpad/></section>
            {@render section(pins?'Pinned pages':'Recent pages',pins?'pin':'hourglass',recent,recentActions)}
          </div>
          <div class="stack">
            <section><OpenThreads compact items={threads} {failed} retry={()=>retry++} showAll={()=>display('Threads')}/></section>
            {@render campaignInfo()}
          </div>
        </div>
      {/if}
    </div>
  </article>
{/if}

<style>
  article { height:100%; background:var(--bg-note); overflow-y:auto; container-type:inline-size; }
  .paper { max-width:1430px; margin:auto; padding:0 clamp(20px,4cqw,64px) var(--pet-clearance,50px); }
  header { position:relative; padding:36px 0 24px; border-bottom:1px solid var(--line-strong); }
  .photo { position:absolute; inset:12px 0 0 58%; background:center/cover; border-radius:var(--radius); }
  .eyebrow, h1, .date { position:relative; }
  .eyebrow { display:flex; gap:10px; align-items:center; text-transform:uppercase; font:600 10px/1.4 var(--font-ui); color:var(--accent); letter-spacing:.2em; }
  .eyebrow span { width:24px; height:1px; background:currentColor; }
  .eyebrow span::after { content:''; display:block; width:5px; height:5px; background:currentColor; transform:translateY(-2px) rotate(45deg); }
  h1 { font: 550 clamp(32px,4cqw,50px)/1.06 var(--font-display); letter-spacing:-.03em; margin:13px 0 10px; max-width:56%; overflow-wrap:anywhere; text-wrap:balance; }
  .date, .light, nav button { display:flex; align-items:center; color:var(--ink-2); font-size:13px; gap:8px; }
  i { width:3px; height:3px; background:var(--accent); border-radius:50%; margin:0 3px; }
  nav { display:flex; gap:clamp(12px,2.5cqw,38px); border-bottom:1px solid var(--line); margin-bottom:24px; overflow:auto; }
  nav button { padding:16px 1px 13px; border-bottom:2px solid transparent; font-weight:500; font-size:14px; white-space:nowrap; }
  nav button[aria-pressed=true] { color:var(--accent-lite); border-color:var(--accent); }

  .board-exit { position:absolute; top:12px; right:18px; background:var(--bg-raised); z-index:6; }
  nav button:hover, .light:hover, .date:hover { color:var(--accent); }
  .spread { display:grid; grid-template-columns:minmax(0,1.24fr) minmax(345px,1fr); gap:22px; }
  .stack { min-width:0; display:flex; flex-direction:column; gap:20px; }
  section { padding:18px 20px; background:color-mix(in srgb,var(--bg-raised) 85%,var(--bg-note)); border-radius:var(--radius); border:1px solid var(--line); min-width:0; }
  .heading { display:flex; align-items:center; gap:10px; color:var(--accent); margin-bottom:16px; }
  h2 { flex:1; font:550 23px/1.15 var(--font-display); color:var(--h1); margin:3px 0 0; }
  .light { font-size:12px; }
  .list { max-height:270px; overflow-y:auto; }
  .entry { width:100%; display:flex; align-items:center; gap:12px; border-top:1px solid var(--line); padding:12px 0; text-align:left; color:var(--ink-2); }
  .entry b { flex:1; font-size:14px; color:var(--ink); white-space:nowrap; text-overflow:ellipsis; overflow:hidden; font-weight:500; }
  .entry span { display:flex; }
  .entry:hover b { color:var(--accent-lite); }
  small, p { font-size:12px; color:var(--ink-2); }
  .cover { position:relative; isolation:isolate; }
  .cover .paper { padding-bottom:0; }
  .parchment .paper { max-width:1360px; }
  .parchment header { isolation:isolate; margin:24px 0 5px; padding:20px clamp(24px,3cqw,44px); min-height:clamp(136px,13cqw,180px); border:0; display:flex; flex-direction:column; justify-content:center; }
  .parchment h1 { max-width:100%; margin:12px 0 8px; text-wrap:pretty; }
  .parchment .eyebrow { color:var(--art-accent); }
  .parchment .date { align-self:start; color:var(--on-art); text-shadow:0 1px 4px #201107; }
  .parchment .date:hover { color:var(--art-accent); }
  .parchment nav { gap:30px; margin-bottom:20px; border-bottom:1px solid var(--line-strong); }
  .parchment nav button { padding:12px 1px; }
  .parchment nav button[aria-pressed=true] { color:var(--accent); font-weight:650; border-color:var(--accent); }
  .parchment .spread { column-gap:clamp(24px,4cqw,64px); }
  .parchment section { padding:0; background:none; border:none; border-radius:0 }
  .parchment .stack { gap:26px }
  .parchment .heading { margin-bottom:13px }
  .parchment .heading h2 { display:flex; align-items:center; gap:14px }
  .parchment .heading h2::after { content:''; flex:1; border-top:1px solid var(--line-strong); margin-bottom:3px }
  .parchment .entry { padding:10px 2px }
  .parchment .entry:first-child { border-top:none }
  .parchment h2 { font-size:22px; font-weight:600; }
  .parchment .entry span { color:var(--accent)!important; }
  .parchment .entry small { color:var(--accent); }
  section.campaign-info { padding:0; overflow:hidden; }
  .campaign-info h2 { font:650 11px/1.4 var(--font-ui); letter-spacing:.12em; text-transform:uppercase; color:var(--accent); margin:0 0 8px }
  .parchment .campaign-info h2{font-size:11px}
  .parchment section.campaign-info { padding:14px 18px; background:color-mix(in srgb,var(--bg-raised) 62%,transparent); border-block:1px solid var(--line-strong) }
  .campaign-info dl { display:grid; grid-template-columns:auto minmax(0,1fr); margin:0; font-size:13px; }
  .campaign-info dt, .campaign-info dd { margin:0; padding:5px 0; }

  .campaign-info dt { font-weight:600; color:var(--ink-2); padding-right:28px; }
  .campaign-info button { text-align:left; color:var(--link); overflow-wrap:anywhere; }
  .campaign-info button:hover { text-decoration:underline; }
  @container (max-width:830px) {
    .parchment nav { gap:14px; }
    .spread { grid-template-columns:100%; }
    .stack { display:contents; }
    .stack:first-child section:nth-child(n+2) { order:2; }
  }
  @container (max-width:580px) {
    nav,.parchment nav{display:grid;grid-template-columns:auto auto auto;gap:0 8px}
    nav button,.parchment nav button{font-size:12px;white-space:normal;padding:9px 0;justify-content:center}
    header :global(svg[viewBox="0 0 540 150"]), .photo { display:none; }
    h1, .parchment h1 { max-width:100%; }
    .paper { padding-inline:12px; }
    section { padding:13px; }
  }
  @container(max-width:380px){
    nav button,.parchment nav button{font-size:11px}
    .parchment nav{gap:4px}
  }
</style>
