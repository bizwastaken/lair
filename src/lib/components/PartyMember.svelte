<script lang="ts">
  import {movable} from '../floating.svelte';
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {linkTitle,extractLinks} from '../links';
  import {personalGoals} from '../partyGoals';
  import {describeRelation} from '../connections';
  import {sameEntry,type Entry,type Thread} from '../party';
  import type {Page,PageSummary,Relation} from '../types';
  import Painting from './Painting.svelte';
  import Icon from './Icon.svelte';
  import PartyEntry from './PartyEntry.svelte';

  let {restore,member,goals,quests,kinds,busy,save}:{
    restore:import('svelte').Snippet<[string]>;member:PageSummary;goals:Thread[];quests:PageSummary[];kinds:Map<string,string>;
    busy:boolean;
    save:(goals:Thread[])=>Promise<boolean>;
  }=$props();
  let note=$state.raw<Page|null>(null);
  let relations=$state.raw<Relation[]>([]);
  let linked=$state.raw<PageSummary[]>([]);
  let failed=$state(false);
  let broken=$state('');
  let editing=$state<number|null>(null);
  let retry=$state(0);
  $effect(()=>{
    void app.relationVersion;
    void app.pages;
    void retry;
    const id=member.id;
    let current=true;
    Promise.all([app.readNote(id),api.listRelations(id),api.backlinks(id)]).then(([n,r,refs])=>{
      if(!current)return;
      note=n;relations=r;linked=refs;failed=!n;
    }).catch(()=>{if(current)failed=true});
    return ()=>{current=false};
  });

  const fields=$derived(note?.props??{});
  const fact=(key:string)=>linkTitle(String(fields[key]??'').trim());
  const identity=$derived([fact('ancestry'),fact('role')||fact('calling')||fact('class')].filter(Boolean).join(' · '));
  // The same facts for everyone, never the note's own description: that can be about anything.
  const details=$derived([
    fact('level')&&'Level '+fact('level'),
    fact('age')&&'Age '+fact('age'),
    fact('pronouns'),
    (fact('played_by')||fact('player'))&&'Played by '+(fact('played_by')||fact('player')),
  ].filter(Boolean).join(' · '));
  const where=$derived(fact('location'));
  const place=$derived(app.pageByTitle.get(where.toLowerCase()));
  const initials=$derived(member.title.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase());
  const name=(entry:Entry)=>(entry.note&&app.pageById.get(entry.note)?.title)||entry.name;
  const open=$derived(goals.filter(g=>!g.done));
  const story=$derived(personalGoals(note));
  const ties=$derived.by(()=>{
    const result=new Map<string,string>();
    for(const r of relations){
      const other=app.pageById.get(r.a===member.id?r.b:r.a);
      if(other)result.set(other.id,describeRelation(r,'character',kinds.get(other.type_id)??other.type_id,r.b===member.id).text);
    }
    for(const [field,label] of [['bonds','Bond'],['allies','Ally'],['faction','Faction']]){
      for(const title of extractLinks('',fields[field])){
        const p=app.pageByTitle.get(title);
        if(p&&!result.has(p.id))result.set(p.id,label);
      }
    }
    return [...result].flatMap(([id,label])=>{
      const p=app.pageById.get(id);
      return p&&p.id!==member.id?[{p,label}]:[];
    });
  });
  const personal=$derived.by(()=>{
    const titles=new Set(extractLinks(note?.body??'',fields));
    const incoming=new Set(linked.map(p=>p.id));
    return quests.filter(q=>q.subtype==='Personal'&&(incoming.has(q.id)||titles.has(q.title.toLowerCase()))&&!goals.some(g=>g.note===q.id));
  });
  let journal:HTMLDialogElement;
  let tab=$state<'objectives'|'story'|null>(null);
  let issue=$state('');
  const active=$derived(goals.findIndex(g=>!g.done));
  const completed=$derived(goals.length-open.length);

  function show(view:'objectives'|'story',add=false){
    tab=view;
    editing=add?-1:null;
    issue='';
    journal.showModal();
  }
  function beside(id:string){
    journal.close();
    app.openSplit(id);
  }
  async function update(next:Thread[]){
    issue='';
    const saved=await save(next);
    if(!saved)issue='Could not save. Check the campaign folder and try again.';
    return saved;
  }
  function toggle(index:number){
    void update(goals.map((g,i)=>i===index?{...g,done:!g.done}:g));
  }
  async function submit(entry:Entry){
    const i=editing;
    if(i===null)return;
    if(goals.some((g,j)=>j!==i&&sameEntry(g,entry))){
      issue='This objective is already in the journal.';
      return;
    }
    const next=goals.slice();
    next[i<0?next.length:i]={...entry,done:goals[i]?.done??false};
    if(await update(next))editing=null;
  }
</script>

{#snippet mark(index:number)}
  {@const g=goals[index]}
  <button class="mark" role="checkbox" aria-checked={g.done} aria-label={(g.done?'Reopen ':'Complete ')+name(g)}
    title={g.done?'Reopen objective':'Complete objective'} disabled={busy||editing!==null} onclick={()=>toggle(index)}>
    <span>{#if g.done}<Icon name="check" size={12}/>{/if}</span>
  </button>
{/snippet}

{#snippet task(g:Thread,i:number)}
  {#if editing===i}
    <PartyEntry label="Objective or thread" initial={g} choices={quests} save={submit} cancel={()=>{editing=null;issue=''}} {busy}/>
  {:else}
    <div class="task" class:done={g.done}>
      {@render mark(i)}
      {#if g.note && app.pageById.has(g.note)}
        <button class="text" onclick={()=>beside(g.note!)}><Icon name="message-square" size={15}/>{name(g)}</button>
      {:else}<span class="text">{g.name}</span>{/if}
      <button class="tool" title="Edit objective" disabled={editing!==null||busy} onclick={()=>{issue='';editing=i}}><Icon name="pencil" size={14}/></button>
      <button class="tool" title="Remove objective" disabled={editing!==null||busy} onclick={()=>update(goals.filter((_,j)=>i!==j))}><Icon name="trash-2" size={14}/></button>
    </div>
  {/if}
{/snippet}

<article>
  <div class="profile">
    <button class="portrait" title={'Open '+member.title} onclick={e=>app.openPage(member.id,e)}>
      {#if member.banner && broken!==member.banner}<img onerror={()=>broken=member.banner} src={app.asset(member.banner)} alt={member.title}/>
      {:else}<span>{initials}</span>{/if}
    </button>
    <div class="bio">
      <div class="line">
        <button class="name" onclick={e=>app.openPage(member.id,e)}>{member.title}</button>
        <button class="beside" title="Open member beside party" onclick={()=>app.openSplit(member.id)}><Icon name="columns-2" size={15}/></button>
      </div>
      {#if identity || where}
        <div class="byline">
          {#if identity}<span>{identity}</span>{/if}
          {#if where}
            {#if place}<button data-preview={place.id} onclick={()=>app.openSplit(place!.id)}><Icon name="map-pin" size={13}/>{place.title}</button>
            {:else}<span><Icon name="map-pin" size={13}/>{where}</span>{/if}
          {/if}
        </div>
      {/if}
      {#if details}<p>{details}</p>{/if}
      {#if active!==-1}
        <div class="goal">
          {@render mark(active)}
          <button title={name(goals[active])} onclick={()=>show('objectives')}><span>{name(goals[active])}</span></button>
          {#if open.length>1}<button class="more" onclick={()=>show('objectives')}>+{open.length-1}</button>{/if}
        </div>
      {:else if story.length||personal.length}
        {@const view=story.length?'story':'objectives'}
        {@const first=story[0]??personal[0].title}
        {@const more=(story.length||personal.length)-1}
        <div class="goal hint">
          <button class="source" title={first} onclick={()=>show(view)}>
            <Icon name={story.length?'feather':'scroll-text'} size={14}/><span>{first}</span>
          </button>
          {#if more}<button class="more" aria-label={more+' more for '+member.title} onclick={()=>show(view)}>+{more}</button>{/if}
        </div>
      {/if}
      {#if failed}<button onclick={()=>retry++}>Couldn’t load details. Retry</button>{/if}
      <div class="actions">
        <button aria-haspopup="dialog" onclick={()=>show('objectives',!goals.length&&!personal.length)}>
          <Icon name="flag" size={13}/>{goals.length||personal.length?'Objectives':'Add objective'}
        </button>
        <button aria-haspopup="dialog" onclick={()=>show('story')}><Icon name="book-open" size={14}/>Background</button>
        {#if !tab}{@render restore(member.id)}{/if}
      </div>
    </div>
  </div>
</article>

<dialog use:movable bind:this={journal} aria-label={member.title+' journal'} onclose={()=>{if(!journal.open){tab=null;editing=null;issue=''}}}
  onkeydown={e=>e.stopPropagation()} onclick={e=>{if(e.target===journal&&editing===null)journal.close()}}>
  {#if tab}
    <div class="paper">
      <header>
        {#if app.paintings}<Painting painting="departure"/>{/if}
        <div>
          <h2>{member.title}</h2>
          {#if identity}<div class="identity">{identity}</div>{/if}
        </div>
        <button class="close" aria-label="Close journal" onclick={()=>journal.close()}><Icon name="x" size={18}/></button>
      </header>
      <nav aria-label="Character journal">
        <button aria-pressed={tab==='objectives'} onclick={()=>tab='objectives'}><Icon name="flag" size={15}/>Objectives</button>
        <button aria-pressed={tab==='story'} disabled={editing!==null} onclick={()=>tab='story'}><Icon name="book-open" size={16}/>Background</button>
      </nav>
      {#if tab==='objectives'}
        <section>
          <div class="line">
            <h3>Personal objectives</h3>
            {#if editing===null}
              {@render restore(member.id)}
              <button class="add" disabled={busy} onclick={()=>{issue='';editing=-1}}><Icon name="plus" size={15}/>Add objective</button>
            {/if}
          </div>
          {#if editing===-1}
            <PartyEntry label="Objective or thread" choices={quests} save={submit} cancel={()=>{editing=null;issue=''}} {busy}/>
          {/if}
          {#if issue}<p role="alert">{issue}</p>{/if}
          {#each goals as g,i}
            {#if !g.done}{@render task(g,i)}{/if}
          {/each}
          {#if !open.length && editing===null}
            <p>{completed?'All objectives completed.':'No active objectives.'}</p>
          {/if}
          {#if personal.length}
            <h4>Linked personal threads</h4>
            {#each personal as q (q.id)}
              <div class="reference">
                <button onclick={()=>beside(q.id)}><Icon name="message-square" size={16}/>{q.title}</button>
                <button class="track" disabled={busy||editing!==null} onclick={()=>update([...goals,{name:q.title,note:q.id,done:false}])}><Icon name="plus" size={14}/>Track</button>
              </div>
            {/each}
          {/if}
          {#if completed}
            <h4>Completed · {completed}</h4>
            {#each goals as g,i}
              {#if g.done}{@render task(g,i)}{/if}
            {/each}
          {/if}
        </section>
      {:else}
        <section>
          {#if story.length}
            <h3>Goals</h3>
            {#each story as goal}<p class="excerpt">{goal}</p>{/each}
          {:else if member.summary}
            <p class="excerpt">{member.summary}</p>
          {/if}
          <h3>Relationships</h3>
          {#each ties as tie (tie.p.id)}
            <div class="reference">
              <button onclick={()=>beside(tie.p.id)}>{tie.p.title}</button><small>{tie.label}</small>
            </div>
          {:else}
            <button class="empty" onclick={()=>beside(member.id)}>Open character to add connections <Icon name="columns-2" size={14}/></button>
          {/each}
        </section>
      {/if}
      <footer>
        <button onclick={()=>beside(member.id)}>Character note <Icon name="columns-2" size={15}/></button>
      </footer>
    </div>
  {/if}
</dialog>

<style>
  article{border-bottom:1px solid var(--line-strong);padding:17px 0;overflow-wrap:anywhere;container-type:inline-size}
  .profile{display:grid;grid-template-columns:clamp(86px,17%,118px) minmax(0,1fr);gap:18px}
  .portrait{align-self:start;width:100%;aspect-ratio:4/5;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;overflow:hidden;color:var(--on-art);background:linear-gradient(150deg,#603522,#36251b);border:1px solid var(--line-strong);outline:1px solid var(--brass);outline-offset:-5px;box-shadow:var(--paper-shadow);font:600 27px var(--font-display)}
  img{width:100%;height:100%;min-height:0;object-fit:cover;object-position:50% 30%}
  .bio{display:flex;flex-direction:column;gap:6px}
  button,.line,.byline,.byline span,.actions{display:flex;gap:6px;align-items:center}
  button{color:var(--accent);text-align:left;font:500 13px var(--font-ui)}
  button:hover{text-decoration:underline}
  .name{font:600 23px/1.15 var(--font-display);color:var(--ink)}
  .beside{padding:4px}
  .line{justify-content:space-between;flex-wrap:wrap}
  .byline,.actions{flex-wrap:wrap;gap:6px 16px}
  .byline{color:var(--ink-2);font-size:13px}
  p{font:15px/1.38 var(--font-ui);margin:2px 0;display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;-webkit-line-clamp:2;line-clamp:2}
  .goal,.mark span,.task,.reference,header,nav,footer{display:flex;align-items:center}
  .goal{gap:5px;margin-left:-4px}
  .source,.goal button:not(.mark,.more){font:italic 16px/1.3 var(--font-display);color:var(--ink-2);min-width:0}
  .source :global(svg),.task :global(svg),.reference :global(svg){flex:none;color:var(--accent)}
  .source span,.goal button:not(.mark) span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .hint{margin-left:0}
  .more{flex:none;white-space:nowrap}
  .actions{padding-top:4px;margin-top:auto}
  .actions button{font-size:12px;padding:2px 0}
  .mark{padding:4px}
  .mark span{justify-content:center;width:16px;height:16px;border:1px solid var(--accent);border-radius:50%}
  .mark:hover span{box-shadow:inset 0 0 0 3px var(--bg-raised);background:var(--accent)}
  .mark[aria-checked=true] span{background:var(--accent);color:var(--bg-raised);box-shadow:none}
  .mark span :global(svg){color:inherit}
  dialog{--journal-top:clamp(4dvh,calc(36dvh - 190px),20dvh);color:var(--ink);background:var(--bg-raised);width:min(580px,94vw);max-height:none;padding:0;margin:var(--journal-top) auto auto;border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow);font:14px/1.5 var(--font-ui);overflow-wrap:anywhere}
  dialog::backdrop{background:rgb(20 12 7 / .48)}
  .paper{display:flex;flex-direction:column;max-height:calc(95dvh - var(--journal-top));--pad:clamp(14px,4vw,26px)}
  header{isolation:isolate;position:relative;background:var(--binding);color:var(--on-art);padding:22px var(--pad);gap:14px;justify-content:space-between}
  h2,h3,h4{font:600 30px/1.2 var(--font-display);margin:0}
  .identity{font-size:13px;margin-top:3px}
  .close{padding:6px;color:inherit;background:rgb(20 12 7 / .5);border:1px solid #fff6;border-radius:3px}
  .close:hover{background:#22150f}
  nav,footer{padding:0 var(--pad);gap:clamp(10px,4vw,24px);background:var(--bg-note)}
  nav{border-bottom:1px solid var(--line-strong)}
  nav button{min-height:44px;font-size:14px;color:var(--ink-2);border-bottom:2px solid transparent}
  nav button:hover{text-decoration:none;color:var(--accent)}
  nav [aria-pressed=true]{color:var(--accent);border-color:currentColor;font-weight:600}
  section{overflow:auto;overscroll-behavior:contain;padding:22px var(--pad) 24px;min-height:0}
  .line{gap:10px}
  h3{font-size:21px;margin-right:auto}
  h4{font:600 11px var(--font-ui);color:var(--ink-2);letter-spacing:.095em;text-transform:uppercase;margin:24px 0 3px}
  dialog p{display:block;margin:10px 0 0;color:var(--ink-2)}
  .excerpt{font:italic 18px/1.5 var(--font-display);margin:8px 0 0}
  .excerpt+h3{margin-top:22px}
  .task,.reference{border-bottom:1px solid var(--line);padding:8px 0;gap:5px;min-height:46px}
  .task:last-child,.reference:last-child{border:0}
  .task .tool :global(svg){color:inherit}
  .task .mark{margin-left:-4px}
  .task .text,.reference button:first-child{font:500 15px/1.45 var(--font-ui);flex:1;min-width:0}
  .task.done .text{text-decoration:line-through;color:var(--ink-2)}
  .tool{padding:6px;color:var(--ink-2)}
  .tool:hover{color:var(--accent);background:var(--bg-note)}
  .reference small{max-width:45%;text-align:right}
  .track,.add{white-space:nowrap;padding:4px 0}
  .empty{margin-top:12px}
  footer{border-top:1px solid var(--line-strong);flex-wrap:wrap;gap:6px 12px;padding-block:13px}
  small{font:13px var(--font-ui);color:var(--ink-2)}
  footer button{margin-left:auto}
  button:disabled{opacity:.55}
  @container(max-width:430px){
    .profile{grid-template-columns:64px minmax(0,1fr);gap:11px}
    .name{font-size:19px}
    .portrait{font-size:20px}
    p{font-size:14px}
    .actions{gap:5px 10px}
  }
</style>
