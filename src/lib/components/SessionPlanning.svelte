<script lang="ts">
  import {onDestroy} from 'svelte';
  import {app} from '../store.svelte';
  import {fmtIso,fmtLong,parseDate,validDate} from '../calendar';
  import {calloutBlocks} from '../callouts';
  import type {Page} from '../types';
  import {openTasks,readDraft,planNote,sessionTitle,type SessionPlan,type Draft} from '../sessionPlan';
  import {sessionLayouts,sessionDefaults,templateProps} from '../templates';
  import {cardTypeIds} from '../seed';
  import {extractLinks,WIKILINK} from '../links';
  import {render} from '../markdown';
  import LiveEditor from '../editor/LiveEditor.svelte';
  import Icon from './Icon.svelte';

  const world=app.worldPath;
  const types=$derived(cardTypeIds(app.types));
  const sessionId=$derived(types.get('session')??'session');
  const sessions=$derived(app.pages.filter(p=>p.type_id===sessionId&&p.subtype!=='Scene').sort((a,b)=>b.updated-a.updated));
  const fallback=$derived(sessionTitle(sessions.length,app.pageByTitle));
  const previous=app.settings.sessionPlanV1 as Draft|SessionPlan|null;
  let draft=$state(readDraft(previous,app.pageById,fmtIso(app.today)));
  let editor:LiveEditor;
  let status=$state('');
  let busy=$state(false);
  let timer:ReturnType<typeof setTimeout>|undefined;
  let revision=0;
  const taken=$derived(!!draft.title.trim()&&app.pageByTitle.has(draft.title.trim().toLowerCase()));

  const tools=[
    {icon:'heading-2',label:'Scene',text:'## '},
    ...calloutBlocks.filter(b=>b.label==='Clue'||b.label==='Secret')
      .map(b=>({icon:b.label==='Clue'?'search':'eye-off',label:b.label,text:b.text})),
    {icon:'check',label:'Task',text:'- [ ] '},
  ];
  let width=$state(0);
  let expanded=$state<boolean>();
  const compact=$derived(width<760);
  const showHistory=$derived(!!sessions.length&&(expanded??!compact));
  let selected=$state('');
  const source=$derived(sessions.find(p=>p.id===selected)??sessions[0]);
  const date=$derived(parseDate(source?.date));
  let prior=$state<Page|null>(null);
  let failed=$state(false);

  $effect(()=>{
    if(!showHistory||!source)return;
    const id=source.id;
    let current=true;
    failed=false;
    prior=null;
    app.readNote(id).then(p=>{
      if(current){prior=p;failed=!p}
    }).catch(()=>{if(current)failed=true});
    return ()=>{current=false};
  });

  const remaining=$derived(openTasks(prior?.body??'',draft.body));
  const mentions=$derived(extractLinks(prior?.body??'',prior?.props??{}).flatMap(title=>{
    const page=app.pageByTitle.get(title);
    return page&&page.id!==source?.id?[page]:[];
  }));
  let more=$state(false);

  function startLayout(id:string){
    const layout=sessionLayouts.find(t=>t.id===id);
    if(!layout||busy||draft.body.trim())return;
    draft.layout=id;
    draft.body=layout.body;
    changed();
  }
  function changed(){
    if(!draft.body.trim())delete draft.layout;
    clearTimeout(timer);
    revision++;
    timer=setTimeout(save,300);
  }
  async function save(){
    clearTimeout(timer);
    timer=undefined;
    if(world!==app.worldPath)return;
    const version=revision;
    try{
      await app.setSetting('sessionPlanV1',$state.snapshot(draft));
      if(version===revision)status='';
    }catch{
      if(version===revision)status='Save failed';
      app.notify('Could not save the session plan. Check the campaign folder.','error');
    }
  }
  onDestroy(()=>{if(timer)void save()});

  const renderBlock=(md:string)=>render(md,{
    resolve:title=>app.pageByTitle.get(title.toLowerCase()),
    showSecrets:true,asset:src=>app.asset(src)
  });
  function open(title:string){
    const note=app.pageByTitle.get(title.toLowerCase());
    if(note)app.openSplit(note.id);
    else app.notify('No note named “'+title+'” yet.');
  }
  function drop(e:DragEvent){
    const title=e.dataTransfer?.getData('text/lair-page');
    if(!title||busy)return;
    e.preventDefault();
    e.stopPropagation();
    editor.insertLink(title,e.clientX,e.clientY);
  }
  async function create(){
    if(busy||taken||!draft.body.trim()||world!==app.worldPath)return;
    busy=true;
    try{
      await save();
      if(world!==app.worldPath)return;
      const quests=extractLinks(draft.body,{}).flatMap(title=>app.pageByTitle.get(title)??[])
        .filter(p=>p.type_id===(types.get('quest')??'quest'));
      const note=planNote(draft,fallback,quests);
      const layout=draft.layout&&app.templatesFor(sessionId).find(t=>!t.custom&&t.id===draft.layout);
      if(layout){
        note.subtype=layout.subtype??'';
        Object.assign(note.props,sessionDefaults(layout,draft.day),templateProps(layout));
      }
      const page=await app.savePage({...note,type_id:sessionId});
      if(world!==app.worldPath)return;
      await app.setSetting('sessionPlanV1',null);
      if(world===app.worldPath)app.go({name:'page',id:page.id});
    }catch{app.notify('Check Session Notes before retrying. Your plan is still here.','error')}
    finally{busy=false}
  }
</script>

<section aria-label="Session draft" bind:clientWidth={width} class:withHistory={showHistory&&!compact}>
  <div class="sheet">
    <header>
      <Icon name="feather" size={19}/>
      <input aria-label="Session title" placeholder={fallback} bind:value={draft.title} oninput={changed} disabled={busy}/>
      {#if sessions.length}
        <button class="history" aria-expanded={showHistory} onclick={()=>expanded=!showHistory}>
          <Icon name="history" size={15}/>Look back<Icon name={showHistory?'chevron-down':'chevron-right'} size={13}/>
        </button>
      {/if}
    </header>
    {#if compact}{@render history()}{/if}
    <div class="actions" role="group" aria-label="Insert into plan">
      {#if !draft.body.trim()}
        <select class="input" aria-label="Session template" disabled={busy} onchange={e=>startLayout(e.currentTarget.value)}>
          <option value="">Use a template…</option>
          {#each sessionLayouts as t}<option value={t.id}>{t.name}</option>{/each}
        </select>
      {/if}
      {#each tools as tool}
        <button disabled={busy} onclick={()=>editor.insertBlock(tool.text)}>
          <Icon name={tool.icon} size={14}/>{tool.label}
        </button>
      {/each}
    </div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="writing" inert={busy} ondropcapture={drop}
      ondragover={e=>{if(e.dataTransfer?.types.includes('text/lair-page'))e.preventDefault()}}>
      <LiveEditor bind:this={editor} bind:value={draft.body} oninput={changed} {renderBlock} onopen={open}
        placeholder="What’s next for the party?"/>
    </div>
    <footer>
      {#if taken||status}<small role="alert">{taken?'That title is already in use.':status}</small>{/if}
      <button class="btn primary" disabled={busy||taken||!draft.body.trim()} onclick={create}>Create session note</button>
    </footer>
  </div>

  {#if !compact}{@render history()}{/if}
</section>

{#snippet history()}
  {#if showHistory && source}
    <aside aria-label="Previous session">
      <div class="label">Previous session</div>
      <div class="source">
        <button class="title-link" title="Open beside plan" data-preview={source.id} onclick={()=>app.openSplit(source.id)}>
          <span>{source.title}</span><Icon name="columns-2" size={14}/>
        </button>
        {#if sessions.length>1}
          <label class="choose" title="Choose a session">
            <Icon name="chevron-down" size={16}/>
            <select aria-label="Choose a session" value={source.id} onchange={e=>{selected=e.currentTarget.value;more=false}}>
              {#each sessions as option (option.id)}<option value={option.id}>{option.title}</option>{/each}
            </select>
          </label>
        {/if}
      </div>
      {#if validDate(app.calendar,date)}<small>{fmtLong(app.calendar,date)}</small>{/if}
      {#if source.summary}<p>{source.summary}</p>{/if}
      {#if failed}<small>Couldn’t load this session.</small>{/if}
      {#if remaining.length}
        <h3>Unfinished tasks</h3>
        {#each remaining as task (task)}
          <button class="entry" title="Copy task to this plan" disabled={busy} onclick={()=>editor.insertBlock('- [ ] '+task,true)}>
            <Icon name="plus" size={14}/><span>{task.replace(WIKILINK,(_,title,alias)=>alias||title)}</span>
          </button>
        {/each}
      {/if}
      {#if mentions.length}
        <h3>Linked notes</h3>
        {#each mentions.slice(0,more?undefined:5) as note (note.id)}
          <button class="entry" title="Open beside plan" data-preview={note.id} onclick={()=>app.openSplit(note.id)}>
            <Icon name={app.typeById.get(note.type_id)?.icon??'file-text'} size={14}/><span>{note.title}</span>
          </button>
        {/each}
        {#if mentions.length>5}
          <button class="more" onclick={()=>more=!more}>{more?'Show fewer':'Show all '+mentions.length}</button>
        {/if}
      {/if}
    </aside>
  {/if}
{/snippet}


<style>
  section{display:grid;max-width:960px;margin:auto;gap:clamp(18px,2.6cqw,38px);align-items:start;grid-template-columns:minmax(0,1fr)}
  section.withHistory{max-width:1200px;grid-template-columns:minmax(0,1fr) minmax(238px,27%)}
  .sheet{background:var(--bg-raised);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--paper-shadow);padding:0 clamp(16px,2.3cqw,30px)}
  header,footer,button,.actions,.source,.choose{display:flex;align-items:center;gap:8px;color:var(--accent)}
  header{padding:19px 0 12px;border-bottom:1px solid var(--line)}
  input{font:600 26px var(--font-display);flex:1;min-width:0;background:transparent;border:0;color:var(--ink)}
  input::placeholder{color:var(--ink-2);opacity:1}
  small{font:12px var(--font-ui);color:var(--ink-3)}
  .actions{gap:clamp(8px,1.6cqw,22px);flex-wrap:wrap;margin:6px 0 14px}
  .actions select{width:auto;font-size:13px}
  .actions button,.history,.more{font:500 13px var(--font-ui);padding:6px 0}
  .actions button{color:var(--ink-2)}
  .actions button :global(svg){color:var(--accent)}
  .history{gap:5px}
  button:not(.primary):hover{color:var(--accent);text-decoration:underline}
  .writing{padding:0 0 18px}
  .writing :global(.live){padding:0;min-height:0}
  .writing :global(.live .cm-content){min-height:clamp(165px,28vh,330px);max-width:none}
  footer{border-top:1px solid var(--line);padding:14px 0;flex-wrap:wrap}
  .primary{margin-left:auto}
  aside{min-width:0;padding:12px 0;max-height:clamp(330px,54vh,680px);overflow:auto}
  .label{font:650 11px var(--font-ui);text-transform:uppercase;letter-spacing:.1em;color:var(--ink-2)}
  .source{margin:8px 0 3px;justify-content:space-between}
  .title-link{font:600 22px/1.15 var(--font-display);min-width:0;text-align:left}
  button span{overflow-wrap:anywhere}
  button :global(svg){flex:none}
  .choose{position:relative;width:24px;height:24px;flex:none;justify-content:center}
  .choose:focus-within,.choose:hover{background:var(--bg-raised);outline:1px solid var(--line-strong)}
  select{position:absolute;inset:0;width:100%;opacity:0;cursor:pointer}
  p{font:italic 16px/1.45 var(--font-display);margin:9px 0 0;color:var(--ink-2);overflow-wrap:anywhere}
  h3{margin:16px 0 4px;border-top:1px solid var(--line-strong);padding-top:14px;font:600 18px var(--font-display);color:var(--ink)}
  .entry{width:100%;text-align:left;font:13px/1.4 var(--font-ui);padding:6px 0}
  .entry span{color:var(--ink)}
  .sheet aside{max-height:clamp(185px,29vh,300px);border-bottom:1px solid var(--line);padding-right:6px}
  @container(max-width:480px){
    .actions{justify-content:space-between;gap:6px}
    .actions button{font-size:12px;gap:4px}
    input{font-size:22px}
  }
</style>
