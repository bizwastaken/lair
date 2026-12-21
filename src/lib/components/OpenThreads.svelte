<script lang="ts">
  import {app} from '../store.svelte';
  import {fmtIso} from '../calendar';
  import {WIKILINK,extractLinks} from '../links';
  import {readDraft,type Draft,type SessionPlan} from '../sessionPlan';
  import {groups,highlights,planLine,type Thread,type Kind} from '../threads';
  import Icon from './Icon.svelte';

  let {items,compact=false,showAll,failed,retry}:{
    items:Thread[];compact?:boolean;showAll?:()=>void;failed:boolean;retry:()=>void
  }=$props();
  const kinds=Object.keys(groups) as Kind[];
  let kind=$state<Kind|''>('');
  let search=$state('');
  let aside=$state(false);
  let limit=$state(20);
  let saving=$state(false);
  const tucked=$derived(new Set((app.settings.setAsideV1 as string[]|undefined)??[]));
  const open=$derived(items.filter(t=>!tucked.has(t.key)));
  const hidden=$derived(items.filter(t=>tucked.has(t.key)));
  const query=$derived(search.trim().toLowerCase());
  const matches=$derived((aside?hidden:open).filter(t=>!query||
    [t.text,t.note.title,t.detail,t.note.summary].some(s=>s?.toLowerCase().includes(query))));
  const filtered=$derived(matches.filter(t=>!kind||kind===t.kind));
  const shown=$derived(compact?highlights(open):filtered.slice(0,limit));
  const plan=$derived(readDraft(app.settings.sessionPlanV1 as Draft|SessionPlan|null,app.pageById,fmtIso(app.today)));
  const lines=$derived(new Set(plan.body.split(/\r?\n/).map(l=>l.trim().replace(/^- \[[xX ]\] /,'- '))));
  const refs=$derived(new Set(extractLinks(plan.body,{})));
  const planned=(t:Thread)=>lines.has(planLine(t))||lines.has('- '+t.text)||
    ((t.kind==='Quest'||t.kind==='Event')&&refs.has(t.note.title.toLowerCase()));
  function clear(){
    kind='';search='';limit=20;
  }
  async function change(key:string,next:unknown){
    if(saving)return;
    const previous=app.settings[key],world=app.worldPath;
    saving=true;
    const write=app.setSetting(key,next);
    const pending=app.settings[key];
    try{
      await write;
    }catch{
      if(app.worldPath===world&&app.settings[key]===pending)app.settings[key]=previous;
      app.notify('Could not save this change. Check the campaign folder.','error');
    }finally{saving=false}
  }
  function setAside(t:Thread){
    const next=new Set(tucked);
    if(next.has(t.key))next.delete(t.key);else next.add(t.key);
    void change('setAsideV1',[...next]);
  }
  function add(t:Thread){
    if(planned(t))return;
    const gap=!plan.body||plan.body.endsWith('\n')?'':plan.body.split('\n').at(-1)?.startsWith('- ')?'\n':'\n\n';
    void change('sessionPlanV1',{...plan,body:plan.body+gap+planLine(t)});
  }
</script>

<div class="threads" class:compact>
  {#if compact}
    <div class="heading">
      <Icon name="git-fork" size={17}/><h2>Open Threads</h2>
      <button class="more" onclick={showAll}>View all{open.length?' · '+open.length:''}<Icon name="chevron-right" size={14}/></button>
    </div>
  {:else}
    <div class="tools">
      <label><Icon name="search" size={16}/><input type="search" placeholder="Find a thread or source note" aria-label="Search threads" bind:value={search} oninput={()=>limit=20}/></label>
      <button class="more" aria-pressed={aside} onclick={()=>{aside=!aside;clear()}}>
        <Icon name={aside?'arrow-left':'eye-off'} size={15}/>{aside?'Back to open':'Set aside · '+hidden.length}
      </button>
    </div>
    <nav aria-label="Filter threads">
      <button aria-pressed={!kind} onclick={()=>{kind='';limit=20}}>All <small>{matches.length}</small></button>
      {#each kinds as k}
        {@const count=matches.filter(t=>t.kind===k).length}
        {#if count||kind===k}
          <button aria-pressed={kind===k} onclick={()=>{kind=k;limit=20}}>{groups[k][0]} <small>{count}</small></button>
        {/if}
      {/each}
    </nav>
  {/if}
  {#if failed}
    <p>Couldn’t read all your notes. <button class="more" onclick={retry}>Try again</button></p>
  {:else}
    {#each shown as thread (thread.key)}
      <div class="row">
        <button class="source" title={'Open '+thread.note.title+' beside Dashboard'} data-preview={thread.note.id} onclick={()=>app.openSplit(thread.note.id)}>
          <span class="kind"><Icon name={groups[thread.kind][1]} size={15}/>{thread.kind}</span>
          <span class="copy">
            <b>{thread.text.replace(WIKILINK,(_,name,alias)=>alias||name)}</b>
            <span>{thread.detail}</span>
          </span>
        </button>
        {#if compact}
          <Icon name="chevron-right" size={14}/>
        {:else}
          {#if !aside}
            {@const added=planned(thread)}
            <button class="add" class:added disabled={saving||added} onclick={()=>add(thread)}
              aria-label={(added?'In plan · ':'Add to plan · ')+thread.text} title={added?'In session plan':'Add to session plan'}>
              <Icon name={added?'check':'plus'} size={15}/><span>{added?'In plan':'Add to plan'}</span>
            </button>
          {/if}
          <button class="hide" disabled={saving} title={aside?'Restore thread':'Set aside without changing the source'} onclick={()=>setAside(thread)}>
            <Icon name={aside?'rotate-ccw':'eye-off'} size={15}/>{#if aside}Restore{/if}
          </button>
        {/if}
      </div>
    {:else}
      {#if search||kind}
        <p>No matches. <button class="more" onclick={clear}>Clear filters</button></p>
      {:else if aside}
        <p>No threads set aside.</p>
      {:else}
        <p>No open threads. Add a task to a note or mark a line with <strong>#thread</strong> or <strong>#promise</strong>.</p>
      {/if}
    {/each}
    {#if !compact&&filtered.length>limit}
      <button class="more next" onclick={()=>limit+=20}>Show more · {filtered.length-limit} remaining</button>
    {/if}
  {/if}
  {#if !compact}
    <details>
      <summary>How are threads collected?</summary>
      <p>Open quests, unfinished party objectives, unchecked tasks and current or upcoming events appear here. Add a bullet under <b>Promises</b> or <b>Loose ends</b>, or tag a line <b>#promise</b> or <b>#thread</b>.</p>
      <p>Open a source beside the Dashboard to edit it. Adding a thread to your plan inserts a reference. Set aside hides it here until you restore it.</p>
    </details>
  {/if}
</div>

<style>
  .threads{container-type:inline-size;min-width:0}
  .heading,.tools,.more,.row,.kind,.source,.add,.hide,label,nav,nav button,h2{display:flex;align-items:center;gap:8px}
  .heading{color:var(--accent);gap:10px;margin-bottom:8px}
  h2{margin:3px 0 0;flex:1;font:600 22px/1.15 var(--font-display);color:var(--h1);gap:14px}
  h2::after{content:'';flex:1;border-top:1px solid var(--line-strong);margin-bottom:3px}
  .more,.add,.hide,summary{font:500 12px var(--font-ui);color:var(--accent);padding:6px 0}
  .more:hover,.add:not(:disabled):hover,.hide:hover,summary:hover{ text-decoration:underline }
  .tools{justify-content:space-between;flex-wrap:wrap;gap:12px}
  label{background:var(--bg-input);border:1px solid var(--line-strong);color:var(--ink-2);padding:8px 12px;border-radius:var(--radius-sm);flex:1;max-width:430px}
  label:focus-within{outline:1px solid var(--accent)}
  input{background:none;border:none;outline:none;color:var(--ink);min-width:0;width:100%;font:14px var(--font-ui)}
  nav{gap:6px 20px;flex-wrap:wrap;margin:14px 0 4px;border-bottom:1px solid var(--line-strong)}
  nav button{color:var(--ink-2);font:500 13px var(--font-ui);padding:8px 0;border-bottom:2px solid transparent}
  nav button:hover,nav button[aria-pressed=true]{color:var(--accent);border-bottom-color:currentColor}
  small{font-size:11px;font-variant-numeric:tabular-nums}
  .row{gap:18px;color:var(--ink-2);border-bottom:1px solid var(--line)}
  .source{flex:1;min-width:0;text-align:left;padding:14px 0;gap:16px}
  .source:hover b{color:var(--link);text-decoration:underline;text-underline-offset:3px}
  .kind{width:104px;flex:none;font:550 12px var(--font-ui);color:var(--accent)}
  .copy{display:grid;gap:4px;min-width:0}
  .copy b{font:550 19px/1.2 var(--font-display);color:var(--ink);overflow-wrap:anywhere}
  .copy span{font:12px/1.35 var(--font-ui);color:var(--ink-3);overflow-wrap:anywhere}
  .add{min-width:96px;justify-content:center;padding:7px;gap:5px}
  .add.added{color:var(--ink-2);opacity:1}
  .hide{padding:8px;color:var(--ink-2)}
  .compact .row{gap:6px}
  .compact .source{padding:10px 0;gap:10px}
  .compact .kind{width:92px}
  .compact b,.compact .copy span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .compact b{font-size:17px}
  .next{margin:12px auto}
  p,details{font:13px/1.55 var(--font-ui);color:var(--ink-2);max-width:74ch}
  details{margin-top:16px}
  summary{cursor:pointer}
  @container(max-width:600px){
    nav{gap:4px 12px}
    nav button{font-size:12px;gap:4px}
    .row{gap:6px}
    .source,.compact .source{align-items:flex-start;flex-direction:column;gap:5px}
    .copy{width:100%}
    .add{min-width:30px}
    .add span{display:none}
    .compact .source{display:grid;grid-template-columns:85px minmax(0,1fr);align-items:center}
  }
</style>
