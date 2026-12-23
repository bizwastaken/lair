<script lang="ts">
  import {app} from '../store.svelte';
  import {toolkit,showTool} from '../toolkit.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {api} from '../api';
  import StarterNote from './StarterNote.svelte';
  import {compendium,crOf,xpOf,vitals,type Entry} from './compendium.svelte';
  import {initiative} from './initiative.svelte';
  import {drawer} from './reference.svelte';
  import {budget,type Encounter} from './tableMath';
  import Budget from './Budget.svelte';
  import JoinParty from './JoinParty.svelte';
  import Icon from '../components/Icon.svelte';
  initiative.sync();
  compendium.load();
  let id=$state(''),name=$state(''),q=$state(''),levels=$state(''),foes=$state<Encounter['foes']>([]);
  let details=$state(false),joining=$state(false);
  const saved=$derived((app.settings.encountersV1 as Encounter[]|undefined)??[]);
  let selected=$state<string[]|undefined>();
  let ranks=$state<Record<string,number>>({});
  let revision=0;
  const manual=$derived(levels.split(/[, ]+/).map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=20));
  const party=$derived(selected?selected.map(id=>ranks[id]??1):manual);
  const invalid=$derived(!selected&&levels.trim()!==''&&levels.trim().split(/[, ]+/).length!==party.length);
  const roster=$derived(foes.map(f=>({...f,entry:compendium.bySlug(f.slug)})));
  const xp=$derived(roster.reduce((sum,r)=>sum+(r.entry?xpOf(r.entry)*r.count:0),0));
  const ready=$derived(!!foes.length&&!roster.some(r=>!r.entry));
  const members=$derived(app.pages.filter(p=>p.subtype==='Party member'));
  const limits=$derived(budget(party,xp));
  const all=$derived(compendium.entries.filter(e=>e.kind==='monster'));
  const typeOf=(e:Entry)=>String(e.data.type?.type??e.data.type??'');
  const sizes:Record<string,string>={T:'Tiny',S:'Small',M:'Medium',L:'Large',H:'Huge',G:'Gargantuan'};
  const sizeOf=(e:Entry)=>[e.data.size??[]].flat().map(k=>sizes[k]??String(k));
  const ratings=['0','1/8','1/4','1/2',...Array.from({length:30},(_,i)=>String(i+1))];
  let type=$state(''),source=$state(''),size=$state(''),low=$state(''),high=$state(''),page=$state(0);
  const matches=$derived.by(()=>{
    const query=q.trim().toLowerCase();
    return all.filter(e=>{
      const rank=ratings.indexOf(crOf(e));
      return (!source||e.source===source)&&(!type||typeOf(e)===type)&&(!size||sizeOf(e).includes(size))
        &&(!low||rank>=ratings.indexOf(low))&&(!high||rank>=0&&rank<=ratings.indexOf(high))
        &&(!query||e.name.toLowerCase().includes(query));
    }).sort((a,b)=>Number(b.name.toLowerCase()===query)-Number(a.name.toLowerCase()===query)||(app.prefs.encounterSort==='cr'?ratings.indexOf(crOf(a))-ratings.indexOf(crOf(b)):0)||a.name.localeCompare(b.name));
  });
  const rows=$derived(app.prefs.encounterRows);
  const start=$derived(Math.min(page,Math.max(0,Math.ceil(matches.length/rows)-1))*rows);
  async function fromParty(){
    const ticket=++revision;
    const roster=members.slice();
    const pages=await Promise.all(roster.map(p=>api.getPage(p.id)));
    if(ticket!==revision)return;
    ranks=Object.fromEntries(roster.map((p,i)=>[p.id,levelOf(pages[i]?.props.level)]));
    selected=roster.map(p=>p.id);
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
  function resetFilters(){page=0;type=source=size=low=high=q=''}
  const initial=()=>saved.find(e=>e.id===toolkit.encounter);
  load(initial());
  toolkit.encounter=undefined;
  $effect(()=>{if(toolkit.encounter){load(initial());toolkit.encounter=undefined}});
  function load(e?:Encounter){
    id=e?.id??'';name=e?.name??'';foes=e?.foes.map(f=>({...f}))??[];levels=e?.levels.join(', ')??'';q='';page=0;
    revision++;joining=false;
    selected=e?.memberIds?.slice();
    ranks=Object.fromEntries((selected??[]).map((member,i)=>[member,levelOf(e?.levels[i])]));
    if(!e&&members.length&&app.prefs.encounterParty)void fromParty();
  }
  function add(e:Entry){
    const row=foes.find(f=>f.slug===e.slug);
    if(row)row.count=Math.min(20,row.count+1);
    else foes.push({slug:e.slug,count:1});
  }
  async function save(){
    id||=crypto.randomUUID();
    const enc={name:name.trim(),id,foes:$state.snapshot(foes),levels:party,memberIds:selected?.slice()};
    await app.setSetting('encountersV1',[enc,...saved.filter(s=>s.id!==id)]);
    app.notify('Encounter updated');
  }
  async function deploy(start=false,joined=selected){
    if(!ready)return;
    if(start&&!joined&&members.length){joining=true;return}
    joining=false;
    await initiative.addEncounter(roster.map(r=>({entry:r.entry!,count:r.count})),start,joined,selected?party:undefined);
    drawer.close();showTool('Initiative');
  }
</script>
<div class="builder">
  <article>
  <div class="line">
    <select class="input" aria-label="Saved encounters" value={id} onchange={e=>load(saved.find(s=>s.id===e.currentTarget.value))}>
      <option value="">New encounter</option>
      {#each saved as s}<option value={s.id}>{s.name}</option>{/each}
    </select>
    {#if id}<button class="btn small" onclick={duplicate}><Icon name="copy" size={14}/>Duplicate</button><button class="btn small" onclick={e=>showMenu(e,[{label:'Delete encounter',danger:true,confirm:true,run:async()=>{await app.setSetting('encountersV1',saved.filter(s=>s.id!==id));load()}}])}>Delete</button>{/if}
  </div>
  <label>Encounter name<input class="input" placeholder="Ambush on the road" bind:value={name}/></label>
  <h3>Opponents <small>{foes.reduce((n,f)=>n+f.count,0)} creatures · {xp.toLocaleString()} XP</small></h3>
  {#each roster as r,i (r.slug)}
    <div class="line foe">
      <button class="btn icon ghost" disabled={r.count===1} aria-label={'Decrease '+r.entry?.name} onclick={()=>foes[i].count--}>−</button>
      <input type="number" aria-label={'Count of '+r.entry?.name} class="input" min="1" max="20" value={r.count} onchange={e=>{foes[i].count=Math.min(20,Math.max(1,Math.trunc(+e.currentTarget.value)));e.currentTarget.value=String(foes[i].count)}}/>
      <button class="btn icon ghost" disabled={r.count===20} aria-label={'Increase '+r.entry?.name} onclick={()=>foes[i].count++}><Icon name="plus" size={14}/></button>
      {#if r.entry}
        {@const v=vitals(r.entry)}
        <button class="name" onclick={()=>drawer.showEntry(r.entry!)}>{r.entry.name}<small>AC {v.ac} · HP {v.hp} · CR {v.cr}</small></button>
        <small>{(xpOf(r.entry)*r.count).toLocaleString()} XP</small>
      {:else}<span>Unavailable · {r.slug}</span>{/if}
      <button class="btn icon ghost" aria-label="Remove creature" onclick={()=>foes.splice(i,1)}><Icon name="x" size={15}/></button>
    </div>
  {:else}<small>Choose creatures below to build your encounter.</small>{/each}
  <div class="line">
    <button class="btn small" disabled={!name.trim()||invalid||!ready} onclick={save}>Save encounter</button>
    <button class="btn small" disabled={!ready} onclick={()=>deploy()}>Add to combat</button>
    {#if !initiative.combat.started}<button class="btn primary small" disabled={!ready||invalid} onclick={()=>deploy(true)}>Start Combat</button>{/if}
  </div>
  {#if joining&&!selected&&!initiative.combat.started}
    {#key party.join()}<JoinParty levels={party} start={ids=>deploy(true,ids)} cancel={()=>joining=false}/>{/key}
  {/if}
  <small>{initiative.combat.started?'Adds reinforcements to the current round.':selected?'Start Combat adds the selected players and keeps everyone already in initiative.':'Manual levels set the budget. Start Combat checks them against your campaign party and lets you choose who joins.'}</small>
  <h3>Find creatures
    {#if q||source||type||size||low||high}<button class="btn small ghost" onclick={resetFilters}>Clear filters</button>{/if}
  </h3>
  <StarterNote/>
  <div class="filters" oninput={()=>page=0}>
    <input class="input" type="search" placeholder="Find a creature" bind:value={q}/>
    <select class="input" aria-label="Source" bind:value={source}>
      <option value="">All sources</option>
      {#each [...new Set(all.map(e=>e.source).filter(Boolean))].sort() as key}<option>{key}</option>{/each}
    </select>
    <select class="input" aria-label="Creature type" bind:value={type}>
      <option value="">All types</option>
      {#each [...new Set(all.map(typeOf).filter(Boolean))].sort() as key}<option>{key}</option>{/each}
    </select>
    <select class="input" aria-label="Size" bind:value={size}>
      <option value="">All sizes</option>
      {#each [...new Set(all.flatMap(sizeOf))] as key}<option>{key}</option>{/each}
    </select>
    <select class="input" aria-label="Minimum CR" bind:value={low}>
      <option value="">Min CR</option>
      {#each ratings as key}<option>{key}</option>{/each}
    </select>
    <select class="input" aria-label="Maximum CR" bind:value={high}>
      <option value="">Max CR</option>
      {#each ratings as key}<option>{key}</option>{/each}
    </select>
  </div>
  <div class="line pager">
    <small>{matches.length?start+1:0}–{Math.min(start+rows,matches.length)} of {matches.length.toLocaleString()}</small>
    <button class="btn small" disabled={!start} onclick={()=>page=start/rows-1}>Previous</button>
    <button class="btn small" disabled={start+rows>=matches.length} onclick={()=>page=start/rows+1}>Next</button>
  </div>
  <div class="options">
    {#each matches.slice(start,start+rows) as e (e.slug)}
      <div>
        <button class="pick" onclick={()=>add(e)} aria-label={'Add '+e.name}>
          <Icon name="plus" size={14}/><b>{e.name}<small>{e.source}</small></b>
          <span>CR {crOf(e)||'—'}</span><span class="kind">{typeOf(e)}</span><span class="kind">{sizeOf(e).join(' or ')}</span>
          <span>{xpOf(e).toLocaleString()} XP</span>
        </button>
        <button class="btn icon ghost" aria-label={'View '+e.name} title="View statblock" onclick={()=>drawer.showEntry(e)}><Icon name="book-open" size={14}/></button>
      </div>
    {:else}<small>{compendium.status==='loading'?'Opening the compendium…':'No matching creatures.'}</small>{/each}
  </div>
  </article>
  <aside>
    <Budget levels={party} {xp}/>
    <button class="btn small reveal" aria-expanded={details||invalid} disabled={invalid} onclick={()=>details=!details}>{details?'Hide details':'Party and thresholds'}</button>
    <div class="breakdown" class:details={details||invalid}>
    {#if party.length&&!invalid}
      <dl>
        <dt>Total XP</dt><dd>{xp.toLocaleString()}</dd>
        <dt>XP per player</dt><dd>{Math.floor(xp/party.length).toLocaleString()}</dd>
      </dl>
      <h3>Thresholds</h3>
      <dl>
        <dt>Low</dt><dd>{limits.low.toLocaleString()} XP</dd>
        <dt>Moderate</dt><dd>{limits.moderate.toLocaleString()} XP</dd>
        <dt>High</dt><dd>{limits.high.toLocaleString()} XP</dd>
      </dl>
    {/if}
    <h3>Party <small>{party.length} players</small></h3>
    <div class="line">
      <button class="btn small" disabled={!members.length} aria-pressed={!!selected} onclick={fromParty}>Use campaign party</button>
      <button class="btn small" aria-pressed={!selected} onclick={manualMode}>Manual</button>
    </div>
    {#if selected}
      {#each members as m (m.id)}
        <div class="member">
          <label class="person"><input type="checkbox" checked={selected.includes(m.id)} onchange={()=>include(m.id)}/>{m.title}</label>
          <input aria-label={m.title+' level'} type="number" class="input" min="1" max="20" disabled={!selected.includes(m.id)} value={ranks[m.id]??1} onchange={e=>{
            ranks[m.id]=levelOf(e.currentTarget.value);
            e.currentTarget.value=String(ranks[m.id]);
          }}/>
        </div>
      {/each}
      {#each selected.filter(id=>!members.some(m=>m.id===id)) as missing}
        <button class="btn small" onclick={()=>include(missing)}>Remove missing player · Level {ranks[missing]}</button>
      {/each}
    {:else}
    <label>Levels · one per character<input class="input" placeholder="3, 3, 3, 3" bind:value={levels}/></label>
    {#if invalid}<small>Enter character levels from 1 to 20.</small>
    {:else}
      {#each party as level,i}
        {@const who='Character '+(i+1)}
        <label class="member">{who}<input type="number" class="input" min="1" max="20" value={level} onchange={e=>{
          const next=party.slice();
          next[i]=Math.min(20,Math.max(1,Math.trunc(+e.currentTarget.value)));
          e.currentTarget.value=String(next[i]);levels=next.join(', ');
        }}/></label>
      {/each}
    {/if}
    {/if}
    </div>
  </aside>
</div>
<style>
  .breakdown{display:grid;gap:11px;min-width:0}
  .reveal{display:none}
  .builder{display:grid;grid-template-columns:minmax(0,1fr) 288px;gap:24px;align-items:start;font-size:13px}
  article,aside{display:grid;gap:11px;min-width:0}
  aside{background:var(--bg-raised);padding:17px;border:1px solid var(--line);border-top:3px solid var(--accent);position:sticky;top:0;max-height:calc(100dvh - 155px);overflow:auto}
  dl{display:grid;grid-template-columns:1fr auto;gap:8px;margin:3px 0;font-variant-numeric:tabular-nums}
  dd{margin:0;text-align:right;font-weight:600}
  h3{font:600 20px var(--font-display);color:var(--h1);margin:7px 0 0;border-bottom:1px solid var(--line);padding-bottom:5px}
  .line .btn[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  h3{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:5px}
  h3 small{font:12px var(--font-ui)}
  .person{display:flex;align-items:center;gap:6px;overflow-wrap:anywhere}
  .person input{accent-color:var(--accent)}
  .foe input[type=number]{width:46px;padding:6px 4px}
  .member{display:flex;align-items:center;justify-content:space-between}
  .filters{display:flex;gap:7px;flex-wrap:wrap}
  .filters input{flex-basis:100%}
  .filters select{flex:1;min-width:95px}
  .pager small{margin-right:auto}
  .options>div{display:flex;align-items:center;border-bottom:1px solid var(--line)}
  .pick{display:grid;grid-template-columns:15px 2fr .65fr 1fr 1fr .8fr;gap:7px;text-align:left;align-items:center;padding:9px 4px;flex:1;color:var(--ink)}
  .pick small{display:block;font-size:11px;font-weight:400}
  .pick b{color:var(--accent)}
  .pick span:last-child{text-align:right}
  .kind{text-transform:capitalize}
  @container(max-width:1000px){.kind{display:none}.pick{grid-template-columns:15px 2fr .65fr 1fr}}
  @container(max-width:740px){
    .builder{grid-template-columns:1fr;gap:14px}
    aside{position:static;grid-row:1;max-height:none;grid-template-columns:1fr auto;align-items:center;padding:10px}
    .reveal{display:flex}
    .breakdown{grid-column:1/-1}
    .breakdown:not(.details){display:none}
  }
  @container(max-width:480px){aside{grid-template-columns:1fr}}

  .line{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
  .line select,.name{flex:1;min-width:0}
  .name{text-align:left;color:var(--accent);font-weight:600}
  .name small{display:block;margin-top:3px;font-weight:400}
  label{display:grid;gap:5px}
  input[type=number]{width:62px}
  small{color:var(--ink-2);font-size:12px}
  .foe{padding-bottom:9px;border-bottom:1px solid var(--line)}
  .options button:hover{background:var(--accent-soft)}
</style>
