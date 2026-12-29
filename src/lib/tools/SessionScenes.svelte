<script lang="ts">
  import {onDestroy} from 'svelte';
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {pickFile,readPicture} from '../image';
  import {showMenu} from '../contextmenu.svelte';
  import Icon from '../components/Icon.svelte';
  import {weathers} from '../../modules/vtt/light';
  import {type Plan,newPlan,configured,sceneSummary} from './scenePlan';
  import {startScene,encounterBusy} from './startScene';
  import type {Encounter} from './tableMath';
  import type {Mix} from './soundMix';

  /** `scene` shows what one scene of a one-shot starts. `except` leaves out the ones shown that way. */
  let {pageId,locked,scene,except=[],mapped=false,overview=false}:{mapped?:boolean;overview?:boolean;pageId:string;locked:boolean;scene?:string;except?:string[]}=$props();
  const groups=$derived((app.settings.sessionScenesV1 as Record<string,Plan[]>|undefined)??{});
  const plans=$derived(groups[pageId]??[]);
  const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();
  const shown=$derived(plans.filter(p=>scene===undefined?!except.some(n=>same(n,p.name)):same(p.name,scene)));
  const encounters=$derived((app.settings.encountersV1 as Encounter[]|undefined)??[]);
  const mixes=$derived((app.settings.soundMixes as Mix[]|undefined)??[]);
  let draft=$state<Plan>(),review=$state<Plan>();
  let maps=$state.raw<{id:string;name:string}[]>([]);
  let issue=$state(''),busy=$state(false),loading=$state(false);
  let live=true;
  onDestroy(()=>{live=false});
  const failed=(error:unknown)=>app.notify(error instanceof Error?error.message:String(error),'error');

  async function edit(plan={...newPlan(),name:scene??(mapped?app.pageById.get(pageId)?.title??'':'')}){
    review=undefined;draft={...plan};issue='';
    if(!app.moduleOn('vtt')&&!plan.battle)return;
    loading=true;
    try{maps=(await api.listBattlemaps()).map(({id,name})=>({id,name}))}
    catch{issue='Could not load battlemaps.'}
    finally{loading=false}
  }
  async function picture(){
    const target=draft;
    if(!target)return;
    const file=await pickFile();
    if(!file||draft!==target)return;
    busy=true;
    issue='';
    try{target.art=(await readPicture(file,2400)).url}
    catch{issue='Could not open the selected picture.'}
    finally{busy=false}
  }
  async function store(next:Plan[]){
    const before=app.settings.sessionScenesV1;
    try{await app.setSetting('sessionScenesV1',{...groups,[pageId]:next})}
    catch{
      if(live)app.settings={...app.settings,sessionScenesV1:before};
      throw Error('Could not save scenes. Check your campaign folder.');
    }
  }
  async function save(){
    if(!draft||!draft.name.trim()||!configured(draft)||busy||locked)return;
    busy=true;
    try{
      const plan=$state.snapshot(draft);
      plan.name=plan.name.trim();
      plan.battleName=maps.find(m=>m.id===plan.battle)?.name;
      if(plan.art.startsWith('data:image/')){
        const blob=await (await fetch(plan.art)).blob();
        if(!live)return;
        plan.art=await api.addPicture(plan.name+'.webp',blob);
      }
      if(!live)return;
      const next=plans.slice();
      if(plan.id){
        const index=plans.findIndex(p=>p.id===plan.id);
        if(index<0)throw Error('This scene was removed.');
        next[index]=plan;
      }
      else next.push({...plan,id:crypto.randomUUID()});
      await store(next);
      draft=undefined;
    }catch(e){issue=String(e)}
    finally{busy=false}
  }
  function options(e:MouseEvent,p:Plan){
    const i=plans.indexOf(p);
    const move=(to:number)=>{
      const list=plans.slice();list.splice(i,1);list.splice(to,0,p);
      return store(list).catch(failed);
    };
    showMenu(e,[
      {label:mapped?'Edit scene tools':'Edit scene',icon:'pencil',run:()=>edit(p)},
      ...scene===undefined?[{label:'Move up',disabled:i===0,run:()=>move(i-1)},
      {label:'Move down',disabled:i===plans.length-1,run:()=>move(i+1)}]:[],
      {label:mapped?'Remove scene tools':'Remove scene',icon:'trash-2',danger:true,confirm:true,run:()=>store(plans.filter(s=>s.id!==p.id)).catch(failed)}
    ]);
  }
  async function start(plan:Plan,confirmed=false){
    if(busy)return;
    if(!confirmed&&(plan.art||plan.encounter&&encounterBusy())){review={...plan};return}
    busy=true;
    try{await startScene({...plan},()=>live);review=undefined}
    catch(e){failed(e)}
    finally{busy=false}
  }
</script>

{#if shown.length||(!locked&&!overview)}
  <section aria-label={scene===undefined?'Scenes':'What this scene starts'}>
    <header>
      {#if shown.length&&scene===undefined}<h3><Icon name="clapperboard" size={16}/>Scene tools</h3>{/if}
      {#if !locked&&!overview&&!draft&&!review&&!((mapped||scene!==undefined)&&shown.length)}<button class="btn small ghost" onclick={()=>edit()}><Icon name="plus" size={14}/>{scene===undefined?'Set up scene tools':'Add a battlemap, fight or music'}</button>{/if}
    </header>
    {#each shown as plan (plan.id)}
      <div class="row">
        <div class="name">{#if scene===undefined}<strong>{plan.name}</strong>{/if}<small>{sceneSummary(plan,encounters)}</small></div>
        {#if !draft&&!review}
          <button class="btn small primary" disabled={busy} onclick={()=>start(plan)}><Icon name="play" size={13}/>Start scene</button>
          {#if !locked}<button class="btn icon ghost" title="Scene options" aria-label={'Options for '+plan.name} onclick={e=>options(e,plan)}><Icon name="ellipsis" size={16}/></button>{/if}
        {/if}
      </div>
      {#if review?.id===plan.id}
        {@const blocked=!!review.encounter&&encounterBusy()}
        {@const ready={...review,encounter:blocked?'':review.encounter}}
        <div class="panel">
          {#if review.art}
            <img src={app.asset(review.art)} alt="Player artwork preview"/>
            <small>Starting with artwork opens the player screen and displays this picture.</small>
          {/if}
          {#if blocked}<small>Initiative already has an encounter. The current fight will stay in place.</small>{/if}
          <footer>
            <button class="btn small ghost" disabled={busy} onclick={()=>review=undefined}>Cancel</button>
            {#if ready.art&&configured({...ready,art:''})}<button class="btn small" disabled={busy} onclick={()=>start({...ready,art:''},true)}>Start without artwork</button>{/if}
            {#if configured(ready)}<button class="btn small primary" disabled={busy} onclick={()=>start(ready,true)}>{ready.art?'Start and show artwork':'Start without encounter'}</button>{/if}
          </footer>
        </div>
      {/if}
    {/each}
    {#if draft&&!locked}
      <form class="panel" onsubmit={e=>{e.preventDefault();void save()}}>
        {#if scene===undefined&&!mapped}<label>Scene name<input class="input" required bind:value={draft.name}/></label>{/if}
        <div class="fields">
          {#if app.moduleOn('vtt')||draft.battle||draft.weather}
            <label>Battlemap
              <select class="input" bind:value={draft.battle} disabled={loading}>
                <option value="">{loading?'Loading…':'Keep current map'}</option>
                {#if draft.battle&&!maps.some(m=>m.id===draft?.battle)}<option value={draft.battle}>Missing battlemap</option>{/if}
                {#each maps as m}<option value={m.id}>{m.name}</option>{/each}
              </select>
            </label>
            <label>VTT weather<select class="input" bind:value={draft.weather}>
              <option value="">Keep current weather</option>
              {#each Object.entries(weathers) as [key,name]}<option value={key}>{name}</option>{/each}
            </select></label>
          {/if}
          {#if app.moduleOn('encounters')&&app.moduleOn('initiative')||draft.encounter}
            <label>Encounter<select class="input" bind:value={draft.encounter}>
              <option value="">{encounters.length?'None':'No saved encounters'}</option>
              {#if draft.encounter&&!encounters.some(e=>e.id===draft?.encounter)}<option value={draft.encounter}>Missing encounter</option>{/if}
              {#each encounters as e}<option value={e.id}>{e.name}</option>{/each}
            </select></label>
          {/if}
          {#if app.moduleOn('soundbar')||draft.mix}
            <label>Soundbar set list<select class="input" bind:value={draft.mix}>
              <option value="">{mixes.length?'Keep current audio':'No saved set lists'}</option>
              {#if draft.mix&&!mixes.some(m=>m.name===draft?.mix)}<option value={draft.mix}>Missing set list</option>{/if}
              {#each mixes as mix}<option value={mix.name}>{mix.name}</option>{/each}
            </select></label>
          {/if}
        </div>
        {#if draft.encounter}<small>Loads the encounter into Initiative. You decide when combat begins.</small>{/if}
        {#if app.moduleOn('vtt')||draft.art}
          <div class="art">
            {#if draft.art}<img src={app.asset(draft.art)} alt="Selected player artwork"/>{/if}
            <button type="button" class="btn small" disabled={busy} onclick={picture}><Icon name="image" size={14}/>{draft.art?'Change artwork':'Add player artwork'}</button>
            {#if draft.art}<button type="button" class="btn small ghost" onclick={()=>{if(draft)draft.art=''}}>Remove</button>{/if}
          </div>
        {/if}
        {#if issue}<small role="alert">{issue}</small>{/if}
        <footer>
          {#if !configured(draft)}<small>Choose at least one scene element.</small>{/if}
          <button class="btn small ghost" type="button" disabled={busy} onclick={()=>draft=undefined}>Cancel</button>
          <button class="btn small primary" type="submit" disabled={busy||!draft.name.trim()||!configured(draft)}>{mapped?'Save tools':'Save scene'}</button>
        </footer>
      </form>
    {/if}
  </section>
{/if}
<style>
  section{margin-bottom:12px;container-type:inline-size;font:13px var(--font-ui)}
  header,h3,.row,footer,.art{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  h3{font:600 18px var(--font-display);margin:0;color:var(--h2)}
  header{justify-content:space-between}
  .row{border-bottom:1px solid var(--line);padding:9px 0}
  .name{flex:1;min-width:120px;overflow-wrap:anywhere}
  small{display:block;font-size:12px;line-height:1.5;color:var(--ink-2)}
  .panel{padding:14px;display:grid;gap:12px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--bg-raised);margin-block:6px}
  .fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  label{display:grid;min-width:0;gap:4px;font-weight:600}
  .input{width:100%;min-width:0;font-weight:400}
  footer{justify-content:flex-end}
  footer small{margin-right:auto}
  img{max-width:100%;max-height:180px;object-fit:contain}
  .art img{max-height:60px}
  [role=alert]{color:var(--danger)}
  @container(max-width:430px){.fields{grid-template-columns:minmax(0,1fr)}}
</style>
