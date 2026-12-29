<script lang="ts">
  import {onDestroy} from 'svelte';
  import {app} from '../store.svelte';
  import { beforeClosing } from '../unsaved';
  import {personalGoal} from '../partyGoals';
  import {emptyParty,type PartyDesk} from '../party';
  import {cardTypeIds} from '../seed';
  import {isPartyMember} from '../noteFolders';
  import {catalogFor,tableKey,type Edits} from '../tools/tableLibrary';
  import {generate} from '../tools/rollTables';
  import {read} from '../tools/readTable';
  import {roll} from '../tools/dice';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import Icon from './Icon.svelte';
  import Painting from './Painting.svelte';
  import Scratchpad from './Scratchpad.svelte';
  import NotepadGrid from './NotepadGrid.svelte';
  import NotepadWriting from './NotepadWriting.svelte';
  import {LAYOUT_KEY,PAD_KEY as key,readLayout,type Pad} from '../notepad';

  const defaults=['General/NPC Names','General/Personality Traits','Details/Encounter/Twists','General/Random Event','Details/Event/Complications','Generators/Rumour'];
  const labels=['NPC names','Personality traits','Encounter twists','Event','Complication','Rumour'];
  const world=app.worldPath;
  const pad=$state<Pad>($state.snapshot(app.settings[key] as Pad)??{tasks:[],time:'',results:[],choices:[]});
  pad.texts??={};
  let editing=$state(false);
  let writing=$state<Scratchpad>();
  const shown=$derived(readLayout(app.settings[LAYOUT_KEY],pad).items);
  const onPage=$derived(shown.some(p=>p.id==='main'));
  const pads=$derived(app.pages.filter(p=>p.type_id==='notepad').sort((a,b)=>b.updated-a.updated));
  const party=$derived((app.settings.partyDeskV1 as PartyDesk|undefined)??emptyParty());
  const people=$derived(cardTypeIds(app.types).get('character')??'character');
  const members=$derived(app.pages.filter(p=>p.type_id===people&&isPartyMember(p.subtype)).sort((a,b)=>a.title.localeCompare(b.title)));
  let stories=$state.raw<Record<string,string>>({});
  $effect(()=>{
    let active=true;
    Promise.all(members.map(async m=>{
      const note=await app.readNote(m.id).catch(()=>null);
      return [m.id,personalGoal(note)] as const;
    })).then(pairs=>{if(active)stories=Object.fromEntries(pairs)});
    return ()=>{active=false};
  });
  const catalog=$derived(catalogFor(app.pages,app.settings[tableKey] as Edits));
  let task=$state(''),target=$state(''),goal=$state('');
  let pending=$state<boolean[]>([]);
  let timer:ReturnType<typeof setTimeout>|undefined;
  let disposed=false;

  function persist(){
    clearTimeout(timer);timer=undefined;
    if(app.worldPath!==world)return;
    return app.setSetting(key,$state.snapshot(pad)).catch(()=>app.notify('Could not save the notepad.','error'));
  }
  function changed(){clearTimeout(timer);timer=setTimeout(persist,250)}
  const leave=()=>{if(timer)return persist()};
  onDestroy(beforeClosing(leave));
  function keep(i:number){
    writing?.add(title(i)+': '+pad.results[i].replace(/\s+/g,' ').trim());
    app.notify('Added to your writing.');
  }
  onDestroy(()=>{disposed=true;if(timer)persist()});

  function addTask(){
    if(!task.trim())return;
    pad.tasks.push({id:crypto.randomUUID(),text:task.trim(),done:false});
    task='';persist();
  }
  async function addGoal(){
    if(!target||!goal.trim())return;
    const previous=party;
    const objectives={...party.objectives,[target]:[...(party.objectives[target]??[]),{name:goal.trim(),done:false}]};
    try{
      await app.setSetting('partyDeskV1',$state.snapshot({...party,objectives}));
      target=goal='';
    }catch{
      if(world===app.worldPath){app.settings.partyDeskV1=previous;app.notify('Could not save the objective.','error')}
    }
  }
  function source(i:number){
    return catalog.find(s=>s.key===pad.choices[i])??catalog.find(s=>s.folder+'/'+s.name===defaults[i]);
  }
  function title(i:number){return pad.choices[i]?source(i)?.name??labels[i]:labels[i]}
  async function draw(i:number){
    const entry=source(i);
    if(!entry||pending[i])return;
    pending[i]=true;
    try{
      const [table]=await read(entry);
      if(!table)throw Error();
      const hit=await generate(entry,table,catalog,read,roll);
      if(disposed||world!==app.worldPath)return;
      pad.results[i]=hit.text.replace(/\*\*/g,'');
      app.sidekick.history=[hit,...app.sidekick.history].slice(0,30);
      persist();
    }catch{if(!disposed)app.notify('Check '+title(i)+' in Roll Tables.','error')}
    finally{pending[i]=false}
  }
</script>

{#snippet dice(i:number)}
  <button class="roll" title={'Roll '+title(i)} aria-label={'Roll '+title(i)}
    disabled={pending[i]||!source(i)} onclick={()=>draw(i)}><Icon name="dices" size={16}/></button>
{/snippet}

{#snippet add(i:number)}
  {#if onPage&&pad.results[i]}<button class="keep" title="Add this to the end of your writing" onclick={()=>keep(i)}>Add to my writing</button>{/if}
{/snippet}
{#snippet part(id:string,name:string)}
  {#if id==='main'}
    {#if shown.length>1}<h2>Notes</h2>{/if}
    <Scratchpad standalone tall={shown.length===1} bind:this={writing}/>
  {:else if id==='rolls'}
    <div class="prompts">
      {#each [0,1,2] as i}
        <article>
          <header>
            <select aria-label={'Table for '+labels[i]} value={source(i)?.key} disabled={pending[i]}
              onchange={e=>{pad.choices[i]=e.currentTarget.value;pad.results[i]='';persist()}}>
              {#each catalog as s (s.key)}
                <option value={s.key}>{s.folder+'/'+s.name===defaults[i]?labels[i]:s.name}</option>
              {/each}
            </select>
            {@render dice(i)}
          </header>
          <div aria-live="polite" class:empty={!pad.results[i]}>{pad.results[i]||'—'}</div>
          {@render add(i)}
        </article>
      {/each}
    </div>
  {:else}
    <h2>{name}</h2>
    {#if id==='todo'}
      {#each pad.tasks as t (t.id)}
        <div class="task" class:done={t.done}>
          <input type="checkbox" aria-label={'Complete '+t.text} checked={t.done} onchange={e=>{t.done=e.currentTarget.checked;persist()}}/>
          <input class="write" aria-label="Task" bind:value={t.text} oninput={changed} onblur={persist}/>
          <button class="roll" title="Remove task" onclick={()=>{pad.tasks=pad.tasks.filter(row=>row.id!==t.id);persist()}}><Icon name="x" size={14}/></button>
        </div>
      {/each}
      <form onsubmit={e=>{e.preventDefault();addTask()}}>
        <input class="write" aria-label="New task" placeholder="Add a task…" bind:value={task}/>
        <button class="btn small ghost" disabled={!task.trim()}><Icon name="plus" size={14}/>Add task</button>
      </form>
    {:else if id==='events'}
      {#each [3,4,5] as i}
        <div class="event">
          <strong>{labels[i]}</strong>{@render dice(i)}
          <span aria-live="polite" class:empty={!pad.results[i]}>{pad.results[i]||'—'}</span>{@render add(i)}
        </div>
      {/each}
    {:else if id==='goals'}
      {#each members as member (member.id)}
        {@const goals=(party.objectives[member.id]??[]).filter(g=>!g.done)}
        <div class="member">
          <button class="link" onclick={e=>app.openPage(member.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(member.id))}>{member.title}</button>
          <span>{[...new Set([...goals.map(g=>(g.note&&app.pageById.get(g.note)?.title)||g.name),stories[member.id]].filter(Boolean))].join(' · ')}</span>
          <button class="roll" aria-label={'Add objective for '+member.title} title="Add objective" onclick={()=>{target=member.id;goal=''}}><Icon name="plus" size={15}/></button>
        </div>
        {#if target===member.id}
          <form onsubmit={e=>{e.preventDefault();void addGoal()}}>
            <input class="write" aria-label="New personal objective" placeholder="What do they want?" bind:value={goal}/>
            <button class="btn small ghost" type="button" onclick={()=>target=''}>Cancel</button>
            <button class="btn small" disabled={!goal.trim()}>Add objective</button>
          </form>
        {/if}
      {:else}
        <button class="link" onclick={()=>app.go({name:'type',id:people,subtype:'Party member'})}>Open Party to add characters</button>
      {/each}
    {:else if id==='time'}
      <NotepadWriting label={name} placeholder="Deadlines, arrivals and events to keep in mind…" bind:value={pad.time} oninput={changed} onleave={leave}/>
    {:else}
      <NotepadWriting label={name} bind:value={()=>pad.texts?.[id]??'',text=>{pad.texts={...pad.texts,[id]:text}}} oninput={changed} onleave={leave}/>
    {/if}
  {/if}
{/snippet}

<section class="notepad" class:painted={app.paintings}>
  <div class="top" class:page-banner={app.paintings} class:lap={app.paintings}>
    {#if app.paintings}<Painting scope="notepad" painting="empire-arcadia"/>{/if}
    <h1 class:painted-title={app.paintings}>Notepad</h1>
    {#if !editing}<button class="custom" aria-pressed={editing} title="Choose and arrange the sections on this page" onclick={()=>editing=!editing}><Icon name="sliders-horizontal" size={15}/>Customise</button>{/if}
  </div>
  <div class="under">
  <NotepadGrid {part} {pad} bind:editing/>
  {#if pads.length&&!editing}
    <div class="list">
      <h2>Saved notes</h2>
      {#each pads as p (p.id)}
        <button onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}><Icon name="feather" size={15}/><span>{p.title}</span><small>{p.subtype}</small><Icon name="chevron-right" size={14}/></button>
      {/each}
    </div>
  {/if}
  </div>
</section>

<style>
  .notepad{container-type:inline-size;margin:auto;max-width:1290px;padding:24px clamp(18px,4%,56px) 54px;font:15px/1.55 var(--font-ui);color:var(--ink)}
  h1,h2{font:600 24px/1.1 var(--font-display);color:var(--h1);margin:0}
  h2{padding-bottom:6px;border-bottom:1px solid var(--line-strong);margin-bottom:9px}
  h1{flex:1;font-size:33px}
  .notepad:not(.painted) .top{display:flex;align-items:flex-end;gap:12px;padding-bottom:6px;margin-bottom:20px;border-bottom:3px double var(--line-strong)}
  .custom{display:flex;align-items:center;gap:7px;height:34px;padding:0 12px;font-size:13px;font-weight:500;color:var(--ink-2);border-radius:var(--radius-sm)}
  .custom :global(svg){color:var(--accent)}
  .custom:hover,.custom[aria-pressed=true]{color:var(--ink);background:var(--accent-soft)}
  .keep{color:var(--accent);font-size:12.5px;text-align:left}
  .keep:hover{text-decoration:underline}
  article .keep{display:block;margin-top:6px}
  .event .keep{flex:none;margin-left:auto}
  .list{margin-top:34px}
  .list button{display:flex;align-items:center;gap:8px;width:100%;padding:11px 4px;color:var(--accent);text-align:left;border-bottom:1px solid var(--line)}
  .list button:hover{background:var(--bg-embed)}
  .list span{flex:1;overflow-wrap:anywhere;color:var(--ink);font:600 18px var(--font-display)}
  .list small{color:var(--ink-2);font-size:12px}
  .prompts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  article{padding:8px 12px 14px;min-height:84px;background:var(--bg-raised);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:var(--radius-sm);font-size:14px;overflow-wrap:anywhere;white-space:pre-line}
  header,form,.task,.member,.event{display:flex;align-items:center;gap:8px}
  header{margin-bottom:5px}
  select{min-width:0;flex:1;background:var(--bg-raised);color:var(--accent);border:0;font:650 11px var(--font-ui);text-transform:uppercase;letter-spacing:.065em;cursor:pointer;text-overflow:ellipsis}
  .roll{width:28px;height:28px;flex:none;display:grid;place-items:center;color:var(--accent);border-radius:var(--radius-sm)}
  .roll:hover{background:var(--bg-embed)}
  .event strong{min-width:104px;font-size:14px}
  .event,.member{align-items:baseline;overflow-wrap:anywhere}
  .event .roll,.member .roll{align-self:flex-start}
  .member span{flex:1}
  .empty,.write::placeholder{color:var(--ink-3);font-style:italic}
  .link{color:var(--accent);font-weight:600;text-align:left}
  .link:hover{text-decoration:underline}
  .write{font:inherit;min-width:0;flex:1;border:1px solid transparent;padding:4px 6px;background:transparent;color:inherit;border-radius:var(--radius-sm)}
  .write:hover,.write:focus{border-color:var(--line);background:var(--bg-input)}
  input[type=checkbox]{accent-color:var(--accent)}
  .done input.write{text-decoration:line-through;color:var(--ink-3)}
  .painted{--side:max(clamp(14px,2.4cqw,40px),calc(50cqw - 620px));max-width:none;padding:0 0 54px}
  .painted .under{margin-inline:var(--side);padding:18px 22px 24px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--paper-shadow)}
  .painted .custom{color:var(--on-art);text-shadow:0 1px 4px var(--binding)}
  .painted .custom :global(svg){color:var(--art-accent)}
  .painted .custom:hover{background:color-mix(in srgb,var(--on-art) 16%,transparent)}
  @container(max-width:670px){.prompts{grid-template-columns:1fr}.event strong{min-width:90px}article{min-height:75px}}
</style>
