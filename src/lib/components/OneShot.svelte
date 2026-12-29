<script lang="ts" module>
  // Where you were in each one-shot, so coming back from a battlemap opens the same scene.
  const places=new Map<string,number|string>();
</script>

<script lang="ts">
  // A one-shot on one page, a scene at a time. It reads and writes the note's own text (see oneShot.ts),
  // so the same note also opens as an ordinary one. `reading` is for the table; otherwise every part is a box.
  import {untrack,type Snippet} from 'svelte';
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {askName} from '../naming.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {isPartyMember} from '../noteFolders';
  import {cardTypeIds} from '../seed';
  import {linkTitle} from '../links';
  import * as o from '../oneShot';
  import type {Page} from '../types';
  import type {Plan} from '../tools/scenePlan';
  import SessionScenes from '../tools/SessionScenes.svelte';
  import SessionEncounters from '../tools/SessionEncounters.svelte';
  import PropInput from '../props/PropInput.svelte';
  import type {Field} from '../types';
  import Icon from './Icon.svelte';
  import Painting,{galleries} from './Painting.svelte';
  import OneShotBox from './OneShotBox.svelte';
  import OneShotScene from './OneShotScene.svelte';

  let {page=$bindable(),reading,touch,settleName,toggle,renderBlock,openTitle,setCover,cover,facts,more}:{
    page:Page;reading:boolean;touch:()=>void;settleName:()=>void;toggle:()=>void;
    renderBlock:(md:string)=>string;openTitle:(title:string,e:MouseEvent)=>void;
    setCover:(url:string|null)=>void;cover?:string;facts:Field[];more:Snippet;
  }=$props();

  const steps=$derived(o.steps(page.body)),stops=$derived(steps.flat());
  const branches=$derived(steps.some(s=>s.length>1));
  const extras=$derived(o.extras(page.body));
  let chosen=$state<number|string>(untrack(()=>places.get(page.id)??'opening'));
  /** The scene, section or opening being shown. One that has gone falls back to the opening. */
  const at=$derived(typeof chosen==='number'?stops.some(s=>s.at===chosen)?chosen:'opening':extras.some(e=>e.name===chosen)?chosen:'opening');
  const stop=$derived(stops.find(s=>s.at===at)),step=$derived(steps.findIndex(s=>s.some(v=>v.at===at)));
  const extra=$derived(extras.find(e=>e.name===at));
  function show(v:number|string){chosen=v;person='';places.set(page.id,v)}
  function write(body:string){if(body===page.body)return;page.body=body;touch()}

  const part=(role:o.Role)=>o.partOf(page.body,role);
  const words=(role:o.Role)=>o.content(part(role)?.text??'');
  const scene=$derived(typeof at==='number'?o.readScene(o.scenes(page.body)[at]?.text??''):undefined);
  const lines=$derived(scene?.facts.filter(f=>f.text.trim()&&!o.isLeads(f))??[]);
  const small=$derived(lines.filter(f=>['Where','How long'].includes(o.usual(f.label))));
  const leads=$derived(typeof at==='number'?o.leadsTo(page.body,at):{chosen:false,stops:steps[0]??[]});

  const from=$derived(typeof at==='number'?o.comesFrom(page.body,at):[]);

  // ----- what a scene starts -----
  const plans=$derived((app.settings.sessionScenesV1 as Record<string,Plan[]>|undefined)?.[page.id]??[]);
  const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();
  const fights=$derived(stop?[...new Set(plans.filter(p=>same(p.name,stop.name)&&p.encounter).map(p=>p.encounter))]:[]);
  /** Encounters linked to the whole note, from before scenes had their own. */
  const linked=$derived(!!(app.settings.sessionEncountersV1 as Record<string,string[]>|undefined)?.[page.id]?.length);
  function keepPlans(next:Plan[]){
    void app.setSetting('sessionScenesV1',{...app.settings.sessionScenesV1 as object,[page.id]:next}).catch(()=>app.notify('Could not save what this scene starts.','error'));
  }

  // ----- adding and arranging -----
  /** Scenes lead to each other by name, so two can't share one. */
  const taken=(name:string,except?:number)=>stops.some(s=>s.at!==except&&same(s.name,name));
  async function add(beside?:number){
    const id=page.id,name=(await askName({kind:'scene',icon:'clapperboard'}))?.replace(/[;\n]/g,' ').trim();
    if(!name||page.id!==id)return;
    if(taken(name))return app.notify('This one-shot already has a scene called '+name+'.','error');
    const made=o.addScene(page.body,name,beside);
    write(made.body);show(made.at);
    if(reading)toggle();
  }
  function rename(e:Event&{currentTarget:HTMLInputElement}){
    if(!stop)return;
    const from=stop.name,to=e.currentTarget.value.replace(/[;\n]/g,' ').trim();
    if(!to||to===from||taken(to,stop.at)){
      if(to&&to!==from)app.notify('This one-shot already has a scene called '+to+'.','error');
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
        show(o.steps(page.body).flat().at(Math.max(0,at-1))?.at??'opening');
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

  // ----- the opening -----
  const setting=$derived(facts.filter(f=>page.props[f.key]!=null&&String(page.props[f.key]).trim()));
  const callout=(role:o.Role,kind:string,head:string)=>({
    get:()=>o.takeCallout(words(role),kind).inner,
    set:(v:string)=>{
      const old=o.takeCallout(words(role),kind);
      write(o.setPart(page.body,role,[old.rest,(old.head||v.trim())&&o.callout(old.head||head,v)].filter(Boolean).join('\n\n')));
    },
  });
  const beside=(role:o.Role,kind:string)=>({
    get:()=>o.takeCallout(words(role),kind).rest,
    set:(v:string)=>{
      const old=o.takeCallout(words(role),kind);
      write(o.setPart(page.body,role,[v,old.head&&o.callout(old.head,old.inner)].filter(Boolean).join('\n\n')));
    },
  });
  const premise=beside('premise','secret'),background=callout('premise','secret','> [!secret]- Background');
  const aloud=callout('opening','read-aloud','> [!read-aloud] Opening'),before=beside('opening','read-aloud');
  const whole=(role:o.Role)=>({get:()=>words(role),set:(v:string)=>write(o.setPart(page.body,role,v))});
  /** A new secret or person starts on a line of its own. */
  const list=(role:o.Role,start:string)=>({...whole(role),get:()=>{const v=words(role);return !v?start:/(?:\[ \]|[-*])$/.test(v)?v+' ':v}});
  const clues=list('secrets','- [ ] ');

  // ----- people and secrets -----
  const secrets=$derived(o.secrets(part('secrets')?.text??''));
  const found=$derived(secrets.list.filter(s=>s.done).length);
  const cast=$derived(o.people(part('people')?.text??''));
  const characters=$derived(cardTypeIds(app.types).get('character')??'character');
  /** Those written here, then any other character note in this book. */
  const people=$derived([...cast.list.map(p=>p.name),...app.pages.filter(p=>p.type_id===characters&&!isPartyMember(p.subtype)&&!cast.list.some(c=>same(c.name,p.title))).map(p=>p.title).sort()]);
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
    const now=words('people');
    write(o.setPart(page.body,'people',(now?now+'\n':'')+'- **'+name+':** '));
  }
  function follow(e:MouseEvent){
    const link=(e.target as Element).closest<HTMLAnchorElement>('a.wikilink');
    if(!link?.dataset.title)return;
    e.preventDefault();
    if(people.some(p=>same(p,link.dataset.title!)))person=link.dataset.title;
    else openTitle(link.dataset.title,e);
  }
  const text=(v:unknown)=>(Array.isArray(v)?v:[v]).map(x=>linkTitle(String(x))).join(', ');
  const clockName=$derived(part('clock')?.name??'If Nobody Stops Them');
</script>

{#snippet prose(md:string)}<div class="prose">{@html renderBlock(o.readable(md))}</div>{/snippet}
{#snippet box(label:string,b:{get:()=>string;set:(v:string)=>void},placeholder='')}
  <OneShotBox {label} {placeholder} {...b} {renderBlock} onopen={openTitle}/>
{/snippet}

<!-- To the act before and the one after. A choice of ways is an arrow for each. -->
{#snippet arrows()}
  <div class="arrows" role="group" aria-label="Before and after">
    {#if stop&&!from.length}<button class="btn small" title="Back to the opening" onclick={()=>show('opening')}><Icon name="arrow-left" size={15}/>Opening</button>{/if}
    {#each from as s (s.at)}<button class="btn small" title={'Back to '+s.name} onclick={()=>show(s.at)}><Icon name="arrow-left" size={15}/><span>{s.name}</span></button>{/each}
    {#each leads.stops as s (s.at)}<button class="btn small" title={'On to '+s.name} onclick={()=>show(s.at)}><span>{s.name}</span><Icon name="arrow-right" size={15}/></button>{/each}
  </div>
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="one" onclick={follow}>
  <header>
    <Painting scope={'note.'+page.id} change={setCover} locked={reading} painting={galleries[page.type_id]||'return'} custom={cover||''}/>
    <input class="title" readonly={reading} bind:value={page.title} oninput={touch} onchange={settleName} placeholder="Untitled" aria-label="Title"/>
    {#if !reading||page.summary}<input class="summary" readonly={reading} bind:value={page.summary} oninput={touch} placeholder="Add a one-line summary" aria-label="Summary"/>{/if}
  </header>

  <nav aria-label="Scenes">
    <div class="steps">
      <div class="step"><button class:on={at==='opening'} aria-current={at==='opening'?'step':undefined} onclick={()=>show('opening')}>Opening</button></div>
      {#each steps as ways,i (i)}
        <div class="step">
          <span class="to"><Icon name="arrow-right" size={14}/></span>
          {#each ways as s,j (s.at)}
            {#if j}<span class="or">or</span>{/if}
            <button class:on={at===s.at} aria-current={at===s.at?'step':undefined} title={s.name} onclick={()=>show(s.at)}><i>{s.number}</i><span>{s.name}</span></button>
          {/each}
        </div>
      {/each}
      {#each extras as e (e.at)}
        <div class="step"><button class:on={at===e.name} title={e.name} onclick={()=>show(e.name)}><span>{e.name}</span></button></div>
      {/each}
      {#if !reading||!steps.length}<button class="plus" onclick={()=>add()}><Icon name="plus" size={15}/>Add scene</button>{/if}
    </div>
    <div class="right">
      <button class="btn small" class:primary={!reading} aria-keyshortcuts="Control+E Meta+E" onclick={toggle}>{reading?'Edit':'Done'}</button>
      {@render more()}
    </div>
  </nav>

  <div class="columns">
    <main>
      {#if stop&&scene}
        {#key page.id+stop.at}
          {#if reading}
            <div class="head"><h2>{stop.name}</h2>{@render arrows()}</div>
            {#if small.length}<div class="where">{#each small as f}<span>{@html renderBlock(f.text)}</span>{/each}</div>{/if}
            {#if lines.length>small.length}
              <dl>{#each lines.filter(f=>!small.includes(f)) as f}<dt>{o.usual(f.label)}</dt><dd>{@render prose(f.text)}</dd>{/each}</dl>
            {/if}
            {#if o.isWritten(scene.rest)}{@render prose(scene.rest)}{/if}
            {#if !lines.length&&!o.isWritten(scene.rest)}<p class="empty">Nothing written here yet. Choose Edit to fill it in.</p>{/if}
          {:else}
            <div class="fields">
              <span class="what">Name</span>
              <div class="name"><input class="input" value={stop.name} onchange={rename} aria-label="Scene name"/>
                <button class="btn icon ghost" title="Scene options" aria-label="Scene options" onclick={options}><Icon name="ellipsis" size={16}/></button></div>
              <OneShotScene bind:body={page.body} at={stop.at} change={touch} {renderBlock} onopen={openTitle}/>
              {#if branches&&later.length}
                <span class="what">Leads to</span>
                <div class="leads">
                  {#each later as s (s.at)}
                    <label><input type="checkbox" checked={leads.stops.some(v=>v.at===s.at)} onchange={e=>lead(s.name,e.currentTarget.checked)}/>{s.number} {s.name}</label>
                  {/each}
                </div>
              {/if}
            </div>
            <button class="another" onclick={()=>add(stop.at)}><Icon name="plus" size={15}/>{step===steps.length-1&&steps.length>1?'Another way it could end':'Another way through this part'}<small>{step===steps.length-1&&steps.length>1?'A second ending, beside this one.':'A scene the players might choose instead. The story carries on from there.'}</small></button>
          {/if}
          {#if app.moduleOn('scenes')}<div class="starts"><SessionScenes pageId={page.id} locked={reading} scene={stop.name}/></div>{/if}
          {#if fights.length}<SessionEncounters pageId={page.id} reading only={fights}/>{/if}
        {/key}
      {:else if extra}
        {#key extra.at}
          <h2>{extra.name}</h2>
          {#if reading}{@render prose(o.content(extra.text))}
          {:else}{@render box(extra.name,{get:()=>o.content(extras.find(e=>e.name===at)?.text??''),set:v=>write(o.setExtra(page.body,extra.at,v))})}{/if}
        {/key}
      {:else if reading}
        <div class="head"><h2>Opening</h2>{@render arrows()}</div>
        {#if setting.length}<div class="where">{#each setting as f}<span>{f.label}: {text(page.props[f.key])}</span>{/each}</div>{/if}
        {#each ['premise','opening'] as const as role}{#if o.isWritten(words(role))}{@render prose(words(role))}{/if}{/each}
        {#if o.scenesLead(page.body)}{@render prose(o.scenesLead(page.body))}{/if}
        {#if !o.isWritten(words('premise'))&&!o.isWritten(words('opening'))}<p class="empty">Nothing written here yet. Choose Edit to fill it in.</p>{/if}
      {:else}
        <div class="fields">
          <span class="what">Premise</span>
          {@render box('Premise',premise,o.question(part('premise')?.text)||'What is the job, and why does the party care?')}
          <span class="what">Background</span>
          {@render box('Background',background,'What is really going on. Only you see this.')}
          <span class="what">Read aloud</span>
          {@render box('Read aloud',aloud,'What you say to start the evening.')}
          <span class="what">First moments</span>
          {@render box('First moments',before,'Anything else for the start, such as who speaks first.')}
          {#each facts as f (f.key)}
            <span class="what">{f.label}</span><div class="fact"><PropInput field={f} bind:value={page.props[f.key]} onchange={touch}/></div>
          {/each}
        </div>
        {#if o.scenesLead(page.body)}{@render prose(o.scenesLead(page.body))}{/if}
      {/if}
      {#if at==='opening'}
        {#if app.moduleOn('scenes')&&plans.some(p=>!stops.some(s=>same(s.name,p.name)))}<SessionScenes pageId={page.id} locked={reading} except={stops.map(s=>s.name)}/>{/if}
        {#if linked}<div class="starts"><SessionEncounters pageId={page.id} {reading}/></div>{/if}
      {/if}
    </main>

    <aside>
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
      {#if reading}
        {#if secrets.list.length||o.isWritten(secrets.rest)}
          <section><h3>Secrets and clues{#if secrets.list.length}<small>{found} of {secrets.list.length} found</small>{/if}</h3>
            {#each secrets.list as s (s.line)}
              <label class="secret" class:done={s.done}><input type="checkbox" checked={s.done} onchange={()=>write(o.tick(page.body,s.line))}/>{@render prose(s.text)}</label>
            {/each}
            {#if o.isWritten(secrets.rest)}{@render prose(secrets.rest)}{/if}
          </section>
        {/if}
        {#if people.length||o.isWritten(cast.rest)}
          <section><h3>People</h3>
            <div class="people">{#each people as name (name)}<button class:on={person===name} onclick={()=>person=person===name?'':name}>{name}</button>{/each}</div>
            {#if o.isWritten(cast.rest)}{@render prose(cast.rest)}{/if}
          </section>
        {/if}
        {#if o.isWritten(words('clock'))}<section class="clock"><h3>{clockName}</h3>{@render prose(words('clock'))}</section>{/if}
      {:else}
        <section><h3>Secrets and clues</h3>{@render box('Secrets and clues',clues,'What could they find out?')}</section>
        <section><h3>People</h3>
          {#if part('people')&&words('people')}{@render box('People',whole('people'))}{/if}
          <button class="plus" onclick={addPerson}><Icon name="plus" size={15}/>Add a person</button>
        </section>
        <section><h3>{clockName}</h3>{@render box(clockName,whole('clock'),o.question(part('clock')?.text)||'What happens at the start, midway through and at the end?')}</section>
      {/if}
    </aside>
  </div>
</div>

<style>
  .one{--side:max(clamp(16px,3cqw,44px),calc(50cqw - 640px));font:15px/1.5 var(--font-ui);color:var(--ink)}
  header{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:flex-end;min-height:var(--banner-height,104px);padding:14px var(--side) 15px}
  header input{width:100%;padding:0;background:none;border:0;outline:none;color:var(--on-art);text-shadow:0 1px 5px #21130b9e;text-overflow:ellipsis}
  header input::placeholder{color:var(--on-art);opacity:.7}
  .title{font:600 clamp(26px,2.8cqw,36px)/1.15 var(--font-display)}
  .summary{margin-top:3px;font:14px/1.4 var(--font-ui)}

  nav{position:sticky;top:0;z-index:5;display:flex;align-items:flex-start;gap:12px;margin:0 var(--side);padding-top:6px;background:var(--bg-note);border-bottom:1px solid var(--line-strong)}
  .steps{display:flex;flex-wrap:wrap;align-items:flex-end;gap:2px;flex:1;min-width:0;margin-left:-10px}
  .step{display:flex;align-items:center;min-width:0}
  .to{display:flex;color:var(--ink-3)}
  .or{font-size:13px;font-style:italic;color:var(--ink-2)}
  .head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 16px;margin-bottom:8px}
  .head h2{margin:0}
  .arrows{display:flex;flex-wrap:wrap;gap:6px;margin-left:auto}
  .arrows .btn{display:flex;align-items:center;gap:6px;max-width:220px}
  .arrows span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .step button{display:flex;align-items:center;gap:7px;max-width:230px;height:42px;padding:0 10px;font:500 14px var(--font-ui);color:var(--ink-2);border-bottom:2px solid transparent}
  .step button span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .step button:hover{color:var(--ink)}
  .step .on{color:var(--ink);font-weight:650;border-color:var(--accent)}
  i{display:grid;place-items:center;flex:none;min-width:21px;height:21px;padding:0 4px;font:600 12px var(--font-ui);border:1px solid var(--line-strong);border-radius:11px}
  .on i{color:var(--accent-ink);background:var(--accent);border-color:var(--accent)}
  .plus{display:flex;align-items:center;gap:6px;min-height:42px;padding:0 10px;font:500 13.5px var(--font-ui);color:var(--accent);border-radius:var(--radius-sm)}
  .plus:hover{text-decoration:underline;text-underline-offset:3px}
  .right{display:flex;align-items:center;gap:4px;height:42px}

  .columns{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,370px);gap:clamp(24px,3cqw,44px);align-items:start;padding:18px var(--side) var(--pet-clearance,50px)}
  main{min-width:0}
  h2{margin:0 0 8px;font:600 26px/1.2 var(--font-display);color:var(--h1)}
  .where{display:flex;flex-wrap:wrap;gap:2px 18px;margin:-6px 0 12px;font-size:13.5px;color:var(--ink-2)}
  .where :global(p){margin:0}
  dl{display:grid;grid-template-columns:132px minmax(0,1fr);gap:9px 14px;margin:0 0 14px}
  dt,.what{font-weight:600;color:var(--accent)}
  dd{margin:0;min-width:0}
  .prose{max-width:none;font-family:inherit;font-size:15px;line-height:1.5}
  .prose :global(>:first-child){margin-top:0}
  .prose :global(>:last-child){margin-bottom:0}
  main>.prose{margin-bottom:14px}
  .empty{color:var(--ink-2)}
  .fields{display:grid;grid-template-columns:120px minmax(0,1fr);gap:8px 14px}
  .fields .what{padding-top:8px}
  .name{display:flex;gap:6px}
  .name .input{flex:1;min-width:0;font:600 17px var(--font-display)}
  .fact{min-width:0;max-width:420px}
  .leads{display:flex;flex-wrap:wrap;gap:6px 18px;padding-top:8px}
  .leads label{display:flex;align-items:center;gap:7px}
  input[type=checkbox]{accent-color:var(--accent)}
  .another{display:flex;flex-wrap:wrap;align-items:center;gap:2px 7px;width:calc(100% - 134px);margin:12px 0 0 134px;padding:9px 12px;text-align:left;font:500 14px var(--font-ui);color:var(--accent);border:1px dashed var(--line-strong);border-radius:var(--radius-sm)}
  .another small{color:var(--ink-2);font-size:13px;font-weight:400}
  .another:hover{border-color:var(--accent);background:var(--accent-soft)}
  .starts{margin-top:14px}
  .starts :global(.row){border-bottom:0}

  aside{display:grid;gap:22px;min-width:0}
  h3{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin:0 0 6px;font:600 18px/1.25 var(--font-display);color:var(--h1)}
  h3 small{font:400 13px var(--font-ui);color:var(--ink-2)}
  aside .prose,aside section{font-size:14px;line-height:1.45}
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
  @container(max-width:860px){.columns{grid-template-columns:minmax(0,1fr)}}
  @container(max-width:560px){dl,.fields{grid-template-columns:minmax(0,1fr);gap:4px}.another{width:100%;margin-left:0}}
</style>
