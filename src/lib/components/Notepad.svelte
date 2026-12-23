<script lang="ts">
  import {onDestroy} from 'svelte';
  import {app} from '../store.svelte';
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
  import Scratchpad from './Scratchpad.svelte';

  const defaults=['General/NPC Names','General/Personality Traits','Details/Encounter/Twists','General/Random Event','Details/Event/Complications','Generators/Rumour'];
  const labels=['NPC names','Personality traits','Encounter twists','Event','Complication','Rumour'];
  const key='notepadDeskV1', world=app.worldPath;
  interface Pad {tasks:{id:string;text:string;done:boolean}[];time:string;results:string[];choices:string[]}
  const pad=$state<Pad>($state.snapshot(app.settings[key] as Pad)??{tasks:[],time:'',results:[],choices:[]});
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
  const on=(part:string)=>app.prefs.notepadParts.includes(part);
  const catalog=$derived(catalogFor(app.pages,app.settings[tableKey] as Edits));
  let task=$state(''),target=$state(''),goal=$state('');
  let pending=$state<boolean[]>([]);
  let timer:ReturnType<typeof setTimeout>|undefined;
  let disposed=false;

  function persist(){
    clearTimeout(timer);timer=undefined;
    if(app.worldPath!==world)return;
    void app.setSetting(key,$state.snapshot(pad)).catch(()=>app.notify('Could not save the notepad.','error'));
  }
  function changed(){clearTimeout(timer);timer=setTimeout(persist,250)}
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

<section class="notepad">
  <h1>Notepad</h1>
  {#if on('prompts')}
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
        <div aria-live="polite" class:empty={!pad.results[i]}>{pad.results[i]||'Not rolled yet.'}</div>
      </article>
    {/each}
  </div>
  {/if}
  {#if on('tasks')}
  <h2>To-Do</h2>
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
  {/if}
  {#if on('events')}
  <h2>Random Events</h2>
  {#each [3,4,5] as i}
    <div class="event">
      <strong>{labels[i]}</strong>{@render dice(i)}
      <span aria-live="polite" class:empty={!pad.results[i]}>{pad.results[i]||'Not rolled yet.'}</span>
    </div>
  {/each}
  {/if}
  {#if on('goals')}
  <h2>Players’ Personal Goals</h2>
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
  {/if}
  {#if on('time')}
  <h2>Timeframes</h2>
  <textarea class="write" rows="2" aria-label="Timeframes" bind:value={pad.time} placeholder="Deadlines, arrivals and events to keep in mind…" oninput={changed} onblur={persist}></textarea>
  {/if}
  {#if on('scratch')}<Scratchpad standalone/>{/if}
</section>

<style>
  .notepad{container-type:inline-size;margin:auto;max-width:1290px;padding:24px clamp(18px,4%,56px) 54px;font:15px/1.55 var(--font-ui);color:var(--ink)}
  h1,h2,.notepad :global(.heading h2){font:600 24px/1.1 var(--font-display);color:var(--h1);padding-bottom:6px;border-bottom:1px solid var(--line-strong);margin:24px 0 9px}
  h1{margin-top:0;font-size:33px;border-bottom:3px double var(--line-strong)}
  .notepad :global(.heading h2::after){display:none}
  .notepad :global(.heading){margin:0}
  .prompts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  article{padding:8px 12px 14px;min-height:110px;background:var(--bg-raised);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:var(--radius-sm);font-size:14px;overflow-wrap:anywhere;white-space:pre-line}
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
  textarea.write{display:block;width:100%;resize:vertical}
  input[type=checkbox]{accent-color:var(--accent)}
  .done input.write{text-decoration:line-through;color:var(--ink-3)}
  @container(max-width:670px){.prompts{grid-template-columns:1fr}.event strong{min-width:90px}article{min-height:75px}}
</style>
