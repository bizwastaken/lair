<script lang="ts">
  import {tick} from 'svelte';
  import {readSection,writeSection} from '../sessionPrep';
  import {layoutKey,layouts,layoutRows,layoutFor,startAt} from '../prepLayout';
  import PrepLayout from './PrepLayout.svelte';
  import {app} from '../store.svelte';
  import {askName} from '../naming.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {isPartyMember} from '../noteFolders';
  import {cardTypeIds} from '../seed';
  import {extractLinks} from '../links';
  import * as o from '../oneShot';
  import type {Page} from '../types';
  import type {Plan} from '../tools/scenePlan';
  import SessionScenes from '../tools/SessionScenes.svelte';
  import SessionEncounters from '../tools/SessionEncounters.svelte';
  import type {Field} from '../types';
  import Icon from './Icon.svelte';
  import LinkInput from './LinkInput.svelte';
  import OneShotText from './OneShotText.svelte';

  let {page=$bindable(),locked,touch,renderBlock,openTitle,chosen=$bindable()}:{
    page:Page;locked:boolean;touch:()=>void;chosen:string|number;
    renderBlock:(md:string)=>string;openTitle:(title:string,e:MouseEvent)=>void;
  }=$props();

  let adjusting=$state(false);
  const layout=$derived(layoutFor(layouts(app.settings[layoutKey]),page.id));
  const entries=$derived(layoutRows(page.body,layout,chosen==='lead').filter(s=>!s.hidden));
  const sceneSection=$derived(entries.find(s=>s.key==='scenes'));
  const opening=$derived(entries.find(s=>s.key==='opening'));
  const steps=$derived(o.steps(page.body)),stops=$derived(steps.flat());
  const branches=$derived(steps.some(s=>s.length>1));
  const stop=$derived(sceneSection&&stops.find(s=>s.at===chosen));
  const step=$derived(steps.findIndex(s=>s.some(v=>v.at===chosen)));
  const section=$derived(entries.find(s=>s.key===chosen));
  const at=$derived(stop?.at??section?.key??'all');
  const position=$derived(section?entries.indexOf(section):-1);
  $effect(()=>{
    if(chosen!=='all'&&!stop&&!section)show(startAt(page.body,layout));
  });
  let bar:HTMLElement;
  function show(v:number|string){
    chosen=v;person='';editing='';
    void tick().then(()=>{if(bar?.getBoundingClientRect().top<42)bar.scrollIntoView({block:'start'})});
  }
  function typeSection(value:string){if(section)write(writeSection(page.body,section,value))}
  function write(body:string){if(body===page.body)return;page.body=body;touch()}

  const part=(role:o.Role)=>o.partOf(page.body,role);
  const sceneText=()=>typeof at==='number'?o.scenes(page.body)[at]?.text??'':'';
  const leads=$derived(typeof at==='number'?o.leadsTo(page.body,at):{chosen:false,stops:steps[0]??[]});

  const from=$derived(typeof at==='number'?o.comesFrom(page.body,at):[]);

  // ----- what a scene starts -----
  const plans=$derived((app.settings.sessionScenesV1 as Record<string,Plan[]>|undefined)?.[page.id]??[]);
  const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();
  const fights=$derived(stop?[...new Set(plans.filter(p=>same(p.name,stop.name)&&p.encounter).map(p=>p.encounter))]:[]);
  function keepPlans(next:Plan[]){
    void app.setSetting('sessionScenesV1',{...app.settings.sessionScenesV1 as object,[page.id]:next}).catch(()=>app.notify('Could not save what this scene starts.','error'));
  }

  // ----- adding and arranging -----
  /** Scenes lead to each other by name, so two can't share one. */
  const taken=(name:string,except?:number)=>stops.some(s=>s.at!==except&&same(s.name,name));
  async function add(beside?:number){
    const id=page.id,name=(await askName({kind:'scene',icon:'clapperboard'}))?.replace(/[;\n]/g,' ').trim();
    if(!name||page.id!==id)return;
    if(taken(name))return app.notify('This note already has a scene called '+name+'.','error');
    const made=o.addScene(page.body,name,beside);
    write(made.body);show(made.at);
  }
  function rename(e:Event&{currentTarget:HTMLInputElement}){
    if(!stop)return;
    const from=stop.name,to=e.currentTarget.value.replace(/[;\n]/g,' ').trim();
    if(!to||to===from||taken(to,stop.at)){
      if(to&&to!==from)app.notify('This note already has a scene called '+to+'.','error');
      e.currentTarget.value=from;
      return;
    }
    write(o.renameScene(page.body,stop.at,to));
    if(plans.some(p=>same(p.name,from)))keepPlans(plans.map(p=>same(p.name,from)?{...p,name:to}:p));
  }
  /** Keep showing the same scene once its place in the note has changed. */
  function arrange(body:string){
    const name=stop?.name;
    write(body);
    const now=o.steps(body).flat().find(s=>s.name===name);
    if(now)show(now.at);
  }
  function options(e:MouseEvent){
    if(!stop)return;
    const {at,alt,name}=stop,alone=steps[step].length===1,before=steps[step-1];
    showMenu(e,[
      {label:'Move earlier',icon:'arrow-left',disabled:step<1,run:()=>arrange(o.moveStep(page.body,step,step-1))},
      {label:'Move later',icon:'arrow-right',disabled:step>=steps.length-1,run:()=>arrange(o.moveStep(page.body,step,step+1))},
      ...alone&&before?[{label:'Make it another way through part '+step,icon:'layers',run:()=>arrange(o.setAlternative(page.body,at,true))}]:[],
      ...alt?[{label:'Make it a part of its own',icon:'layers',run:()=>arrange(o.setAlternative(page.body,at,false))}]:[],
      {sep:true},
      {label:'Remove scene',icon:'trash-2',danger:true,confirm:true,run:()=>{
        write(o.removeScene(page.body,at));
        if(plans.some(p=>same(p.name,name)))keepPlans(plans.filter(p=>!same(p.name,name)));
        show(o.steps(page.body).flat().at(Math.max(0,at-1))?.at??'scenes');
      }},
    ]);
  }
  /** Any scene after this part can come next. The next part is the usual answer, so it isn't written down. */
  const later=$derived(step<0?[]:steps.slice(step+1).flat());
  function lead(name:string,on:boolean){
    if(!stop)return;
    const names=later.map(s=>s.name).filter(n=>n===name?on:leads.stops.some(s=>s.name===n));
    const usual=(steps[step+1]??[]).map(s=>s.name);
    write(o.setLeads(page.body,stop.at,names.length===usual.length&&names.every(n=>usual.includes(n))?[]:names));
  }

  const extraPlans=$derived(plans.some(p=>!stops.some(s=>same(s.name,p.name))));
  let editing=$state('');
  // ----- people and secrets -----
  const secrets=$derived(o.secrets(part('secrets')?.text??''));
  const found=$derived(secrets.list.filter(s=>s.done).length);
  const cast=$derived(o.people(part('people')?.text??''));
  const characters=$derived(cardTypeIds(app.types).get('character')??'character');
  const linkedNames=$derived(new Set(extractLinks(page.body,page.props)));
  const others=$derived(app.pages.filter(p=>p.type_id===characters&&(page.subtype==='One-shot'||linkedNames.has(p.title.toLowerCase()))&&!isPartyMember(p.subtype)&&!cast.list.some(c=>same(c.name,p.title))).map(p=>p.title).sort());
  const people=$derived([...cast.list.map(p=>p.name),...others]);
  /** Anyone with a note of their own gets a button that opens it here. */
  const noted=$derived([...new Set(people.filter(n=>app.pageByTitle.has(n.toLowerCase())))]);
  let person=$state(''),note=$state.raw<Page|null>(null);
  $effect(()=>{
    const id=person&&app.pageByTitle.get(person.toLowerCase())?.id;
    note=null;
    if(!id)return;
    let live=true;
    void app.readNote(id).then(p=>{if(live)note=p??null}).catch(()=>{});
    return ()=>{live=false};
  });
  async function addPerson(){
    const id=page.id,name=await askName({kind:'person',icon:'user-round'});
    if(!name||page.id!==id)return;
    const now=o.content(part('people')?.text??'');
    write(o.setPart(page.body,'people',(now?now+'\n':'')+'- **'+name+':** '));
  }
  function follow(e:MouseEvent){
    const link=(e.target as Element).closest<HTMLAnchorElement>('a.wikilink');
    if(!link?.dataset.title)return;
    e.preventDefault();
    if(!e.ctrlKey&&!e.metaKey&&people.some(p=>same(p,link.dataset.title!)))person=link.dataset.title;
    else openTitle(link.dataset.title,e);
  }
  /** A person written about here opens beside the scene. Ctrl or Cmd still opens the note. */
  function open(title:string,e:MouseEvent){
    if(!e.ctrlKey&&!e.metaKey&&people.some(p=>same(p,title)))person=title;
    else openTitle(title,e);
  }
</script>

{#snippet prose(md:string)}<div class="prose">{@html renderBlock(o.readable(md))}</div>{/snippet}
{#snippet text(label:string,b:{get:()=>string;set:(v:string)=>void},placeholder='')}
  <OneShotText {label} {placeholder} {...b} get={locked?()=>o.readable(b.get()):b.get} {locked} {renderBlock} onopen={open}/>
{/snippet}
{#snippet chips(names:string[])}
  <div class="people">{#each names as name (name)}<button class:on={person===name} onclick={()=>person=person===name?'':name}>{name}</button>{/each}</div>
{/snippet}
<!-- One line of the box. A link reads as a link until its label is clicked. -->
{#snippet fact(label:string,value:string,set:(v:string)=>void,hint:string,link?:Field)}
  {@const linked=/\[\[/.test(value)&&editing!==label}
  <tr>
    <th>{#if linked&&!locked}<button class="edit" title={'Edit '+label} aria-label={'Edit '+label} onclick={()=>editing=label}>{label}<Icon name="pencil" size={11}/></button>{:else}{label}{/if}</th>
    <td>
      {#if locked||linked}{#if value.trim()}<span class="value">{@html renderBlock(value)}</span>{:else}—{/if}
      {:else if link?.kind==='link'}<LinkInput bind:value={()=>value,v=>set(v??'')} typeId={link.ref} placeholder={hint} onchange={()=>editing=''}/>
      {:else}<input aria-label={label} placeholder={hint} {value} oninput={e=>set(e.currentTarget.value)} onblur={()=>editing=''}/>{/if}
    </td>
  </tr>
{/snippet}

<!-- To the act before and the one after. A choice of ways is an arrow for each. -->
{#snippet arrows()}
  <div class="arrows" role="group" aria-label="Before and after">
    {#if stop&&!from.length&&opening}<button class="btn small" onclick={()=>show('opening')}><Icon name="arrow-left" size={15}/>{opening.label}</button>{/if}
    {#each from as s (s.at)}<button class="btn small" title={'Back to '+s.name} onclick={()=>show(s.at)}><Icon name="arrow-left" size={15}/><span>{s.name}</span></button>{/each}
    {#each leads.stops as s (s.at)}<button class="btn small" title={'On to '+s.name} onclick={()=>show(s.at)}><span>{s.name}</span><Icon name="arrow-right" size={15}/></button>{/each}
  </div>
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="prep" class:inScene={!!stop} onclick={follow}>
  <nav bind:this={bar} aria-label="Session preparation">
    <div class="picker">
      <Icon name="book-open" size={16}/>
      <select aria-label="Session section" value={at} onchange={e=>show(e.currentTarget.selectedOptions[0].dataset.scene!==undefined?Number(e.currentTarget.value):e.currentTarget.value)}>
        {#if entries.length}
          <optgroup label="Session prep">
            {#each entries as entry}<option value={entry.key}>{entry.label}</option>{/each}
          </optgroup>
        {/if}
        {#if sceneSection&&stops.length}
          <optgroup label="Scenes">
            {#each stops as s}<option data-scene value={s.at}>{s.number} · {s.name}</option>{/each}
          </optgroup>
        {/if}
        <option value="all">Full note</option>
      </select>
    </div>
    {#if !stop&&at!=='all'}
      <div class="arrows">
        <button class="btn icon ghost" title="Previous section" disabled={!position} onclick={()=>show(entries[position-1].key)}><Icon name="chevron-left" size={16}/></button>
        <button class="btn icon ghost" title="Next section" disabled={position===entries.length-1} onclick={()=>show(entries[position+1].key)}><Icon name="chevron-right" size={16}/></button>
      </div>
    {/if}
    <div class="space"></div>
    {#if !locked&&(at==='scenes'||stop)}<button class="btn small" onclick={()=>add()}><Icon name="plus" size={14}/>Add scene</button>{/if}
    {#if stop}<button class="btn small ghost" onclick={()=>show('scenes')}>All scenes</button>{/if}
    {#if !locked}<button class="btn small ghost layout" aria-label="Edit layout" title="Edit layout" onclick={()=>adjusting=true}><Icon name="sliders-horizontal" size={14}/><span>Edit layout</span></button>{/if}
  </nav>
  {#if adjusting&&!locked}
    <PrepLayout id={page.id} body={page.body} close={start=>{adjusting=false;if(start)show(start)}}/>
  {/if}

  {#if stop}
    {#key page.id+stop.at}
    <div class="head">
      {#if locked}<h2>{stop.name}</h2>
      {:else}<div class="name"><input value={stop.name} onchange={rename} aria-label="Scene name"/>
        <button class="btn icon ghost" title="Scene options" aria-label="Scene options" onclick={options}><Icon name="ellipsis" size={16}/></button></div>{/if}
      {@render arrows()}
    </div>
      <section class="facts" aria-label="Scene details">
        <table><tbody>
          {#each o.boxFacts(sceneText()) as f (f.label)}
            {@render fact(o.usual(f.label),f.text,v=>write(o.setFact(page.body,stop.at,f.label,v)),o.FACTS.find(k=>k.was.test(f.label))?.hint??'')}
          {/each}
          {#if branches&&later.length}
            <tr><th>Leads to</th><td class="leads">
              {#each later as s (s.at)}
                <label><input type="checkbox" disabled={locked} checked={leads.stops.some(v=>v.at===s.at)} onchange={e=>lead(s.name,e.currentTarget.checked)}/>{s.number} {s.name}</label>
              {/each}
            </td></tr>
          {/if}
        </tbody></table>
      </section>
      {@render text(stop.name,{get:()=>o.sceneWords(sceneText()),set:v=>write(o.setSceneWords(page.body,stop.at,v))},'Write this scene. Type / for headings, read-aloud text, tables and more.')}
      {#if !locked}
        <button class="plus another" title="A scene the players might choose instead of this one" onclick={()=>add(stop.at)}><Icon name="plus" size={15}/>{step===steps.length-1&&steps.length>1?'Another way it could end':'Another way through this part'}</button>
      {/if}
      {#if app.moduleOn('scenes')}<div class="starts"><SessionScenes pageId={page.id} {locked} scene={stop.name}/></div>{/if}
      {#if fights.length}<SessionEncounters pageId={page.id} reading only={fights}/>{/if}
    {/key}
  {:else if section}
    {#key at}
      {#if at==='party'}
        {@const party=app.pages.filter(p=>p.type_id===characters&&isPartyMember(p.subtype))}
        {#if party.length}<div class="people">{#each party as p}<button onclick={e=>app.openPage(p.id,e)}><Icon name="user" size={13}/>{p.title}</button>{/each}</div>{/if}
      {/if}
      {#if at==='secrets'&&locked&&secrets.list.length}
        <small>{found} of {secrets.list.length} found</small>
        {#each secrets.list as s (s.line)}
          <label class="secret" class:done={s.done}><input type="checkbox" checked={s.done} onchange={()=>write(o.tick(page.body,s.line))}/>{@render prose(s.text)}</label>
        {/each}
        {#if o.isWritten(secrets.rest)}{@render prose(secrets.rest)}{/if}
      {:else}
        {@render text(section.label,{get:()=>readSection(page.body,section),set:typeSection},section.hint)}
      {/if}
      {#if at==='scenes'}
        <div class="scene-list">
          {#each stops as s}
            <button onclick={()=>show(s.at)}><b>{s.number}</b><span>{s.name}</span><Icon name="chevron-right" size={14}/></button>
          {/each}
        </div>
      {:else if at==='people'}
        {#if !locked}<button class="btn small ghost" onclick={addPerson}><Icon name="plus" size={14}/>Add a person</button>{/if}
        {#if noted.length}{@render chips(noted)}{/if}
      {:else if at==='opening'&&sceneSection&&stops.length}
        {@render arrows()}
      {/if}
    {/key}
  {/if}

  {#if app.moduleOn('scenes')&&(at==='all'||(at==='scenes'||at==='opening')&&extraPlans)}
    <SessionScenes pageId={page.id} {locked} except={at==='all'?[]:stops.map(s=>s.name)}/>
  {/if}
  {#if at==='monsters'||at==='all'}<SessionEncounters pageId={page.id} reading={locked}/>{/if}
  {#if person}
    {@const entry=cast.list.find(p=>same(p.name,person))}
    <section class="card">
      <button class="close" title="Close" aria-label="Close" onclick={()=>person=''}><Icon name="x" size={16}/></button>
      <h3>{person}</h3>
      {#if note?.banner}<img src={app.asset(note.banner)} alt={person}/>{/if}
      {#if entry?.text}{@render prose(entry.text)}{/if}
      {#if note&&o.isWritten(note.body)}{@render prose(note.body)}{/if}
      {#if note}<button class="btn small" onclick={e=>app.openPage(note!.id,e)}>Open note</button>{/if}
    </section>
  {/if}
</div>
<style>
  .prep{min-width:0;container-type:inline-size}
  nav{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:0 0 12px;border-bottom:1px solid var(--line);margin-bottom:16px;scroll-margin-top:58px}
  .picker{display:flex;align-items:center;position:relative;color:var(--accent);max-width:100%;width:252px}
  .picker :global(svg){position:absolute;left:12px;pointer-events:none}
  select{width:100%;min-width:0;height:38px;padding:0 12px 0 36px;font:600 14px var(--font-ui);color:var(--ink);background-color:var(--bg-raised);border-radius:var(--radius-sm);border:1px solid var(--line-strong);cursor:pointer;text-overflow:ellipsis}
  option,optgroup{font:14px var(--font-ui);color:var(--ink);background:var(--bg-raised)}
  .space{flex:1}
  .scene-list{margin-top:16px}
  .scene-list button{display:flex;align-items:center;text-align:left;gap:14px;width:100%;padding:13px 9px;border-bottom:1px solid var(--line);font:500 14px var(--font-ui)}
  .scene-list span{flex:1;overflow-wrap:anywhere}
  .scene-list b,.scene-list button:hover{color:var(--accent)}
  .scene-list button:hover{background:var(--bg-raised)}
  .prep :global(.words .live){min-height:64px}
  .people{margin:10px 0}
  .people button{display:flex;align-items:center;gap:7px}
  .facts{margin:8px 0 20px}
  .card{margin:14px 0}
  @container(max-width:640px){.inScene .layout span{display:none}.inScene .layout{padding-inline:7px}}
  @container(max-width:460px){.layout span{display:none}.layout{padding-inline:7px}}
  @container(max-width:520px){.picker{flex:1;width:auto;min-width:min(100%,185px)}.space{display:none}}
  .head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 16px;margin-bottom:8px}
  .head h2{margin:0}
  .arrows{display:flex;flex-wrap:wrap;gap:6px;margin-left:auto}
  .arrows .btn{display:flex;align-items:center;gap:6px;max-width:220px}
  .arrows span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .plus{display:flex;align-items:center;gap:6px;min-height:42px;padding:0 10px;font:500 13.5px var(--font-ui);color:var(--accent);border-radius:var(--radius-sm)}
  .plus:hover{text-decoration:underline;text-underline-offset:3px}
  h2{margin:0 0 8px;font:600 26px/1.2 var(--font-display);color:var(--h1)}
  .prose{max-width:none;font-family:inherit;font-size:15px;line-height:1.5}
  .prose :global(>:first-child){margin-top:0}
  .prose :global(>:last-child){margin-bottom:0}
  .name{display:flex;align-items:center;gap:4px;flex:1;min-width:180px}
  .name input{flex:1;min-width:0;max-width:22em;margin-left:-7px;padding:0 6px;font:600 26px/1.3 var(--font-display);color:var(--h1);background:none;border:1px solid transparent;border-radius:var(--radius-sm);outline:none;text-overflow:ellipsis}
  .name input:hover{border-color:var(--line-strong)}
  .name input:focus{border-color:var(--accent);background:var(--bg-input)}
  .leads label{display:flex;align-items:center;gap:7px;padding:2px 0}
  input[type=checkbox]{accent-color:var(--accent)}
  .another{margin:14px 0 0 -10px}
  .starts{margin-top:14px}
  .starts :global(.row){border-bottom:0}

  .facts{padding:10px;font-size:13px;background:var(--bg-raised);border-block:1px solid var(--line-strong);box-shadow:var(--paper-shadow)}
  .facts table{width:100%;border-collapse:collapse;table-layout:fixed}
  .facts :is(th,td){padding:3px 4px;text-align:left;vertical-align:middle;border-top:1px solid var(--line);overflow-wrap:anywhere}
  .facts tr:first-child>*{border-top:0}
  .facts th{width:34%;font-weight:600;color:var(--ink-2)}
  .facts :global(input:not([type=checkbox])){width:100%;min-width:0;padding:5px 3px;font:inherit;color:var(--ink);background:transparent;border:1px solid transparent;border-radius:var(--radius-sm);outline:none}
  .facts :global(input:not([type=checkbox]):is(:hover,:focus)){background:var(--bg-input);border-color:var(--line-strong)}
  .value{display:block;padding:5px 3px}
  .value :global(p){margin:0}
  .edit{display:flex;align-items:center;gap:5px;text-align:left}
  .edit :global(svg){opacity:.45}
  .edit:hover{color:var(--accent)}
  h3{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin:0 0 6px;font:600 18px/1.25 var(--font-display);color:var(--h1)}
  small{font:400 13px var(--font-ui);color:var(--ink-2)}
  .secret{display:flex;align-items:flex-start;gap:10px;padding:6px 0;border-top:1px solid var(--line);cursor:pointer}
  .secret input{flex:none;margin-top:4px}
  .secret .prose{min-width:0}
  .done .prose{color:var(--ink-2);text-decoration:line-through}
  .people{display:flex;flex-wrap:wrap;gap:6px}
  .people button{padding:4px 11px;font:500 13.5px var(--font-ui);background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:99px}
  .people button:is(:hover,.on){border-color:var(--accent);color:var(--accent)}
  .card{position:relative;padding:14px 16px;background:var(--bg-raised);border:1px solid var(--line-strong);border-top:3px solid var(--accent);border-radius:var(--radius)}
  .card h3{padding-right:26px}
  .card img{display:block;max-width:100%;max-height:220px;margin-bottom:10px;border-radius:var(--radius-sm)}
  .card .btn{margin-top:12px}
  .close{position:absolute;top:10px;right:10px;display:grid;place-items:center;width:28px;height:28px;color:var(--ink-2)}
</style>
