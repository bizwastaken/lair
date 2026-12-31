<script lang="ts" module>
  // Unsent replies, kept while the DM looks something up elsewhere in the app.
  const drafts:Record<string,string>={};
</script>
<script lang="ts">
  import {tick} from 'svelte';
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {fmtIso,fmtLong,parseDate} from '../calendar';
  import {cardTypeIds} from '../seed';
  import {WIKILINK} from '../links';
  import {render} from '../markdown';
  import {finishLine,noteKey,type Kind,type Thread} from '../threads';
  import type {PartyDesk} from '../party';
  import {addSteps,playerPage,readReward,readSteps,setReward,setSteps,tick as tickStep} from '../steps';
  import {tv} from '../../modules/vtt/tv.svelte';
  import ThreadDetails,{type Draft} from './ThreadDetails.svelte';
  import {LOG_KEY,about,addPost,buildTopics,continues,editPost,moveToNote,removePost,removeThread,setDetails,startThread,topicGroups,
    type Details,type Logs,type Post,type Topic,type TopicKind} from '../threadLog';
  import {linkMenu,pageMenu,showMenu,type MenuItem} from '../contextmenu.svelte';
  import type {PageSummary} from '../types';
  import Icon from './Icon.svelte';

  let {items,loaded,failed,retry,full=false,docked=false,dashboard=false}:{
    items:Thread[];loaded:boolean;failed:boolean;retry:()=>void;full?:boolean;docked?:boolean;dashboard?:boolean
  }=$props();

  const FEW=6;
  const kinds=Object.keys(topicGroups) as TopicKind[];
  const logs=$derived((app.settings[LOG_KEY] as Logs|undefined)??{});
  const pins=$derived(new Set((app.settings.threadPinsV1 as string[]|undefined)??[]));
  const tucked=$derived(new Set((app.settings.setAsideV1 as string[]|undefined)??[]));
  const topics=$derived(buildTopics(items,logs,app.pageById,loaded));
  const isArchived=(t:Topic)=>t.gone||t.source?.finished||tucked.has(t.key);
  const open=$derived(topics.filter(t=>!isArchived(t)));
  const archived=$derived(topics.filter(isArchived));

  let width=$state(0);
  const narrow=$derived(dashboard||(width>0&&width<620));
  let archive=$state(false);
  let search=$state('');
  let folded=$state<Record<string,boolean>>({});
  let more=$state<Record<string,boolean>>({});
  const query=$derived(search.trim().toLowerCase());
  // A search still finds the kinds left out in Threads options.
  const visible=$derived((archive?archived:open).filter(t=>(query||app.prefs.threadKinds.includes(t.kind))&&(!query||
    [t.title,t.detail,t.note?.title,t.note?.summary,...t.posts.map(p=>p.text)].some(s=>s?.toLowerCase().includes(query)))));
  // Beside a note, its own threads come first. Pinned ones follow, then the rest by kind.
  const here=$derived(docked&&app.view.name==='page'?app.pageById.get(app.view.id):undefined);
  const sections=$derived.by(()=>{
    let rest=visible;
    const take=(id:string,label:string,test:(t:Topic)=>boolean)=>{
      const list=rest.filter(test);
      rest=rest.filter(t=>!list.includes(t));
      return list.length?[{id,label,list}]:[];
    };
    return [
      ...(here?take('here','On this note',t=>about(t,here)):[]),
      ...take('pinned','Pinned',t=>pins.has(t.key)),
      ...kinds.flatMap(kind=>take(kind,topicGroups[kind][0],t=>t.kind===kind))
    ];
  });

  let selected=$state('');
  // Beside the list there is always a thread open; on its own, the list comes first.
  const current=$derived(topics.find(t=>t.key===selected)??(narrow?undefined:sections[0]?.list[0]));
  const plain=(s:string)=>s.replace(WIKILINK,(_,name,alias)=>alias||name);

  let starting=$state(false);
  $effect(()=>{
    if(!full||app.view.name!=='home'||!app.view.start)return;
    app.view.start=undefined;
    starting=true;archive=false;
  });
  let title=$state('');
  let attach=$state(true);
  let text=$state('');
  let editing=$state('');
  let edit=$state('');
  let saving=$state(false);
  let box=$state<HTMLTextAreaElement>();
  let feed=$state<HTMLElement>();
  let shown='';
  $effect(()=>{
    const key=current?.key??'';
    if(key===shown)return;
    shown=key;
    text=drafts[key]??'';
    editing='';
    links=[];
    void toEnd();
  });
  async function toEnd(){
    await tick();
    if(feed)feed.scrollTop=feed.scrollHeight;
    fit();
  }
  function fit(){
    if(!box)return;
    box.style.height='auto';
    box.style.height=Math.min(box.scrollHeight+2,180)+'px';
  }

  async function change(key:string,next:unknown){
    if(saving)return false;
    const previous=app.settings[key],world=app.worldPath;
    saving=true;
    const write=app.setSetting(key,next);
    const pending=app.settings[key];
    try{
      await write;
      return true;
    }catch{
      if(app.worldPath===world&&app.settings[key]===pending)app.settings[key]=previous;
      app.notify('Could not save this change. Check the campaign folder.','error');
      return false;
    }finally{saving=false}
  }

  function pick(t:Topic){selected=t.key}
  async function start(e:SubmitEvent){
    e.preventDefault();
    if(!title.trim())return;
    const id=crypto.randomUUID();
    if(!await change(LOG_KEY,startThread(logs,title,id,Date.now(),attach?here?.id:undefined)))return;
    title='';starting=false;archive=false;search='';
    selected='own:'+id;
    await tick();
    box?.focus();
  }
  async function send(){
    const topic=current,body=text.trim();
    if(!topic||!body||saving)return;
    // Beside a list, the open thread may be the first by default. Hold on to it as the order changes.
    selected=topic.key;
    const post:Post={id:crypto.randomUUID(),at:Date.now(),day:fmtIso(app.today),text:body};
    if(!await change(LOG_KEY,addPost(logs,topic,post)))return;
    delete drafts[topic.key];
    if(current?.key===topic.key){text='';await toEnd();box?.focus()}
  }
  async function saveEdit(){
    if(!current||!edit.trim())return;
    if(await change(LOG_KEY,editPost(logs,current.key,editing,edit)))editing='';
  }
  async function toggleArchive(t:Topic){
    const next=new Set(tucked);
    if(next.has(t.key))next.delete(t.key);else next.add(t.key);
    if(await change('setAsideV1',[...next])&&selected===t.key)selected='';
  }
  async function removeOwn(t:Topic){
    if(await change(LOG_KEY,removeThread(logs,t.key))&&selected===t.key)selected='';
  }

  function togglePin(t:Topic){
    const next=new Set(pins);
    if(next.has(t.key))next.delete(t.key);else next.add(t.key);
    void change('threadPinsV1',[...next]);
  }

  // Finishing a thread closes it at its source, so the notes stay the only record.
  let undo=$state<{title:string;where:string;run:()=>Promise<unknown>}>();
  const canFinish=(t:Topic)=>!isArchived(t)&&t.kind!=='Event';
  const finishTitle=(t:Topic)=>t.own||t.kind==='Thread'?'Close this thread':
    t.kind==='Objective'?'Tick off this objective':'Tick this off in '+t.note?.title;
  const moved=()=>app.notify('This has changed since, so it was left as it is.');
  async function finish(t:Topic){
    if(saving||!canFinish(t))return;
    const world=app.worldPath,note=t.note;
    let back:()=>Promise<unknown>;
    if(t.own){
      if(!await change('setAsideV1',[...tucked,t.key]))return;
      back=()=>change('setAsideV1',[...tucked].filter(k=>k!==t.key));
    }else if(t.kind==='Objective'&&note){
      const desk=app.settings.partyDeskV1 as PartyDesk,before=desk.objectives[note.id]??[];
      const name=(g:typeof before[number])=>g.note?app.pageById.get(g.note)?.title??g.name:g.name;
      const after=before.map(g=>!g.done&&name(g)===t.title?{...g,done:true}:g);
      if(!await change('partyDeskV1',{...desk,objectives:{...desk.objectives,[note.id]:after}}))return;
      back=async()=>{
        const now=app.settings.partyDeskV1 as PartyDesk;
        if(JSON.stringify(now.objectives[note.id])!==JSON.stringify(after))return moved();
        await change('partyDeskV1',{...now,objectives:{...now.objectives,[note.id]:before}});
      };
    }else if(note){
      const whole=t.kind==='Thread';
      let key='status',before:unknown,after='',found=false;
      if(!await editNote(note.id,p=>{
        if(whole){
          if(!('status' in p.props)&&'Status' in p.props)key='Status';
          before=p.props[key];p.props[key]='Done';found=true;
        }else{
          const body=finishLine(p.body,t.kind as Kind,t.title);
          if(body===undefined)return;
          before=p.body;p.body=after=body;found=true;
        }
      }))return;
      if(!found)return app.notify('That line is no longer in the note.');
      back=()=>editNote(note.id,p=>{
        if(whole){
          if(p.props[key]!=='Done')return moved();
          if(before===undefined)delete p.props[key];else p.props[key]=before;
        }else if(p.body!==after)moved();
        else p.body=before as string;
      });
    }else return;
    if(selected===t.key||!narrow)selected='';
    undo={title:plain(t.title),where:t.own?'Archived':quietly(t),run:async()=>{
      undo=undefined;
      if(app.worldPath===world)await back();
    }};
  }
  const quietly=(t:Topic)=>t.kind==='Thread'?'Marked as done':t.kind==='Objective'?'Objective ticked off':'Ticked off in '+t.note?.title;
  async function editNote(id:string,edit:Parameters<typeof app.editNote>[1]){
    if(saving)return false;
    saving=true;
    try{await app.editNote(id,edit);return true}
    catch{app.notify('Could not update the note. Check the campaign folder.','error');return false}
    finally{saving=false}
  }

  // Extras: kept with a thread started here, and in the note of one that has its own.
  const holds=(t:Topic)=>t.own||!!t.source?.own;
  const noteSteps=$derived(readSteps(current?.source?.own?.body??''));
  const details=$derived.by<Details>(()=>{
    const own=current?.source?.own;
    if(own)return {giver:own.giver,known:own.known,reward:readReward(own.body),steps:noteSteps};
    return (current&&logs[current.key])??{};
  });
  /** A person's name becomes a link to their note. */
  const asLink=(name:string)=>{const p=app.pageByTitle.get(name.trim().toLowerCase());return p?'[['+p.title+']]':name.trim()};
  async function tickOff(at:number){
    const t=current,seen=noteSteps;
    if(!t)return;
    if(t.own)return void change(LOG_KEY,setDetails(logs,t.key,{steps:logs[t.key]?.steps?.map((s,i)=>i===at?{...s,done:!s.done}:s)}));
    let found=true;
    if(await editNote(t.note!.id,p=>{const body=tickStep(p.body,seen,at);if(body===undefined)return found=false;p.body=body})&&!found)moved();
  }
  async function saveDetails(d:Draft){
    const t=current,seen=noteSteps;
    if(!t)return false;
    if(t.own){
      const old=logs[t.key]?.steps??[];
      return change(LOG_KEY,setDetails(logs,t.key,{giver:asLink(d.giver),reward:d.reward.trim(),known:d.known,
        steps:d.rows.flatMap(r=>r.text.trim()?[{text:r.text.trim(),done:r.at!==undefined&&!!old[r.at]?.done}]:[])}));
    }
    let found=true;
    const saved=await editNote(t.note!.id,p=>{
      const body=setSteps(p.body,seen,d.rows);
      if(body===undefined)return found=false;
      p.body=setReward(body,d.reward);
      const key=!('giver' in p.props)&&'Giver' in p.props?'Giver':'giver',giver=asLink(d.giver);
      if(giver)p.props[key]=giver;else delete p.props[key];
      if(d.known)p.props.known=true;else delete p.props.known;
    });
    if(saved&&!found)moved();
    return saved&&found;
  }
  /** Give a thread a note of its own, for when it grows. Its details and replies go along. */
  async function makeNote(t:Topic){
    const log=logs[t.key],type=cardTypeIds(app.types).get('quest');
    if(!log||!type||saving)return;
    let name=log.title;
    for(let i=2;app.pageByTitle.has(name.toLowerCase());i++)name=log.title+' '+i;
    let body=addSteps('',(log.steps??[]).map(s=>s.text));
    (log.steps??[]).forEach((s,i)=>{if(s.done)body=tickStep(body,readSteps(body),i)??body});
    if(log.reward)body=setReward(body,log.reward);
    saving=true;
    let made:PageSummary;
    try{made=await app.savePage({type_id:type,title:name,body,props:{status:'Active',...(log.giver?{giver:log.giver}:{}),...(log.known?{known:true}:{})}})}
    catch{return app.notify('Could not make the note. Check the campaign folder.','error')}
    finally{saving=false}
    if(!await change(LOG_KEY,moveToNote(logs,t.key,made.id)))return;
    const key=noteKey(made.id);
    if(pins.has(t.key))await change('threadPinsV1',[...pins].map(k=>k===t.key?key:k));
    selected=key;
    app.openSplit(made.id);
  }

  // Sessions that already link to the subject of the thread
  const sessionId=$derived(cardTypeIds(app.types).get('session')??'session');
  const subject=$derived(current&&!current.own&&(current.kind==='Thread'||current.kind==='Event')?current.note?.id??'':'');
  let seenIn=$state.raw<PageSummary[]>([]);
  $effect(()=>{
    const id=subject,type=sessionId;
    void app.pages;
    seenIn=[];
    if(!id)return;
    let live=true;
    api.backlinks(id).then(list=>{if(live)seenIn=list.filter(p=>p.type_id===type)}).catch(()=>{});
    return ()=>{live=false};
  });

  // [[ suggests notes in the reply box
  let links=$state<PageSummary[]>([]);
  let at=$state(0);
  const opening=()=>/\[\[([^\]\n]*)$/.exec(text.slice(0,box?.selectionStart??text.length));
  function typed(){
    if(current)drafts[current.key]=text;
    fit();
    const q=opening()?.[1].toLowerCase();
    links=q===undefined?[]:app.pages.filter(p=>p.title.toLowerCase().includes(q)).slice(0,6);
    at=0;
  }
  async function link(p:PageSummary){
    const m=opening();
    if(!m||!box)return;
    const end=box.selectionStart,before=text.slice(0,m.index)+'[['+p.title+']]';
    text=before+text.slice(end).replace(/^\]\]/,'');
    links=[];
    if(current)drafts[current.key]=text;
    await tick();
    box.focus();
    box.setSelectionRange(before.length,before.length);
  }
  function key(e:KeyboardEvent){
    if(e.isComposing)return;
    if(links.length){
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();at=(at+(e.key==='ArrowDown'?1:links.length-1))%links.length;return}
      if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();void link(links[at]);return}
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();links=[];return}
    }
    if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void send()}
  }

  const html=(md:string)=>render(md.replace(/\n/g,'  \n'),{
    resolve:t=>app.pageByTitle.get(t.toLowerCase()),showSecrets:true,asset:src=>app.asset(src)
  });
  const linked=(e:MouseEvent)=>(e.target as Element).closest<HTMLAnchorElement>('a');
  function follow(e:MouseEvent){
    const a=linked(e);
    if(!a)return;
    e.preventDefault();
    const name=a.dataset.title;
    if(!name)return;
    const note=app.pageByTitle.get(name.toLowerCase());
    if(note)app.openSplit(note.id);
    else app.notify('No note named “'+name+'” yet.');
  }

  function ago(ms:number){
    const s=(Date.now()-ms)/1000;
    if(s<60)return 'now';
    if(s<3600)return Math.floor(s/60)+'m';
    if(s<86400)return Math.floor(s/3600)+'h';
    if(s<604800)return Math.floor(s/86400)+'d';
    return new Date(ms).toLocaleDateString(undefined,{day:'numeric',month:'short'});
  }
  const stamp=(ms:number)=>new Date(ms).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
  function day(iso:string){
    const d=parseDate(iso);
    return d?fmtLong(app.calendar,d):'';
  }

  /** Players see the name, the current step and the ones already done. */
  function showPlayers(t:Topic){
    const own=t.source?.own,steps=own?readSteps(own.body):(logs[t.key]?.steps??[]).map(s=>({...s,note:''}));
    tv.push({kind:'handout',title:plain(t.title),body:playerPage(steps)});
  }
  function topicMenu(t:Topic):MenuItem[]{
    return [
      {head:plain(t.title),icon:topicGroups[t.kind][1]},
      ...(canFinish(t)?[{label:'Mark as done',icon:'check',run:()=>finish(t)}]:[]),
      ...(t.gone||t.source?.finished?[]:[{label:pins.has(t.key)?'Unpin':'Pin to top',icon:'pin',run:()=>togglePin(t)}]),
      ...(t.note?[{label:'Open note beside',icon:'columns-2',run:()=>app.openSplit(t.note!.id)}]:[]),
      ...(t.own&&!tucked.has(t.key)?[{label:'Give it its own note',icon:'file-text',run:()=>makeNote(t)}]:[]),
      ...(app.moduleOn('vtt')&&holds(t)?[{label:'Show on player screen',icon:'monitor',run:()=>showPlayers(t)}]:[]),
      ...(t.gone||t.source?.finished?[]:[{label:tucked.has(t.key)?'Restore thread':'Archive thread',icon:tucked.has(t.key)?'rotate-ccw':'archive',run:()=>toggleArchive(t)}]),
      ...(t.own||t.gone?[{sep:true},{label:t.own?'Delete thread':'Delete replies',icon:'trash-2',danger:true,confirm:true,run:()=>removeOwn(t)}]:[]),
    ];
  }
  function postMenu(e:MouseEvent,t:Topic,p:Post){
    const name=linked(e)?.dataset.title;
    if(name)return showMenu(e,linkMenu(name));
    showMenu(e,[
      {label:'Edit reply',icon:'pencil',run:()=>{editing=p.id;edit=p.text}},
      {label:'Delete reply',icon:'trash-2',danger:true,confirm:true,run:()=>void change(LOG_KEY,removePost(logs,t.key,p.id))},
    ]);
  }
  const focus=(el:HTMLElement)=>el.focus();
</script>

<section class="threads" class:full class:dashboard class:docked class:narrow class:reading={narrow&&!!current} aria-label="Threads" bind:clientWidth={width}>
  <div class="index">
    <header>
      <h2>{archive?'Archived':docked?open.length+' open':'Threads'}</h2>
      <button class="glyph" class:on={archive} title={archive?'Back to open threads':'Archived threads'+(archived.length?' · '+archived.length:'')}
        aria-pressed={archive} onclick={()=>{archive=!archive;selected=''}}><Icon name={archive?'arrow-left':'archive'} size={16}/></button>
      <button class="glyph" title={full?'Back to Dashboard':'Expand threads'} onclick={()=>app.go(full?{name:'home'}:{name:'home',desk:'threads'})}>
        <Icon name={full?'layout-dashboard':'maximize'} size={15}/></button>
      <button class="glyph" title="New thread" aria-expanded={starting} onclick={()=>starting=!starting}><Icon name={starting?'x':'plus'} size={17}/></button>
    </header>
    {#if starting}
      <form class="new" onsubmit={start}>
        <input class="input" aria-label="Thread name" placeholder="Name the thread" maxlength="120" bind:value={title} use:focus
          onkeydown={e=>{if(e.key==='Escape'){e.stopPropagation();starting=false}}}/>
        <button class="btn primary" disabled={!title.trim()||saving}>Start</button>
        {#if here}<label class="attach"><input type="checkbox" bind:checked={attach}/>About {here.title}</label>{/if}
      </form>
    {/if}
    {#if undo}
      <div class="undo" role="status"><Icon name="check" size={14}/><span title={undo.title}><b>{undo.title}</b>{undo.where}</span>
        <button class="text" disabled={saving} onclick={()=>undo?.run()}>Undo</button>
        <button class="glyph" title="Dismiss" onclick={()=>undo=undefined}><Icon name="x" size={13}/></button></div>
    {/if}
    {#if !dashboard||search||(archive?archived:open).length>6}
      <label class="find"><Icon name="search" size={14}/><input type="search" aria-label="Search threads" placeholder="Search threads" bind:value={search}/></label>
    {/if}
    <div class="list">
      {#if failed}<p>Couldn’t read all your notes. <button class="text" onclick={retry}>Try again</button></p>{/if}
      {#each sections as {id,label,list} (id)}
        {@const closed=!query&&folded[id]}
        <button class="group" aria-expanded={!closed} onclick={()=>folded[id]=!folded[id]}>
          <Icon name={closed?'chevron-right':'chevron-down'} size={12}/>{label}<small>{list.length}</small>
        </button>
        {#if !closed}
          {#each dashboard||more[id]||query?list:list.slice(0,FEW) as t (t.key)}
            {@const reply=t.posts.at(-1)}
            <button class="topic" class:on={current?.key===t.key} aria-current={current?.key===t.key} onclick={()=>pick(t)} oncontextmenu={e=>showMenu(e,topicMenu(t))}>
              <Icon name={topicGroups[t.kind][1]} size={15}/>
              <span class="line"><b>{plain(t.title)}</b>{#if t.known}<span class="seenby" title="The party knows about this"><Icon name="eye" size={13}/></span>{/if}{#if reply}<time>{ago(reply.at)}</time>{/if}</span>
              <span class="line sub">
                <span>{reply?plain(reply.text):t.detail||'No replies yet'}</span>
                {#if t.posts.length}<i title={t.posts.length+(t.posts.length===1?' reply':' replies')}>{t.posts.length}</i>{/if}
              </span>
            </button>
          {/each}
          {#if !dashboard&&!query&&list.length>FEW}
            <button class="text rest" onclick={()=>more[id]=!more[id]}>{more[id]?'Show fewer':'Show '+(list.length-FEW)+' more'}</button>
          {/if}
        {/if}
      {:else}
        {#if !loaded&&!failed}<p></p>
        {:else if query}<p>No threads match.</p>
        {:else if archive}<p>No archived threads.</p>
        {:else if archived.length&&!starting}
          <p>No open threads.</p>
          <button class="btn" onclick={()=>{archive=true;selected=''}}><Icon name="archive" size={14}/>View archived threads ({archived.length})</button>
        {:else if dashboard}
          {#if !starting}<p>No open threads.</p>{/if}
        {:else}
          <p>Unticked tasks, promises and coming events in your notes show up here as threads.</p>
          <button class="btn" onclick={()=>starting=true}><Icon name="plus" size={14}/>Start a thread</button>
        {/if}
      {/each}
    </div>
  </div>

  <div class="talk">
    {#if current}
      {@const t=current}
      <header>
        {#if narrow}<button class="glyph" title="All threads" onclick={()=>selected=''}><Icon name="arrow-left" size={16}/></button>{/if}
        <Icon name={topicGroups[t.kind][1]} size={17}/>
        <h3>{plain(t.title)}</h3>
        {#if canFinish(t)}<button class="act" disabled={saving} title={finishTitle(t)} onclick={()=>finish(t)}><Icon name="check" size={14}/><span>Done</span></button>{/if}
        {#if t.note}<button class="act" title={'Open '+t.note.title+' beside'} data-preview={t.note.id} onclick={()=>app.openSplit(t.note!.id)}>
          <Icon name="columns-2" size={14}/><span>Note</span></button>{/if}
        <button class="glyph" title="More" onclick={e=>showMenu(e,topicMenu(t))}><Icon name="ellipsis" size={16}/></button>
      </header>
      <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
      <div class="feed" bind:this={feed} onclick={follow}>
        <div class="opener">
          <span class="badge"><Icon name={topicGroups[t.kind][1]} size={22}/></span>
          <h4>{plain(t.title)}</h4>
          <p>
            {#if t.own}Started {stamp(logs[t.key]?.at??t.active)}{#if t.note}{' '}on <button class="text" data-preview={t.note.id} onclick={()=>app.openSplit(t.note!.id)}>{t.note.title}</button>{/if}
            {:else if t.note&&t.note.title!==t.title}{t.kind} in <button class="text" data-preview={t.note.id} onclick={()=>app.openSplit(t.note!.id)} oncontextmenu={e=>showMenu(e,pageMenu(t.note!.id))}>{t.note.title}</button>
            {:else}{t.detail||t.kind}{/if}
          </p>
          {#if t.source?.finished}<p class="kept">Change the status in the note to reopen this thread.</p>{/if}
          {#if t.gone}<p class="kept">This was finished or reworded in its note. Your replies are kept.</p>{/if}
          {#if t.note?.summary}<blockquote>{plain(t.note.summary)}</blockquote>{/if}
          {#if holds(t)}{#key t.key}<ThreadDetails {details} busy={saving} tick={tickOff} save={saveDetails}/>{/key}{/if}
          {#if seenIn.length}
            <p class="seen"><Icon name="book-open" size={13}/>Came up in
              {#each seenIn.slice(0,5) as p (p.id)}<button class="text" data-preview={p.id} onclick={()=>app.openSplit(p.id)}>{p.title}</button>{/each}
              {#if seenIn.length>5}and {seenIn.length-5} more{/if}
            </p>
          {/if}
        </div>
        {#each t.posts as p,i (p.id)}
          {@const previous=t.posts[i-1]}
          {@const joined=continues(previous,p)}
          {#if previous?.day!==p.day}<div class="day"><span>{day(p.day)}</span></div>{/if}
          <article class:joined oncontextmenu={e=>postMenu(e,t,p)}>
            {#if !joined}<time title={stamp(p.at)}>{stamp(p.at)}</time>{/if}
            {#if editing===p.id}
              <textarea class="input" aria-label="Edit reply" rows="3" bind:value={edit} use:focus onkeydown={e=>{
                if(e.isComposing)return;
                if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();void saveEdit()}
                if(e.key==='Escape'){e.stopPropagation();editing=''}
              }}></textarea>
              <small>Enter to save · Esc to cancel</small>
            {:else}
              <div class="post">{@html html(p.text)}{#if p.edited}<small>edited</small>{/if}</div>
              <button class="glyph dots" title="Edit or delete" onclick={e=>postMenu(e,t,p)}><Icon name="ellipsis" size={15}/></button>
            {/if}
          </article>
        {/each}
      </div>
      <div class="composer">
        {#if links.length}
          <div class="links" role="listbox" aria-label="Notes">
            {#each links as p,i (p.id)}
              {@const type=app.typeById.get(p.type_id)}
              <button role="option" aria-selected={i===at} class:on={i===at} onmousedown={e=>{e.preventDefault();void link(p)}}>
                <Icon name={type?.icon??'file-text'} size={14}/>{p.title}<small>{type?.name}</small></button>
            {/each}
          </div>
        {/if}
        <textarea rows="1" aria-label={'Reply to '+plain(t.title)} placeholder="Add a thought, or [[ to link a note" bind:this={box} bind:value={text}
          oninput={typed} onkeydown={key} onblur={()=>links=[]}></textarea>
        <button class="glyph send" title="Send (Enter)" disabled={!text.trim()||saving} onclick={send}><Icon name="arrow-up" size={17}/></button>
      </div>
    {:else}
      <div class="nothing"><Icon name="message-square" size={26} stroke={1.3}/>
        <p>{archive?'Pick an archived thread to read it.':'Open a thread to jot down what the party did, what you improvised, or what happens next.'}</p></div>
    {/if}
  </div>
</section>

<style>
  .threads{display:grid;grid-template-columns:minmax(210px,34%) minmax(0,1fr);height:clamp(460px,66vh,820px);min-width:0;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);overflow:hidden;font:14px/1.45 var(--font-ui)}
  .full{grid-template-columns:minmax(210px,min(34%,400px)) minmax(0,1fr);height:clamp(420px,calc(100vh - 290px),1400px)}
  .dashboard{grid-column:1/-1;--thread-height:clamp(360px,37cqw,490px);height:auto;max-height:var(--thread-height);min-height:0;grid-template-rows:minmax(0,1fr);padding:14px}
  .dashboard.reading{height:var(--thread-height)}
  .dashboard .index{background:none}
  .dashboard .index header{padding:0;border:0;height:auto}
  .dashboard h2{font-size:24px;line-height:1.2}
  .dashboard h2::after{content:"";display:block;margin-top:3px;width:min(94px,100%);height:3px;background:var(--brass)}
  .dashboard .list{flex:auto;padding:6px 0;min-height:0;overscroll-behavior:contain}
  .dashboard .find{margin-inline:0}
  .threads.narrow{grid-template-columns:minmax(0,1fr)}
  .narrow .talk,.reading .index{display:none}
  .reading .talk{display:flex}
  /* The sidebar already frames it. */
  .docked{height:100%;border:0;border-radius:0;background:none}
  .docked.narrow .index{background:none}
  .docked h2{font:600 13px var(--font-ui);color:var(--ink-2)}
  .docked header{height:40px;padding:0 2px 0 6px}
  .docked .find,.docked .new{margin-inline:4px}
  .docked .list{padding-inline:0}
  .docked .feed{padding:16px 8px 8px}
  .docked article{margin:0 -8px;padding-left:8px}
  .docked .composer{margin:6px 2px 4px}
  .narrow .act span{display:none}
  .narrow .act{padding:0 7px}
  .index,.talk{display:flex;flex-direction:column;min-width:0;min-height:0}
  .index{background:color-mix(in srgb,var(--bg-note) 65%,var(--bg-raised));border-right:1px solid var(--line-strong)}
  .narrow .index{border:0}
  header{display:flex;align-items:center;gap:6px;height:50px;flex:none;padding:0 10px 0 16px;border-bottom:1px solid var(--line);color:var(--accent)}
  h2,h3,h4{font-family:var(--font-display);color:var(--h1);margin:0;font-weight:600}
  h2{font-size:21px;flex:1}
  h3{font-size:18px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-left:4px;color:var(--ink)}
  .glyph{display:grid;place-items:center;width:30px;height:30px;flex:none;border-radius:var(--radius-sm);color:var(--ink-2)}
  .glyph:hover:not(:disabled),.glyph.on{color:var(--accent);background:var(--accent-soft)}
  .act{display:flex;align-items:center;gap:5px;height:28px;padding:0 9px;font:500 12px var(--font-ui);color:var(--accent);border:1px solid var(--line);border-radius:var(--radius-sm);flex:none}
  .act:hover:not(:disabled){border-color:var(--accent)}
  .act:disabled{color:var(--ink-2)}
  .text{color:var(--link);font:inherit}
  .text:hover{text-decoration:underline;text-underline-offset:3px}
  .new{display:flex;flex-wrap:wrap;gap:6px;padding:10px 12px 0}
  .new .input{flex:1;min-width:0}
  .attach{display:flex;align-items:center;gap:6px;flex-basis:100%;font-size:12px;color:var(--ink-2)}
  .undo{display:flex;align-items:center;gap:8px;margin:10px 12px 0;padding:5px 4px 5px 10px;font-size:12px;color:var(--ink-2);background:var(--accent-soft);border-radius:var(--radius-sm);flex:none}
  .undo>:global(svg){color:var(--accent);flex:none}
  .undo span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .undo b{display:block;font-weight:550;color:var(--ink);overflow:hidden;text-overflow:ellipsis}
  .find{display:flex;align-items:center;gap:8px;margin:10px 12px 4px;padding:0 10px;height:30px;color:var(--ink-3);background:var(--bg-input);border:1px solid var(--line);border-radius:var(--radius-sm);flex:none}
  .find:focus-within{border-color:var(--accent)}
  .find input{flex:1;min-width:0;border:0;outline:0;background:none;color:var(--ink);font-size:13px}
  .list{flex:1;overflow-y:auto;padding:0 8px 14px}
  .list p{margin:14px 8px;font-size:13px;color:var(--ink-2)}
  .list .btn{margin-left:8px}
  .group{display:flex;align-items:center;gap:5px;width:100%;padding:14px 6px 5px;font:650 11px var(--font-ui);letter-spacing:.07em;text-transform:uppercase;color:var(--ink-2)}
  .group:hover{color:var(--accent)}
  .group small{margin-left:auto;font-size:11px;letter-spacing:0;color:var(--ink-3)}
  .topic{display:grid;grid-template-columns:15px minmax(0,1fr);gap:1px 9px;width:100%;padding:7px 8px;text-align:left;border-radius:var(--radius-sm);color:var(--ink-3)}
  .topic>:global(svg){margin-top:2px}
  .topic:hover{background:color-mix(in srgb,var(--ink) 5%,transparent)}
  .topic.on{background:var(--accent-soft)}
  .topic.on>:global(svg){color:var(--accent)}
  .line{display:flex;align-items:baseline;gap:8px;min-width:0}
  .line b,.sub span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .line b{font-weight:550;color:var(--ink)}
  .seenby{flex:none;align-self:center;color:var(--ink-3)}
  .sub{grid-column:2;font-size:12px;color:var(--ink-2)}
  time{font-size:11px;color:var(--ink-3);flex:none}
  i{font:600 11px/17px var(--font-ui);min-width:17px;padding:0 5px;text-align:center;border-radius:9px;color:var(--accent);background:var(--accent-soft)}
  .rest{font-size:12px;padding:5px 32px}
  .feed{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:20px 20px 10px}
  .opener{padding-bottom:16px}
  .badge{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;color:var(--accent);background:var(--accent-soft);margin-bottom:10px}
  h4{font-size:25px;line-height:1.15;overflow-wrap:anywhere}
  .opener p{margin:6px 0 0;font-size:13px;color:var(--ink-2)}
  .opener .kept{font-style:italic}
  .seen{display:flex;flex-wrap:wrap;align-items:center;gap:4px 9px}
  blockquote{margin:12px 0 0;padding:2px 0 2px 13px;border-left:3px solid var(--line-strong);font:16px/1.45 var(--font-display);color:var(--ink);overflow-wrap:anywhere}
  .day{display:flex;align-items:center;gap:12px;margin:12px 0 6px;font-size:11.5px;font-weight:600;color:var(--ink-2)}
  .day::before,.day::after{content:'';flex:1;border-top:1px solid var(--line-strong)}
  article{position:relative;margin:0 -20px;padding:9px 52px 3px 20px}
  article.joined{padding-top:2px}
  article:hover{background:color-mix(in srgb,var(--ink) 4%,transparent)}
  article textarea{width:100%;height:auto;padding:8px 10px;margin-top:3px;resize:vertical}
  .post{overflow-wrap:anywhere;line-height:1.5}
  .post :global(p){margin:2px 0}
  .post :global(ul),.post :global(ol){margin:4px 0;padding-left:22px}
  .post :global(img){max-width:100%}
  .post :global(a){color:var(--link);cursor:pointer}
  .post :global(a.unresolved){opacity:.7}
  small{font-size:11px;color:var(--ink-3)}
  .dots{position:absolute;right:12px;top:2px;opacity:0}
  article:hover .dots,.dots:focus-visible{opacity:1}
  .composer{position:relative;display:flex;align-items:flex-end;gap:6px;margin:6px 16px 16px;padding:5px 6px 5px 14px;background:var(--bg-input);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .composer:focus-within{border-color:var(--accent)}
  .composer textarea{flex:1;min-width:0;resize:none;border:0;outline:0;background:none;color:var(--ink);padding:5px 0;font:14px/1.45 var(--font-ui);max-height:180px}
  .composer textarea::placeholder,.find input::placeholder{color:var(--ink-3)}
  .send{color:var(--accent)}
  .send:disabled{color:var(--ink-3);opacity:.6}
  .links{position:absolute;left:-1px;right:-1px;bottom:calc(100% + 5px);z-index:4;padding:4px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  .links button{display:flex;align-items:center;gap:8px;width:100%;padding:6px 8px;text-align:left;font-size:13px;border-radius:var(--radius-sm)}
  .links button.on,.links button:hover{background:var(--accent-soft)}
  .links small{margin-left:auto}
  .nothing{margin:auto;padding:30px;text-align:center;color:var(--ink-3);max-width:340px}
  .nothing p{font-size:13px;color:var(--ink-2)}
</style>
