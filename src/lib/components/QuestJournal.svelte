<script lang="ts">
  // Quests as a journal: the list on the left, one quest on the right. Everything here is read
  // from the quest notes and written back to them, so the Quest Board and Threads stay in step.
  import {app} from '../store.svelte';
  import {api,type FactRow} from '../api';
  import {noteCallouts} from '../callouts';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import {linkTitle} from '../links';
  import {render} from '../markdown';
  import {cardTypeIds,starterBody} from '../seed';
  import {sessionDesk} from '../sessionPlan';
  import {closed,type Source} from '../threads';
  import type {Page,PageSummary} from '../types';
  import {tv} from '../../modules/vtt/tv.svelte';
  import {GROUPINGS,JOURNAL_KEY,PARTS,addObjectives,addSecret,finish,groupQuests,kindLabel,plain,playerPage,readJournal,readQuest,reopen,tell,which,
    type JournalSettings,type Objective,type Part,type QuestRow} from '../quests';
  import Icon from './Icon.svelte';
  import Painting from './Painting.svelte';

  const ids=$derived(cardTypeIds(app.types));
  const type=$derived(app.typeById.get(ids.get('quest')??'quest'));
  const sessionId=$derived(ids.get('session')??'session');
  const isSession=(title:string)=>app.pageByTitle.get(title.toLowerCase())?.type_id===sessionId;

  let sources=$state.raw<Source[]>([]);
  let facts=$state.raw<FactRow[]>([]);
  let loaded=$state(false),failed=$state(false),again=$state(0);
  $effect(()=>{
    void again;void app.pages;void app.worldPath;
    let current=true;
    Promise.all([api.threadSources(),api.noteFacts()]).then(([s,f])=>{if(current){sources=s;facts=f;loaded=true;failed=false}})
      .catch(()=>{if(current)failed=true});
    return ()=>{current=false};
  });

  const settings=$derived(readJournal(app.settings[JOURNAL_KEY]));
  const shows=(part:Part)=>!settings.hide.includes(part);
  function save(next:Partial<JournalSettings>){
    app.setSetting(JOURNAL_KEY,{...settings,...next}).catch(()=>app.notify('Could not save this change. Check the campaign folder.','error'));
  }

  const notes=$derived(new Map(sources.map(([id,status,body])=>[id,{status,body}])));
  const fact=$derived.by(()=>{
    const map=new Map(facts.map(([id,key,value])=>[id+' '+key,value]));
    return (id:string,key:string)=>{const v=map.get(id+' '+key);return linkTitle(String((Array.isArray(v)?v[0]:v)??''))};
  });
  const read=$derived(new Map(app.pages.filter(p=>p.type_id===type?.id).map(p=>[p.id,readQuest(notes.get(p.id)?.body??'',isSession)])));
  const rows=$derived<QuestRow[]>(app.pages.filter(p=>p.type_id===type?.id).map(page=>{
    const status=notes.get(page.id)?.status.trim()??'',q=read.get(page.id)!;
    const now=q.objectives.find(o=>!o.done);
    const next=closed(status)||/^on hold$/i.test(status)?status:now?plain(now.text):q.objectives.length?'Every objective is done':plain(q.goal.split('\n')[0]);
    return {page,status,next,place:fact(page.id,'location'),giver:fact(page.id,'giver')};
  }));

  let search=$state('');
  const wanted=$derived(search.trim().toLowerCase());
  const visible=$derived(rows.filter(r=>!(settings.hideDone&&closed(r.status))&&
    [r.page.title,r.page.summary,r.place,r.giver,r.next].some(s=>s?.toLowerCase().includes(wanted))));
  const groups=$derived(groupQuests(visible,settings.by,type?.subtypes));
  let shut=$state<Record<string,boolean>>({});
  /** A folded quest hides everything set inside it. */
  function open(list:typeof groups[number]['rows']){
    let under=Infinity;
    return list.filter(({row,depth})=>{
      if(depth>under)return false;
      under=shut[row.page.id]&&!wanted?depth:Infinity;
      return true;
    });
  }

  const chosen=$derived(app.view.name==='quests'?app.view.quest:undefined);
  const row=$derived(rows.find(r=>r.page.id===chosen)??groups[0]?.rows[0]?.row);
  const id=$derived(row?.page.id??'');
  const quest=$derived(read.get(id)??readQuest(''));
  const over=$derived(closed(row?.status??''));
  const now=$derived(over?undefined:quest.objectives.find(o=>!o.done));
  const later=$derived(over?[]:quest.objectives.filter(o=>!o.done&&o!==now));
  const story=$derived(quest.objectives.filter(o=>o.done).reverse());
  const secrets=$derived(app.settings.showSecrets===false?[]:noteCallouts(notes.get(id)?.body??'').filter(c=>c.kind==='secret'&&c.body.split('\n').slice(1).some(l=>l.replace(/^>\s?/,'').trim())));
  const parent=$derived(row?.page.parent_id?app.pageById.get(row.page.parent_id):undefined);
  const statuses=$derived([...new Set([...(type?.fields.find(f=>f.key==='status')?.options??['Active','On hold','Done','Failed']),row?.status??''])].filter(Boolean));
  function choose(quest:string){
    if(app.view.name==='quests')app.view.quest=quest;
    draft='';telling='';secret=undefined;preview=false;
  }

  let sessions=$state.raw<PageSummary[]>([]);
  $effect(()=>{
    const quest=id,kind=sessionId;
    void app.pages;
    if(!quest){sessions=[];return}
    let current=true;
    api.backlinks(quest).then(list=>{
      if(!current)return;
      // Sessions that mention the quest, and the ones its objectives were finished in.
      const own=read.get(quest)?.objectives.flatMap(o=>app.pageByTitle.get(o.session.toLowerCase())??[])??[];
      const all=new Map([...list.filter(p=>p.type_id===kind),...own].map(p=>[p.id,p]));
      sessions=[...all.values()].sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true}));
    }).catch(()=>{if(current)sessions=[]});
    return ()=>{current=false};
  });
  // The last session played, by the same rule as the Dashboard.
  const lastSession=$derived(sessionDesk(app.pages.filter(p=>p.type_id===sessionId&&p.subtype!=='Scene').sort((a,b)=>b.updated-a.updated),sources).last?.page.title??'');

  let saving=$state(false);
  async function edit(quest:string,change:(page:Page)=>void){
    if(saving)return false;
    saving=true;
    try{await app.editNote(quest,change);return true}
    catch{app.notify('Could not update the note. Check the campaign folder.','error');return false}
    finally{saving=false}
  }
  /** Change the text of the open quest. A line that has gone since is left alone. */
  async function rewrite(quest:string,change:(body:string)=>string|undefined){
    let found=true;
    const ok=await edit(quest,p=>{const body=change(p.body);if(body===undefined)found=false;else p.body=body});
    if(ok&&!found)app.notify('That line has changed in the note, so it was left as it is.');
    return ok&&found;
  }

  let telling=$state(''),told=$state('');
  let box=$state<HTMLTextAreaElement>();
  const key=(o:Objective)=>id+' '+o.line+' '+o.text;
  async function done(o:Objective){
    const quest_=id,at=which(quest.objectives,o),session=lastSession;
    if(!await rewrite(quest_,b=>finish(b,at,session)))return;
    if(id!==quest_)return;
    told=o.note;telling=quest_+' '+o.line+' '+o.text;
  }
  async function undone(o:Objective){
    const at=which(quest.objectives,o),session=o.session;
    telling='';
    await rewrite(id,b=>reopen(b,at,session));
  }
  function write(o:Objective){told=o.note;telling=key(o)}
  // The box appears once the saved note has been read again.
  $effect(()=>box?.focus());
  async function keep(o:Objective){
    if(telling!==key(o))return;
    const text=told,at=which(quest.objectives,o),quest_=id;
    if(text.trim()===o.note.trim()||await rewrite(quest_,b=>tell(b,at,text)))telling='';
  }

  let draft=$state('');
  async function add(e:SubmitEvent){
    e.preventDefault();
    const text=draft;
    if(text.trim()&&await rewrite(id,b=>addObjectives(b,[text])))draft='';
  }
  let secret=$state<string>();
  async function hide(e:SubmitEvent){
    e.preventDefault();
    const text=secret??'';
    if(!text.trim())return void(secret=undefined);
    if(await rewrite(id,b=>addSecret(b,text)))secret=undefined;
  }
  function setStatus(quest:string,value:string){
    return edit(quest,p=>{p.props[!('status' in p.props)&&'Status' in p.props?'Status':'status']=value});
  }

  // ----- the TV -----
  let preview=$state(false);
  const onTv=$derived(tv.open&&tv.card?.kind==='handout'&&tv.card.quest===id&&!!id);
  const page=$derived(playerPage(quest,over));
  function toTv(){
    if(!row)return;
    tv.push({kind:'handout',title:row.page.title,body:page,quest:id});
    preview=false;
  }
  // While this quest is on the TV, ticking an objective here moves the story on there too.
  $effect(()=>{
    if(onTv&&tv.card?.kind==='handout'&&row&&(tv.card.body!==page||tv.card.title!==row.page.title))
      tv.card={...tv.card,title:row.page.title,body:page};
  });

  // ----- a new quest -----
  let panel=$state<''|'new'|'customise'>('');
  let title=$state(''),first=$state(''),kind=$state('');
  async function create(e:SubmitEvent){
    e.preventDefault();
    if(!type||!title.trim()||saving)return;
    saving=true;
    try{
      const base=title.trim();
      let name=base;
      for(let i=2;app.pageByTitle.has(name.toLowerCase());i++)name=base+' '+i;
      const made=await app.savePage({type_id:type.id,title:name,subtype:kind||type.subtypes[0]||'',props:{status:statuses[0]??'Active'},body:addObjectives(starterBody(type,false),[first])});
      title='';first='';panel='';search='';
      choose(made.id);
    }catch{app.notify('Could not make the quest. Check the campaign folder.','error')}
    finally{saving=false}
  }

  const show=(md:string)=>render(md,{resolve:t=>app.pageByTitle.get(t.toLowerCase()),showSecrets:app.settings.showSecrets!==false,asset:s=>app.asset(s)});
  function follow(e:MouseEvent){
    const a=(e.target as HTMLElement).closest<HTMLAnchorElement>('a.wikilink');
    if(!a)return;
    e.preventDefault();
    const hit=app.pageByTitle.get((a.dataset.title??'').toLowerCase());
    if(hit)app.openPage(hit.id,e);
  }
  const linked=$derived([['Given by',row?.giver],['Where',row?.place]].filter((l):l is [string,string]=>!!l[1]));
  const empty=$derived(!quest.objectives.length);
  const aside=$derived(shows('secrets')||shows('reward')&&!!quest.reward||shows('links')&&(linked.length>0||sessions.length>0));
</script>

{#snippet link(name:string)}
  {@const hit=app.pageByTitle.get(name.toLowerCase())}
  {#if hit}<button class="link" data-preview={hit.id} onclick={e=>app.openPage(hit.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(hit.id))}>{name}</button>
  {:else}<span>{name}</span>{/if}
{/snippet}
{#snippet mark(size:number)}
  <svg class="mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l11 11-11 11L1 12z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 6l6 6-6 6-6-6z" fill="currentColor"/></svg>
{/snippet}

<div class="journal fade-in" class:painted={app.paintings}>
  <header class:page-banner={app.paintings} class:lap={app.paintings}>
    {#if app.paintings}<Painting scope="collection.quest" painting="twilight"/>{/if}
    <h1 class:painted-title={app.paintings}>{type?app.categoryName(type.id):'Quests'}</h1>
    {#if type}
      <button class="btn" onclick={()=>app.go({name:'type',id:type.id})}><Icon name="layers" size={15}/>Board</button>
      {#if rows.length}<button class="btn icon ghost" title="Journal options" aria-label="Journal options" aria-expanded={panel==='customise'} onclick={()=>panel=panel==='customise'?'':'customise'}><Icon name="sliders-horizontal" size={15}/></button>{/if}
      <button class="btn primary" aria-expanded={panel==='new'} onclick={()=>panel=panel==='new'?'':'new'}><Icon name="plus" size={15}/>New quest</button>
    {/if}
  </header>

  <div class="under">
  {#if panel==='customise'}
    <section class="panel options" aria-label="Customise the Quest Journal">
      <label>Group by
        <select class="input" value={settings.by} onchange={e=>save({by:e.currentTarget.value as typeof settings.by})}>
          {#each GROUPINGS as [by,label]}<option value={by}>{label}</option>{/each}
        </select>
      </label>
      <fieldset><legend>Show</legend>
        {#each PARTS as [part,label] (part)}<label><input type="checkbox" checked={shows(part)} onchange={()=>save({hide:shows(part)?[...settings.hide,part]:settings.hide.filter(p=>p!==part)})}/>{label}</label>{/each}
      </fieldset>
      <div class="simple">
        <button class="btn" onclick={()=>save({hide:PARTS.map(([part])=>part)})}>Objectives only</button>
        <button class="btn" onclick={()=>save(readJournal(undefined))}>Reset</button>
        <button class="btn primary" onclick={()=>panel=''}>Done</button>
      </div>
    </section>
  {:else if panel==='new'}
    <form class="panel make" onsubmit={create}>
      <!-- svelte-ignore a11y_autofocus -->
      <label>Quest name<input class="input" autofocus bind:value={title}/></label>
      <label>First objective, if you have one<input class="input" bind:value={first}/></label>
      {#if type?.subtypes.length}<label class="kind">Kind<select class="input" value={kind||type.subtypes[0]} onchange={e=>kind=e.currentTarget.value}>{#each type.subtypes as s (s)}<option>{s}</option>{/each}</select></label>{/if}
      <button class="btn primary" disabled={!title.trim()||saving}>Add quest</button>
    </form>
  {/if}

  {#if !type}
    <p class="blank">This campaign has no category for quests. <button class="link" onclick={()=>app.go({name:'sidebar'})}>Bring it back in Customise sidebar</button> to use the journal.</p>
  {:else if failed}
    <p class="blank">Could not read your quests. <button class="link" onclick={()=>again++}>Try again</button></p>
  {:else if loaded&&!rows.length}
    {#if panel!=='new'}<p class="blank">No quests yet.</p>{/if}
  {:else if loaded}
  <div class="columns">
    <nav aria-label="Quests">
      <input class="input" type="search" aria-label="Find a quest" placeholder="Find a quest" bind:value={search}/>
      <label class="finished"><input type="checkbox" checked={settings.hideDone} onchange={()=>save({hideDone:!settings.hideDone})}/>Hide finished quests</label>
      {#each groups as g (g.label)}
        {@const folded=!!shut['/'+g.label]&&!wanted}
        <div>
          <button class="group" aria-expanded={!folded} onclick={()=>shut['/'+g.label]=!folded}><Icon name={folded?'chevron-right':'chevron-down'} size={15}/><span>{g.label}</span><small>{g.rows.length}</small></button>
          {#each folded?[]:open(g.rows) as {row:r,depth,kids} (r.page.id)}
            <div class="line" style:padding-left={depth*18+'px'}>
              {#if kids}<button class="fold" aria-label={(shut[r.page.id]?'Show':'Hide')+' quests inside '+r.page.title} aria-expanded={!shut[r.page.id]} onclick={()=>shut[r.page.id]=!shut[r.page.id]}><Icon name={shut[r.page.id]?'chevron-right':'chevron-down'} size={13}/></button>
              {:else}<span class="fold"></span>{/if}
              <button class="quest" class:over={closed(r.status)} aria-current={r.page.id===id} onclick={()=>choose(r.page.id)} oncontextmenu={e=>showMenu(e,pageMenu(r.page.id))}>
                <strong>{r.page.title}</strong>{#if shows('next')&&r.next}<small>{r.next}</small>{/if}
              </button>
            </div>
          {/each}
        </div>
      {:else}<p class="quiet">{wanted?'No quest matches that.':'Every quest is finished.'}</p>{/each}
    </nav>

    {#if row}
    <article aria-label={row.page.title}>
      <div class="top">
        <h2>{row.page.title}</h2>
        <button class="btn" onclick={e=>app.openPage(id,e)}><Icon name="file-text" size={15}/>Open note</button>
        {#if app.moduleOn('vtt')}<button class="btn" aria-expanded={preview} onclick={()=>preview=!preview}><Icon name="monitor" size={15}/>{onTv?'On player screen':'Show players'}</button>{/if}
      </div>
      <div class="facts">
        <select class="input" aria-label="Status" value={row.status} disabled={saving} onchange={e=>void setStatus(id,e.currentTarget.value)}>
          {#if !row.status}<option value="">No status</option>{/if}
          {#each statuses as s (s)}<option>{s}</option>{/each}
        </select>
        <span>{kindLabel(row.page.subtype).replace(/s$/,'')}</span>
        {#if parent}<span>Part of <button class="link" onclick={e=>parent.type_id===type.id?choose(parent.id):app.openPage(parent.id,e)}>{parent.title}</button></span>{/if}
      </div>

      {#if preview}
        <section class="preview" aria-label="What the players will see">
          <p><strong>Players will see this.</strong> Objectives still to come and private notes stay with you.</p>
          <div class="sheet"><h3>{row.page.title}</h3><div class="prose">{@html render(page||'No content yet.',{resolve:()=>undefined,showSecrets:false,asset:s=>app.asset(s)})}</div></div>
          <div class="acts">
            {#if onTv}<button class="btn" onclick={()=>{tv.take();preview=false}}>Stop showing</button>
            {:else}<button class="btn primary" onclick={toTv}><Icon name="monitor" size={15}/>Show on player screen</button>{/if}
            <button class="btn" onclick={()=>preview=false}>Close</button>
          </div>
        </section>
      {/if}

      <div class="body" class:wide={!aside}>
        <div class="main-side">
          {#if now}
            <section class="now" aria-label="Current objective">
              {@render mark(30)}
              <div>
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
                <h3 onclick={follow}>{@html show(now.text).replace(/^<p>|<\/p>\s*$/g,'')}</h3>
                {#if now.note}<p class="note">{plain(now.note)}</p>{/if}
                <button class="btn primary" disabled={saving} onclick={()=>done(now)}><Icon name="check" size={15}/>Done</button>
              </div>
            </section>
          {:else if story.length&&!over}
            <section class="now"><div><h3>Every objective is done</h3><button class="btn primary" disabled={saving} onclick={()=>setStatus(id,'Done')}>Finish the quest</button></div></section>
          {/if}

          {#if empty}
            {#if quest.goal}<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events --><section onclick={follow}><h3>Goal</h3><div class="prose">{@html show(quest.goal)}</div></section>{/if}
            {#if quest.leads.length}
              <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
              <section onclick={follow}><h3>Leads</h3><div class="prose">{@html show(quest.leads.map(l=>'- '+l).join('\n'))}</div>
                {#if !over}<button class="btn" disabled={saving} onclick={()=>rewrite(id,b=>addObjectives(b,readQuest(b).leads))}>Use the leads as objectives</button>
                <p class="quiet">This copies them into a checklist. Your leads stay in the note.</p>{/if}
              </section>
            {/if}
            {#if !quest.goal&&!quest.leads.length}<p class="quiet">{over?'This quest has no objectives.':'What should the party do first? Add it below.'}</p>{/if}
          {/if}

          {#if later.length}
            <section><h3>Still to come <small><Icon name="eye-off" size={13}/>only you see these</small></h3>
              {#each later as o (o.line)}<div class="later"><button title="Mark as done" aria-label={'Mark as done: '+plain(o.text)} disabled={saving} onclick={()=>done(o)}></button><span>{plain(o.text)}</span></div>{/each}
            </section>
          {/if}
          {#if !over}
            <form class="add" onsubmit={add}><input class="input" aria-label="Add an objective" placeholder="Add an objective" bind:value={draft}/><button class="btn" disabled={!draft.trim()||saving}>Add</button></form>
          {/if}

          {#if story.length&&(shows('story')||telling)}
            <section class="story"><h3>The story so far</h3>
              {#each shows('story')?story:story.filter(o=>telling===key(o)) as o (o.line)}
                <div class="past"><span class="dot"></span><div>
                  <div class="what"><strong>{plain(o.text)}</strong>
                    <span class="undo"><button class="link" disabled={saving} onclick={()=>undone(o)}>Not done yet</button>{#if telling!==key(o)}<button class="link" onclick={()=>write(o)}>{o.note?'Edit':'What happened?'}</button>{/if}</span>
                    {#if o.session}<small>{@render link(o.session)}</small>{/if}
                  </div>
                  {#if telling===key(o)}
                    <textarea class="input" rows="2" aria-label="What happened" placeholder="What happened? You can leave this empty." bind:this={box} bind:value={told}
                      onblur={()=>keep(o)} onkeydown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();void keep(o)}if(e.key==='Escape')telling=''}}></textarea>
                  {:else if o.note}<p class="note">{plain(o.note)}</p>{/if}
                </div></div>
              {/each}
            </section>
          {/if}
        </div>

        {#if aside}
        <aside>
          {#if shows('secrets')}
            <section class="secret"><h3><Icon name="eye-off" size={14}/>Only you</h3>
              <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
              {#each secrets as c (c.start)}<div class="prose" onclick={follow}>{@html show(c.body.split('\n').slice(1).map(l=>l.replace(/^>\s?/,'')).join('\n'))}</div>{/each}
              {#if app.settings.showSecrets===false}<p class="quiet">Secrets are hidden at the moment.</p>
              {:else if secret!==undefined}
                <form onsubmit={hide}><!-- svelte-ignore a11y_autofocus --><textarea class="input" rows="3" autofocus aria-label="Private note" bind:value={secret}></textarea><button class="btn small primary" disabled={saving}>Save</button><button class="btn small" type="button" onclick={()=>secret=undefined}>Cancel</button></form>
              {:else}<button class="link" onclick={()=>secret=''}>Add a private note</button>{/if}
            </section>
          {/if}
          <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
          {#if shows('reward')&&quest.reward}<section onclick={follow}><h3>Reward</h3><div class="prose">{@html show(quest.reward)}</div></section>{/if}
          {#if shows('links')&&(linked.length||sessions.length)}
            <section class="links"><h3>Linked notes</h3>
              {#each linked as [label,name] (label)}<div><small>{label}</small>{@render link(name)}</div>{/each}
              {#if sessions.length}<div><small>Sessions</small>{#each sessions as s (s.id)}{@render link(s.title)}{/each}</div>{/if}
            </section>
          {/if}
        </aside>
        {/if}
      </div>
    </article>
    {/if}
  </div>
  {/if}
  </div>
</div>

<style>
  .journal{container-type:inline-size;max-width:1320px;margin:0 auto;padding:28px clamp(18px,3%,44px) 60px;color:var(--ink);font-size:15px;line-height:1.5}
  header{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:20px}
  h1{flex:1 1 220px;margin:0;font:500 36px/1.1 var(--font-display);color:var(--h1)}
  h2,h3,legend{font-family:var(--font-display);font-weight:600;margin:0;color:var(--ink);line-height:1.2;border:0}
  h3{font-size:19px;margin-bottom:8px}
  p{margin:0}
  small{font-size:13px;color:var(--ink-2)}
  .quiet{font-size:13px;color:var(--ink-2)}
  .link{color:var(--accent);text-align:left;font-size:14px}
  .link:hover{text-decoration:underline}
  input[type=checkbox]{width:16px;height:16px;margin:0;accent-color:var(--accent)}
  .panel,article{background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .panel{padding:18px 20px;margin-bottom:22px}
  .options{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px}
  fieldset{display:flex;flex-wrap:wrap;align-items:center;gap:2px 12px;border:0;margin:0;padding:0;min-width:0}
  legend{float:left;font-size:16px;padding:5px 0;margin-right:10px}
  .options label,.finished{display:flex;align-items:center;gap:9px;min-height:32px;font-size:14px;cursor:pointer}
  .simple{display:flex;flex-wrap:wrap;gap:8px;align-content:flex-start}
  .make{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}
  .make label{flex:2 1 210px;font-size:13px;color:var(--ink-2)}
  .make .kind{flex:1 1 120px}
  .make .btn{height:34px}
  .blank{padding:50px 20px;text-align:center;color:var(--ink-2)}
  .columns{display:grid;grid-template-columns:minmax(230px,320px) minmax(0,1fr);gap:28px;align-items:start}
  nav{display:grid;gap:8px;min-width:0}
  .group{display:flex;align-items:center;gap:6px;width:100%;min-height:34px;text-align:left;color:var(--accent)}
  .group span{flex:1;font:600 18px/1.2 var(--font-display);color:var(--ink)}
  .line{display:flex;align-items:flex-start}
  .fold{flex:none;width:22px;height:36px;display:grid;place-items:center;color:var(--ink-2)}
  .quest{flex:1;min-width:0;padding:7px 10px;text-align:left;border-radius:var(--radius);overflow-wrap:anywhere}
  .quest strong,.quest small{display:block;line-height:1.35}
  .quest strong{font-weight:500}
  .quest:hover{background:color-mix(in srgb,var(--ink) 6%,transparent)}
  .quest[aria-current=true]{background:var(--accent-soft)}
  .over strong{color:var(--ink-2)}
  article{padding:26px 28px 30px;min-width:0}
  .top{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start}
  .top h2{flex:1 1 260px;font-size:33px;font-weight:500;line-height:1.12;overflow-wrap:anywhere}
  .facts{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;margin:12px 0 22px;font-size:14px;color:var(--ink-2)}
  .facts select{width:auto;height:32px;padding:0 8px}
  .preview{margin-bottom:24px;padding:16px 18px;border:1px dashed var(--line-strong);border-radius:var(--radius)}
  .sheet{margin:12px 0;padding:18px 22px;background:var(--bg-note);border-radius:var(--radius);max-height:340px;overflow:auto}
  .sheet h3{font-size:26px}
  .acts{display:flex;gap:8px}
  .body{display:grid;grid-template-columns:minmax(0,1fr) minmax(170px,230px);gap:28px;align-items:start}
  .body.wide{grid-template-columns:minmax(0,1fr)}
  .main-side,aside{display:grid;gap:24px;min-width:0}
  .now{display:flex;gap:14px;padding:18px;background:var(--accent-soft);border-radius:var(--radius)}
  .now>div{flex:1;min-width:0}
  .now h3{font-size:24px;margin:0 0 12px;overflow-wrap:anywhere}
  .mark{flex:none;color:var(--accent)}
  .note{white-space:pre-line;font-size:14px;color:var(--ink-2);overflow-wrap:anywhere}
  .now .note{margin-bottom:12px}
  h3 small{display:inline-flex;align-items:center;gap:5px;margin-left:6px;font:400 13px var(--font-ui)}
  .later{display:flex;gap:10px;padding:3px 0;overflow-wrap:anywhere}
  .later button{flex:none;width:22px;height:22px;display:grid;place-items:center}
  .later button::before{content:'';width:9px;height:9px;border:1.5px solid var(--ink-2);transform:rotate(45deg)}
  .later button:hover::before{background:var(--accent);border-color:var(--accent)}
  .add{display:flex;gap:8px}
  .add .btn{height:34px}
  .past{display:flex;gap:12px;padding:7px 0;color:var(--ink-2)}
  .past>div{flex:1;min-width:0}
  .dot{flex:none;width:9px;height:9px;margin:8px 3px 0;background:var(--ink-2);transform:rotate(45deg)}
  .what{display:flex;flex-wrap:wrap;gap:2px 12px;align-items:baseline}
  .what strong{flex:1 1 200px;font:500 17.5px/1.35 var(--font-display);overflow-wrap:anywhere}
  .undo{display:flex;gap:12px;opacity:0}
  .past:hover .undo,.past:focus-within .undo{opacity:1}
  @media(hover:none){.undo{opacity:1}}
  .past textarea{margin-top:6px;font-size:14px}
  .secret{padding:13px 15px;background:var(--bg-input);border:1px dashed var(--line-strong);border-radius:var(--radius)}
  aside h3{font-size:17px;display:flex;align-items:center;gap:7px;margin-bottom:4px}
  .secret form{display:flex;flex-wrap:wrap;gap:6px}
  .links>div{margin-top:8px;display:grid;justify-items:start}
  .prose{font-size:14px;line-height:1.55;overflow-wrap:anywhere}
  .sheet .prose{font-size:16px}
  .prose :global(p:first-child),.prose :global(ul:first-child){margin-top:0}
  .prose :global(p:last-child),.prose :global(ul:last-child){margin-bottom:0}
  /* On a painting, the list and the quest are both cards that reach up into it. */
  .painted{--side:max(clamp(14px,2.4cqw,40px),calc(50cqw - 620px));max-width:none;padding:0 0 60px}
  .painted header{align-items:flex-end}
  .painted .under{padding:0 var(--side)}
  .painted :is(nav,.blank){background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--paper-shadow)}
  .painted nav{padding:14px}
  .painted .columns{gap:16px}
  @container(max-width:900px){.body{grid-template-columns:minmax(0,1fr)}}
  @container(max-width:680px){.columns{grid-template-columns:minmax(0,1fr)}article{padding:18px}.top h2{font-size:27px}}
</style>
