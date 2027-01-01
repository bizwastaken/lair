<script lang="ts">
  // Search on one side, the encounter on the other. Players are in it or not, and can be split between fights.
  import {app} from '../store.svelte';
  import {toolkit,showTool} from '../toolkit.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {untrack} from 'svelte';
  import {api} from '../api';
  import {askName} from '../naming.svelte';
  import {wayfarer} from './wayfarer.svelte';
  import WayfarerDialog from './WayfarerDialog.svelte';
  import StarterNote from './StarterNote.svelte';
  import {compendium,crOf,xpOf,vitals,type Entry} from './compendium.svelte';
  import {initiative} from './initiative.svelte';
  import {drawer} from './reference.svelte';
  import {budget,type Encounter,type EncounterDraft} from './tableMath';
  import Budget from './Budget.svelte';
  import type {Player} from './webParty';
  import JoinParty from './JoinParty.svelte';
  import Icon from '../components/Icon.svelte';
  let {carried}:{/** What was being built before switching between the old and new builder. */ carried?:EncounterDraft}=$props();
  initiative.sync();
  compendium.load();
  let id=$state(''),name=$state(''),q=$state(''),levels=$state(''),foes=$state<Encounter['foes']>([]);
  let joining=$state(false),filtering=$state(false),sync=$state(false),budgeting=$state(false);
  /** Who goes to a second fight, while the DM is choosing. */
  let split=$state<string[]>();
  const saved=$derived((app.settings.encountersV1 as Encounter[]|undefined)??[]);
  let selected=$state<string[]|undefined>();
  let ranks=$state<Record<string,number>>({});
  let revision=0;
  /** A Wayfarer player's level follows their sheet. Anyone else has the one typed here. */
  function rankOf(id:string){
    const p=initiative.players.find(p=>p.id===id);
    return (p&&initiative.sheetLevel(p))??ranks[id]??1;
  }
  const manual=$derived(levels.split(/[, ]+/).map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=20));
  // Sitting out wins over a tick, and the tick is kept for when they return.
  const active=$derived(selected?.filter(id=>!initiative.sitsOut(id)));
  const party=$derived(active?active.map(rankOf):manual);
  const invalid=$derived(!selected&&levels.trim()!==''&&levels.trim().split(/[, ]+/).length!==party.length);
  const roster=$derived(foes.map(f=>({...f,entry:compendium.prepared(f)})));
  const xp=$derived(roster.reduce((sum,r)=>sum+(r.entry?xpOf(r.entry)*r.count:0),0));
  const ready=$derived(!!foes.length&&!roster.some(r=>!r.entry));
  const members=$derived(initiative.players);
  const limits=$derived(budget(party,xp));
  const all=$derived(compendium.entries.filter(e=>e.kind==='monster'));
  const typeOf=(e:Entry)=>String(e.data.type?.type??e.data.type??'');
  const sizes:Record<string,string>={T:'Tiny',S:'Small',M:'Medium',L:'Large',H:'Huge',G:'Gargantuan'};
  const sizeOf=(e:Entry)=>[e.data.size??[]].flat().map(k=>sizes[k]??String(k));
  const ratings=['0','1/8','1/4','1/2',...Array.from({length:30},(_,i)=>String(i+1))];
  let type=$state(''),source=$state(''),size=$state(''),low=$state(''),high=$state(''),shown=$state(30);
  const matches=$derived.by(()=>{
    const query=q.trim().toLowerCase();
    return all.filter(e=>{
      const rank=ratings.indexOf(crOf(e));
      return (!source||e.source===source)&&(!type||typeOf(e)===type)&&(!size||sizeOf(e).includes(size))
        &&(!low||rank>=ratings.indexOf(low))&&(!high||rank>=0&&rank<=ratings.indexOf(high))
        &&(!query||e.name.toLowerCase().includes(query));
    }).sort((a,b)=>Number(b.name.toLowerCase()===query)-Number(a.name.toLowerCase()===query)||(app.prefs.creatureSort==='cr'?ratings.indexOf(crOf(a))-ratings.indexOf(crOf(b)):0)||a.name.localeCompare(b.name));
  });
  const filters=$derived([source,type,size,low,high].filter(Boolean).length);
  const inside=$derived(members.filter(m=>active?.includes(m.id)));
  const outside=$derived(members.filter(m=>!active?.includes(m.id)));
  /** Put someone in this encounter. Someone sitting out comes back for it. */
  async function bringIn(p:Player){
    if(!(p.id in ranks))[ranks[p.id]]=await initiative.levels([p]);
    if(selected&&!selected.includes(p.id))selected=[...selected,p.id];
    if(initiative.sitsOut(p.id))await initiative.sitOut(p,false);
  }
  function addPlayers(e:MouseEvent){
    const ready=outside.filter(p=>!initiative.sitsOut(p.id));
    showMenu(e,[
      ...(ready.length>1?[{label:'Everyone',icon:'users',run:async()=>{for(const p of ready)await bringIn(p)}},{sep:true}]:[]),
      ...outside.map(p=>({label:p.title,keep:true,hint:initiative.sitsOut(p.id)?'Excluded':'',
        on:()=>!!active?.includes(p.id),run:()=>active?.includes(p.id)?include(p.id):bringIn(p)})),
    ]);
  }
  async function fromParty(){
    const ticket=++revision;
    const roster=members;
    const found=await initiative.levels(roster);
    if(ticket!==revision)return;
    ranks=Object.fromEntries(roster.map((p,i)=>[p.id,found[i]]));
    selected=roster.map(p=>p.id).filter(id=>!initiative.sitsOut(id));
  }
  function levelOf(value:unknown){
    return Math.min(20,Math.max(1,Math.trunc(Number(value))||1));
  }
  function manualMode(){
    revision++;
    levels=party.join(', ');
    selected=undefined;
  }
  function include(member:string){
    if(!selected)return;
    selected=selected.includes(member)?selected.filter(id=>id!==member):[...selected,member];
  }
  function duplicate(){
    id='';
    name=name.trim()+' (copy)';
  }
  function resetFilters(){shown=30;type=source=size=low=high=''}
  const initial=()=>saved.find(e=>e.id===toolkit.encounter);
  load(initial());
  toolkit.encounter=undefined;
  untrack(()=>{if(carried)resume(carried)});
  $effect(()=>{if(toolkit.encounter){load(initial());toolkit.encounter=undefined}});
  function load(e?:Encounter){
    id=e?.id??'';name=e?.name??'';foes=e?.foes.map(f=>({...f}))??[];levels=e?.levels.join(', ')??'';q='';shown=30;
    revision++;joining=false;split=undefined;
    selected=e?.memberIds&&initiative.currentIds(e.memberIds);
    ranks=Object.fromEntries((selected??[]).map((member,i)=>[member,levelOf(e?.levels[i])]));
    if(!e&&members.length)void fromParty();
  }
  export function draft():EncounterDraft{
    return $state.snapshot({id,name,q,levels,foes,selected,ranks});
  }
  function resume(d:EncounterDraft){
    ({id,name,q,foes}=d);
    // Nobody chosen yet, so the party load() is fetching still applies.
    if(!d.selected&&!d.levels.trim())return;
    revision++;
    ({levels,selected,ranks}=d);
  }
  // Players who come across from Wayfarer while this is open join a new encounter's party.
  let known=untrack(()=>members.map(p=>p.id));
  $effect(()=>{
    const now=members;
    untrack(()=>{
      const before=known,fresh=now.filter(p=>!before.includes(p.id));
      known=now.map(p=>p.id);
      if(id)return;
      if(!selected){if(!before.length&&fresh.length&&!levels.trim())void fromParty();return}
      const left=before.filter(id=>!known.includes(id));
      if(left.length)selected=selected.filter(id=>!left.includes(id));
      if(!fresh.length)return;
      const ticket=++revision;
      void initiative.levels(fresh).then(found=>{
        if(ticket!==revision||!selected)return;
        ranks={...ranks,...Object.fromEntries(fresh.map((p,i)=>[p.id,found[i]]))};
        selected=[...new Set([...selected,...fresh.map(p=>p.id).filter(id=>!initiative.sitsOut(id))])];
      });
    });
  });
  function add(e:Entry){
    const row=foes.find(f=>f.slug===e.slug);
    if(row)row.count=Math.min(20,row.count+1);
    else foes.push({slug:e.slug,count:1,version:e.version});
  }
  const outdated=$derived(foes.some(foe=>compendium.hasUpdate(foe)));
  function updateRoster(){
    foes=foes.map(foe=>compendium.latest(foe));
  }
  async function save(){
    if(!name.trim()){
      const given=await askName({kind:'encounter',icon:'swords'});
      if(!given)return;
      name=given;
    }
    id||=crypto.randomUUID();
    const enc={name:name.trim(),id,foes:$state.snapshot(foes),levels:selected?selected.map(rankOf):party,memberIds:selected?.slice()};
    await app.setSetting('encountersV1',[enc,...saved.filter(s=>s.id!==id)]);
    app.notify('Encounter saved.');
  }
  /** Offer whoever isn't busy in a fight already under way. */
  function splitOff(){
    split=(active??members.map(m=>m.id)).filter(id=>{
      const p=members.find(m=>m.id===id);
      return p&&!initiative.sitsOut(id)&&!initiative.rowOf(p)&&!initiative.elsewhere(p);
    });
  }
  async function second(){
    if(!ready||!split)return;
    const people=split,levels=people.map(rankOf);
    split=undefined;
    await initiative.addEncounter(roster.map(r=>({entry:r.entry!,count:r.count})),true,people,selected?levels:undefined,name,true);
    drawer.close();showTool('Initiative');
  }
  function encounterMenu(e:MouseEvent){
    showMenu(e,[
      {label:'Duplicate',icon:'copy',run:duplicate},
      {label:'Delete encounter',icon:'trash-2',danger:true,confirm:true,run:async()=>{await app.setSetting('encountersV1',saved.filter(s=>s.id!==id));load()}},
    ]);
  }
  async function deploy(start=false,joined=active){
    if(!ready)return;
    if(start&&!joined&&members.length){joining=true;return}
    joining=false;
    await initiative.addEncounter(roster.map(r=>({entry:r.entry!,count:r.count})),start,joined,selected?party:undefined,name);
    drawer.close();showTool('Initiative');
  }
</script>
{#snippet person(m:Player)}
  {@const away=initiative.elsewhere(m)}
  <li>
    <span class="who"><b>{m.title}</b>{#if away}<small>In {away.name}</small>{/if}</span>
    {#if initiative.sheetLevel(m)}<span class="level" title="From their Wayfarer sheet">Lv<b>{rankOf(m.id)}</b></span>
    {:else}<label class="level">Lv<input aria-label={m.title+' level'} type="number" min="1" max="20" value={ranks[m.id]??1} onchange={e=>{ranks[m.id]=levelOf(e.currentTarget.value);e.currentTarget.value=String(ranks[m.id])}}/></label>{/if}
    <button class="btn icon ghost" title={'Remove '+m.title} aria-label={'Remove '+m.title} onclick={()=>include(m.id)}><Icon name="x" size={14}/></button>
  </li>
{/snippet}
<div class="builder">
  <section class="find" aria-label="Find creatures">
    <div class="search">
      <Icon name="search" size={15}/>
      <input type="search" aria-label="Find a creature" placeholder="Find a creature" bind:value={q} oninput={()=>shown=30} onkeydown={e=>{if(e.key==='Enter'&&q.trim()&&matches[0])add(matches[0])}}/>
    </div>
    <div class="line">
      <button class="btn small ghost" aria-expanded={filtering} onclick={()=>filtering=!filtering}><Icon name="sliders-horizontal" size={14}/>Filters{filters?' ('+filters+')':''}</button>
      {#if filters}<button class="btn small ghost" onclick={resetFilters}>Clear</button>{/if}
      <small class="grow">{matches.length.toLocaleString()} creatures</small>
      <button class="btn small ghost" onclick={()=>void app.setPref('creatureSort',app.prefs.creatureSort==='cr'?'name':'cr')}>{app.prefs.creatureSort==='cr'?'Sort by name':'Sort by CR'}</button>
    </div>
    {#if filtering}
      <div class="filters" oninput={()=>shown=30}>
        <select class="input" aria-label="Minimum CR" bind:value={low}><option value="">Lowest CR</option>{#each ratings as key}<option>{key}</option>{/each}</select>
        <select class="input" aria-label="Maximum CR" bind:value={high}><option value="">Highest CR</option>{#each ratings as key}<option>{key}</option>{/each}</select>
        <select class="input" aria-label="Creature type" bind:value={type}><option value="">All types</option>{#each [...new Set(all.map(typeOf).filter(Boolean))].sort() as key}<option>{key}</option>{/each}</select>
        <select class="input" aria-label="Size" bind:value={size}><option value="">All sizes</option>{#each [...new Set(all.flatMap(sizeOf))] as key}<option>{key}</option>{/each}</select>
        <select class="input" aria-label="Source" bind:value={source}><option value="">All sources</option>{#each [...new Set(all.map(e=>e.source).filter(Boolean))].sort() as key}<option>{key}</option>{/each}</select>
      </div>
    {/if}
    <StarterNote/>
    <ul class="results">
      {#each matches.slice(0,shown) as e (e.slug)}
        {@const count=foes.find(f=>f.slug===e.slug)?.count}
        <li>
          <button class="pick" aria-label={'Add '+e.name} onclick={()=>add(e)}>
            {#if count}<i>{count}</i>{:else}<Icon name="plus" size={14}/>{/if}
            <span class="what"><b>{e.name}</b><small>{[sizeOf(e).join(' or '),typeOf(e)].filter(Boolean).join(' ')}</small></span>
            <span class="cr">CR {crOf(e)||'—'}</span><span class="xp">{xpOf(e).toLocaleString()} XP</span>
          </button>
          <button class="btn icon ghost" aria-label={'View '+e.name} title="View statblock" onclick={()=>drawer.showEntry(e)}><Icon name="book-open" size={14}/></button>
        </li>
      {:else}<li class="none">{compendium.status==='loading'?'Opening the compendium…':'No matching creatures.'}</li>{/each}
    </ul>
    {#if matches.length>shown}<button class="btn small" onclick={()=>shown+=60}>Show more</button>{/if}
  </section>

  <section class="card" aria-label="Encounter">
    <div class="line">
      <select class="input" aria-label="Saved encounters" value={id} onchange={e=>load(saved.find(s=>s.id===e.currentTarget.value))}>
        <option value="">New encounter</option>
        {#each saved as s}<option value={s.id}>{s.name}</option>{/each}
      </select>
      {#if id}<button class="btn icon ghost" title="Encounter options" aria-label="Encounter options" onclick={encounterMenu}><Icon name="ellipsis" size={16}/></button>{/if}
    </div>
    <input class="title" aria-label="Encounter name" placeholder="Name this encounter" bind:value={name}/>
    {#if outdated}
      <button class="btn small" onclick={updateRoster}>Update from Library</button>
    {/if}
    <Budget levels={party} {xp}/>

    <h3>Creatures {#if foes.length}<small>{foes.reduce((n,f)=>n+f.count,0)}</small>{/if}</h3>
    <ul>
      {#each roster as r,i (r.slug)}
        <li>
          <button class="step" disabled={r.count===1} aria-label={'Decrease '+r.entry?.name} onclick={()=>foes[i].count--}>−</button>
          <input class="count" type="number" aria-label={'Count of '+r.entry?.name} min="1" max="20" value={r.count} onchange={e=>{foes[i].count=Math.min(20,Math.max(1,Math.trunc(+e.currentTarget.value)));e.currentTarget.value=String(foes[i].count)}}/>
          <button class="step" disabled={r.count===20} aria-label={'Increase '+r.entry?.name} onclick={()=>foes[i].count++}>+</button>
          {#if r.entry}
            {@const v=vitals(r.entry)}
            <button class="foe" onclick={()=>drawer.showEntry(r.entry!)}><b>{r.entry.name}</b><small>AC {v.ac} · HP {v.hp} · {(xpOf(r.entry)*r.count).toLocaleString()} XP</small></button>
          {:else}<span class="foe">Unavailable · {r.slug}</span>{/if}
          <button class="btn icon ghost" aria-label={'Remove '+(r.entry?.name??'creature')} onclick={()=>foes.splice(i,1)}><Icon name="x" size={14}/></button>
        </li>
      {:else}<li class="none">No creatures added.</li>{/each}
    </ul>

    {#if selected}
      <h3>Players <small>{inside.length}</small></h3>
      <ul>{#each inside as m (m.id)}{@render person(m)}{:else}<li class="none">No players added.</li>{/each}</ul>
      {#each selected.filter(id=>!members.some(m=>m.id===id)) as missing}
        <button class="btn small" onclick={()=>include(missing)}>Remove missing player · Level {rankOf(missing)}</button>
      {/each}
      <div class="line">
        {#if outside.length}<button class="btn small" aria-haspopup="menu" onclick={addPlayers}><Icon name="plus" size={14}/>Add player</button>{/if}
        {#if !wayfarer.linked&&api.backend==='sqlite'&&app.moduleOn('wayfarer')}<button class="btn small ghost" onclick={()=>sync=true}>Connect Wayfarer</button>{/if}
        <button class="btn small ghost" title="Plan for a party that isn’t in your campaign" onclick={manualMode}>Use levels instead</button>
      </div>
    {:else}
      <h3>Party levels</h3>
      <input class="input" aria-label="Levels, one per character" placeholder="3, 3, 3, 3" bind:value={levels}/>
      {#if invalid}<small class="wrong">Enter character levels from 1 to 20, with commas between them.</small>{/if}
      {#if members.length}<div class="line"><button class="btn small ghost" onclick={fromParty}>Use campaign party</button></div>{/if}
    {/if}

    {#if party.length&&!invalid}
      <button class="btn small ghost" aria-expanded={budgeting} onclick={()=>budgeting=!budgeting}>{budgeting?'Hide XP details':'XP details'}</button>
      {#if budgeting}
        <dl>
          <dt>Low</dt><dd>{limits.low.toLocaleString()} XP</dd>
          <dt>Moderate</dt><dd>{limits.moderate.toLocaleString()} XP</dd>
          <dt>High</dt><dd>{limits.high.toLocaleString()} XP</dd>
          <dt>For each player</dt><dd>{Math.floor(xp/party.length).toLocaleString()} XP</dd>
        </dl>
      {/if}
    {/if}

    <footer>
      {#if split}
        <h3>Players in this fight</h3>
        <ul>
          {#each members.filter(m=>!initiative.sitsOut(m.id)) as m (m.id)}
            {@const away=initiative.elsewhere(m)?.name??(initiative.rowOf(m)?initiative.combat.name??'the fight on screen':'')}
            <li><label class="join"><input type="checkbox" checked={split.includes(m.id)} onchange={()=>split=split?.includes(m.id)?split.filter(id=>id!==m.id):[...split??[],m.id]}/><b>{m.title}</b>{#if away}<small>{split.includes(m.id)?'Leaves ':'In '}{away}</small>{/if}</label></li>
          {/each}
        </ul>
        <div class="line"><button class="btn ghost" onclick={()=>split=undefined}>Cancel</button><button class="btn primary grow" onclick={second}>Start second fight</button></div>
      {:else if joining&&!selected&&!initiative.combat.started}
        {#key party.join()}<JoinParty levels={party} start={ids=>deploy(true,ids)} cancel={()=>joining=false}/>{/key}
      {:else}
        {#if initiative.combat.started}
          <button class="btn primary" disabled={!ready} onclick={()=>deploy()}>Add to {initiative.combat.name??'this fight'}</button>
          <button class="btn" disabled={!ready} onclick={splitOff}>Start a second fight</button>
        {:else}
          <button class="btn primary" disabled={!ready||invalid} onclick={()=>deploy(true)}>Start Combat</button>
          <button class="btn" disabled={!ready} title="Puts them in Initiative without starting" onclick={()=>deploy()}>Add to Initiative</button>
        {/if}
        <button class="btn" disabled={!ready||invalid} onclick={save}>Save</button>
      {/if}
    </footer>
  </section>
</div>
{#if sync}<WayfarerDialog combat={initiative.combat} close={()=>sync=false}/>{/if}
<style>
  .builder{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,360px);gap:22px;align-items:start;font-size:13px}
  section{display:grid;gap:9px;min-width:0;align-content:start}
  .find>.btn{justify-self:center}
  .card{position:sticky;top:0;max-height:calc(100dvh - 205px);overflow:auto;padding:15px 16px 0;background:var(--bg-raised);border:1px solid var(--line);border-top:3px solid var(--accent)}
  .search{display:flex;align-items:center;gap:9px;padding:0 12px;color:var(--ink-3);background:var(--bg-input);border:1px solid var(--line-strong);border-radius:var(--radius-sm)}
  .search:focus-within{border-color:var(--accent)}
  .search input{flex:1;min-width:0;padding:11px 0;font-size:15px;color:var(--ink);background:none;border:0;outline:0}
  .line{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .line select{flex:1;min-width:0}
  .grow{flex:1}
  .filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:6px}
  ul{list-style:none;margin:0;padding:0;min-width:0}
  li{display:flex;align-items:center;gap:4px;min-width:0;border-bottom:1px solid var(--line)}
  small{color:var(--ink-2);font-size:12px}
  .none{padding:7px 0;color:var(--ink-2);border:0}
  .pick{flex:1;min-width:0;display:grid;grid-template-columns:22px minmax(0,1fr) 58px 84px;align-items:center;gap:8px;padding:8px 4px;text-align:left;color:var(--ink)}
  .pick:hover,.foe:is(button):hover{background:var(--accent-soft)}
  .pick>:global(svg){color:var(--accent);justify-self:center}
  .pick i{min-width:20px;padding:1px 4px;text-align:center;font:600 12px var(--font-ui);color:var(--accent-ink);background:var(--accent);border-radius:9px}
  .what{min-width:0}
  .what b,.what small,.foe b,.foe small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .what small{text-transform:capitalize}
  .xp,.cr{text-align:right;font-variant-numeric:tabular-nums;color:var(--ink-2)}
  .title{width:100%;padding:2px 0;font:600 23px/1.2 var(--font-display);color:var(--ink);background:none;border:0;border-bottom:1px solid transparent;outline:0}
  .title:focus{border-bottom-color:var(--accent)}
  .title::placeholder{color:var(--ink-3)}
  h3{display:flex;align-items:baseline;gap:7px;margin:8px 0 0;font:600 17px var(--font-display);color:var(--h2)}
  .step{width:22px;height:26px;color:var(--accent);font-size:16px}
  .step:disabled{color:var(--ink-4)}
  .count,.level input{width:32px;padding:3px 0;text-align:center;color:var(--ink);background:var(--bg-input);border:1px solid var(--line);border-radius:var(--radius-sm);appearance:textfield}
  .count::-webkit-inner-spin-button,.level input::-webkit-inner-spin-button{appearance:none}
  .foe{flex:1;min-width:0;padding:6px 5px;text-align:left}
  .foe b{color:var(--accent)}
  .who{flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:7px 4px;text-align:left;color:var(--ink)}
  .who b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .who small{margin-left:auto;text-align:right}
  .level{display:flex;align-items:center;gap:4px;font-size:12px;color:var(--ink-2)}
  .wrong{color:var(--danger)}
  dl{display:grid;grid-template-columns:1fr auto;gap:5px;margin:0;font-variant-numeric:tabular-nums}
  dd{margin:0;text-align:right;font-weight:600}
  footer{position:sticky;bottom:0;display:flex;flex-wrap:wrap;gap:7px;margin:6px -16px 0;padding:11px 16px;background:var(--bg-raised);border-top:1px solid var(--line)}
  footer>.primary{flex:1 1 100%;justify-content:center}
  footer>.btn:not(.primary){flex:1 1 auto;justify-content:center;white-space:nowrap}
  footer ul,footer .line{flex:1 1 100%}
  footer h3{margin:0}
  .join{display:flex;align-items:center;gap:8px;flex:1;padding:6px 0}
  .join input{accent-color:var(--accent)}
  .join small{margin-left:auto}
  .line .primary{justify-content:center}
  @container(max-width:760px){.builder{grid-template-columns:minmax(0,1fr) minmax(250px,290px);gap:14px}.xp{display:none}.pick{grid-template-columns:22px minmax(0,1fr) 54px}}
  @container(max-width:560px){.builder{grid-template-columns:1fr}.results{max-height:36dvh;overflow-y:auto}.card{position:static;max-height:none}}
</style>
