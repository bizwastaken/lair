<script lang="ts">
  // Initiative tracker: the party comes from their pages, creatures from the
  // compendium. Type a number in the HP box and press Enter to deal damage,
  // +5 to heal, or t5 for temporary hit points. Sums such as 8+5 or 27/2 work too.
  import { api } from '../api';
  import { wayfarer } from '../tools/wayfarer.svelte';
  import Icon from '../components/Icon.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import { app } from '../store.svelte';
  import { compendium, xpOf, crOf, type Entry } from '../tools/compendium.svelte';
  import { drawer } from '../tools/reference.svelte';
  import { initiative, type Combatant } from '../tools/initiative.svelte';
  import { signed } from '../tools/dice';
  import {readAmount} from '../tools/damage';
  import FightTabs from './FightTabs.svelte';
  import {online} from '../tools/players';
  import CombatantPanel from './CombatantPanel.svelte';

  import {showTool} from '../toolkit.svelte';
  import Budget from '../tools/Budget.svelte';
  import WayfarerDialog from '../tools/WayfarerDialog.svelte';
  import BasicCreatures from '../tools/BasicCreatures.svelte';
  import InitiativeSetup from '../tools/InitiativeSetup.svelte';
  import {describeChange} from '../tools/combatLog';
  import {type Encounter} from '../tools/tableMath';
  import {onDestroy,tick} from 'svelte';
  import {award} from '../tools/tableMath';
  let {inspect,paired=false}:{inspect?:(slug:string)=>void; paired?:boolean}=$props();
  let list:HTMLOListElement;
  // Keep the turn in view inside the roster, without scrolling the underlying note.
  $effect(()=>{
    const id=initiative.current?.id;
    if(!id||!list)return;
    function reveal(){
      const row=list.querySelector<HTMLElement>('.turn');
      if(!row)return;
      const bounds=list.getBoundingClientRect(),rect=row.getBoundingClientRect();
      if(rect.top<bounds.top)list.scrollTop+=rect.top-bounds.top;
      else if(rect.bottom>bounds.bottom)list.scrollTop+=rect.bottom-bounds.bottom;
    }
    const observer=new ResizeObserver(reveal);
    observer.observe(list);
    return ()=>observer.disconnect();
  });
  initiative.sync();
  compendium.load();
  const c = $derived(initiative.combat);
  const size=$derived({small:.88,normal:1,large:1.18}[app.prefs.fightRows]);
  let q = $state('');
  let count = $state(1);
  let searching = $state(false);
  let adding = $state(false);
  let change=$state('');
  let dragged=$state('');
  let search=$state<HTMLInputElement>();
  let sync=$state(false);
  const changes=$derived((c.log??[]).filter(v=>c.list.some(x=>x.id===v.member)));
  let starting=$state(false);
  const party=$derived(initiative.players);
  async function start(){
    if(starting)return;
    starting=true;
    try{await initiative.begin(uid)}finally{starting=false}
  }
  // The pop-up belongs to the window its Start button is in.
  const uid=$props.id();
  onDestroy(()=>{if(initiative.setup===uid)initiative.setup=''});
  async function askPlayers(){
    try{await initiative.ask()}
    catch(e){app.notify('Could not ask players to roll. '+String(e),'error')}
  }
  const unrolled=$derived(c.list.filter(x=>x.side==='party'&&x.init==null));
  function note(x:Combatant){
    if(x.side==='party')return x.init==null&&x.character&&wayfarer.asked.includes(x.character)?'Rolling…':'';
    if(!x.summon)return '';
    const owner=c.list.find(o=>o.side==='party'&&o.character===x.summon!.owner)?.name;
    return (owner?owner+'’s summon':'Summon')+(x.init==null&&!x.summon.follows&&wayfarer.linked&&(c.started||wayfarer.requested)?' · Rolling…':'');
  }
  function players(e:MouseEvent){
    showMenu(e,[
      {head:'Players in this fight',icon:'users'},
      {label:'Add everyone',icon:'plus',disabled:!initiative.ready.length,run:()=>initiative.addParty()},
      {label:'Remove everyone',icon:'x',disabled:!c.list.some(x=>x.side==='party'),run:()=>initiative.removeParty()},
      {sep:true},
      ...party.filter(p=>!initiative.sitsOut(p.id)||initiative.rowOf(p)).map(p=>{
        return {label:p.title,on:()=>!!initiative.rowOf(p),keep:true,run:()=>{
          const member=initiative.rowOf(p);
          if(member)return initiative.remove(member.id);
          return initiative.addParty(true,[p.id]);
        }};
      }),
      {sep:true},
      {label:'Sit out until I bring them back',icon:'moon',disabled:!party.length,hint:String(party.filter(p=>initiative.sitsOut(p.id)).length||''),sub:party.map(p=>({
        label:p.title,keep:true,on:()=>initiative.sitsOut(p.id),run:()=>void initiative.sitOut(p,!initiative.sitsOut(p.id)),
      }))}
    ]);
  }
  /** Players who could be here but aren't. Someone sitting out until further notice stays in the menu. */
  const absent=$derived(c.list.length||initiative.others.length?party.filter(p=>!initiative.rowOf(p)&&!initiative.sitsOut(p.id)):[]);
  function savedEncounters(e:MouseEvent){
    const saved=(app.settings.encountersV1 as Encounter[]|undefined)??[];
    showMenu(e,[
      {label:'Encounter Builder',icon:'swords',run:()=>showTool('Encounter Builder')},
      ...saved.map(enc=>{
        const foes=enc.foes.map(f=>({...f,entry:compendium.bySlug(f.slug)!}));
        const missing=!foes.length||foes.some(f=>!f.entry);
        return {label:enc.name,icon:'layers',disabled:missing,hint:missing?'Unavailable':'Add',run:()=>initiative.addEncounter(foes,false,undefined,undefined,enc.name)};
      })
    ]);
  }
  function options(e:MouseEvent){
    showMenu(e,[
      {label:'Roll creatures',icon:'dices',disabled:!c.list.some(x=>x.side!=='party'&&x.init==null),run:()=>initiative.rollMissing()},
      {label:'Reroll creatures',icon:'dices',disabled:!c.list.some(x=>x.side!=='party'&&!x.summon),run:()=>initiative.rollCreatures()},
      {label:'Reroll creatures',hint:'One roll per type',icon:'dices',disabled:!c.list.some(x=>x.side!=='party'&&!x.summon),run:()=>initiative.rollCreatures(true)},
      {label:'Roll for missing players',icon:'users',disabled:!unrolled.length,run:()=>initiative.rollMissing(true)},
      ...(wayfarer.linked?[{label:'Ask players to roll',icon:'users',disabled:!initiative.askable.length||wayfarer.waiting.length>0,run:askPlayers}]:[]),
      {label:'Run a second fight',icon:'swords',disabled:!c.list.length&&!initiative.others.length,run:()=>initiative.add()},
      {label:'Copy encounter',icon:'copy',disabled:!c.list.length,run:async()=>{
        try{
          await navigator.clipboard.writeText(c.list.map(x=>[x.init??'—',x.name,x.hp+'/'+x.max+' HP','AC '+x.ac,...x.conditions].join(' · ')).join('\n'));
          app.notify('Encounter copied.');
        }catch{app.notify('Could not copy the encounter.','error')}
      }},
      ...(api.backend==='sqlite'&&app.moduleOn('wayfarer')?[{label:'Wayfarer sync',icon:'compass',run:()=>{sync=true}}]:[]),
      {sep:true},
      {label:'End combat',icon:'flag',disabled:!c.started,confirm:true,run:()=>initiative.end()},
      {label:'New encounter',hint:'Keep party',confirm:true,run:()=>initiative.end(true)},
      {label:'Clear tracker',confirm:true,danger:true,run:()=>initiative.clear()}
    ]);
  }
  function move(id:string,delta:number){
    const target=c.list[c.list.findIndex(x=>x.id===id)+delta];
    if(target)initiative.reorder(id,target.id,delta>0);
  }
  async function toggleSearch(){
    adding=!adding;
    await tick();
    if(adding)search?.focus();
  }
  const hits = $derived(q.trim().length >= 2 ? compendium.search(q, ['monster'], 12) : []);
  let hpEdit = $state<Record<string, string>>({});
  const HP_HINT='Type damage such as 12 or 8+5, +5 to heal, or t5 for temporary HP.';

  function focusSearch() {
    searching = true;
    compendium.load();
  }

  function add(e: Entry) {
    initiative.addCreature(e, count);
    q = '';
    count = 1;
  }

  function addTyped() {
    if (hits[0]) return add(hits[0]);
    initiative.addCustom(q);
    q = '';
  }

  function applyHp(x: Combatant) {
    const t = (hpEdit[x.id] ?? '').trim();
    if (!t) return;
    const amount=readAmount(t);
    if(!amount)return app.notify(HP_HINT);
    initiative.affect([x.id],amount);
    hpEdit[x.id] = '';
    change='';
  }

  function open(x: Combatant, e: MouseEvent) {
    const entry = initiative.entry(x);
    if (entry && inspect) inspect(entry.slug);
    else if (entry) drawer.showEntry(entry);
    else if (x.page) app.openPage(x.page, e);
  }

  let status=$state('');
  /** The condition the panel opens on. 'new' starts one of the DM's own. */
  let condition=$state(''),opened=$state(0);
  function openPanel(x:Combatant,k=''){
    editing='';change='';
    condition=k;opened++;status=x.id;
  }
  // One click on a name opens its stat block or page, so wait to see if it is the first of two.
  let single:ReturnType<typeof setTimeout>|undefined;
  function nameClick(x:Combatant,e:MouseEvent){
    clearTimeout(single);
    if(!e.detail){open(x,e);return}
    if(e.detail===1)single=setTimeout(()=>open(x,e),250);
  }
  onDestroy(()=>clearTimeout(single));
  function twice(x:Combatant,e:MouseEvent){
    if((e.target as HTMLElement).closest('.ini,.row-menu,.cond,.affect,.stats'))return;
    clearTimeout(single);
    if(status===x.id)status='';
    else openPanel(x);
  }

  function rowMenu(e: MouseEvent, x: Combatant) {
    const player=x.side==='party'?party.find(p=>initiative.rowOf(p)?.id===x.id):undefined;
    showMenu(e, [
      { head: x.name, icon: x.side === 'party' ? 'user-round' : 'skull', hint: x.max ? x.hp + '/' + x.max + ' HP' : undefined },
      ...(x.slug || x.page ? [{ label: x.slug ? 'Show stat block' : 'Open page', icon: x.slug ? 'scroll-text' : 'file-text', run: () => open(x, e) }] : []),
      {label:'Roll initiative',icon:'dices',hint:signed(x.bonus),disabled:!!x.summon?.follows,run:()=>initiative.roll(x.id)},
      {label:'Move up',icon:'arrow-up',disabled:x===c.list[0],run:()=>move(x.id,-1)},
      {label:'Move down',icon:'arrow-down',disabled:x===c.list.at(-1),run:()=>move(x.id,1)},
      { label:'Edit combat stats', icon:'pencil', run:()=>{status='';editing=x.id} },
      { label:'Hit points and conditions',icon:'heart',hint:'Double-click',run:()=>openPanel(x) },
      { label: 'Full health', icon: 'heart', run: () => initiative.update(x.id, { hp: x.max, temp: 0 }) },
      { label: x.hidden ? 'Show to players' : 'Hide from players', icon: x.hidden ? 'eye' : 'eye-off', run: () => initiative.update(x.id, { hidden: !x.hidden }) },
      ...(wayfarer.linked&&x.side!=='party'&&!x.summon?[
        {label:x.reveal?'Keep name secret':'Show name to players',icon:x.reveal?'eye-off':'eye',run:()=>initiative.show([x.id],x.reveal?undefined:'name')},
        {label:x.reveal==='stats'?'Keep HP and AC secret':'Show name, HP and AC',icon:x.reveal==='stats'?'eye-off':'eye',run:()=>initiative.show([x.id],x.reveal==='stats'?'name':'stats')},
      ]:[]),
      { sep: true },
      { label: 'Conditions', icon: 'activity', hint: x.conditions.length ? String(x.conditions.length) : undefined, sub: [...initiative.choices(x.conditions).map((k) => ({
        label: k, keep: true, on: () => !!initiative.combat.list.find((y) => y.id === x.id)?.conditions.includes(k), run: () => initiative.toggleCondition(x.id, k),
      })),{sep:true as const},{label:'New condition',icon:'plus',run:()=>openPanel(x,'new')}] },
      { sep: true },
      ...(initiative.others.length?[{label:'Send to another fight',icon:'move-right',sub:initiative.fights.filter(f=>f.id!==c.id).map(f=>({label:f.name,run:()=>initiative.send(x.id,f.id!)}))}]:[]),
      ...(player?[{label:'Sit out until I bring them back',icon:'moon',run:()=>initiative.sitOut(player)}]:[]),
      { label: player?'Leave out of this fight':'Remove from fight', icon: 'x', danger: true, run: () => initiative.remove(x.id) },
    ]);
  }

  const xp=(x:Combatant)=>{
    const e=initiative.entry(x);
    return x.xp??(e?xpOf(e):award(x.cr??''));
  };
  let editing=$state('');
  async function editHP(id:string,e:MouseEvent){
    const row=(e.currentTarget as HTMLElement).closest('li');
    change=id;
    await tick();
    row?.querySelector<HTMLInputElement>('.dmg')?.focus();
  }
</script>

<div class="init" class:paired>
  {#if initiative.others.length}<FightTabs/>{/if}
  <div class="bar">
    {#if c.paused}
      <button class="btn primary launch" onclick={()=>initiative.resume()}>Resume Combat</button>
    {:else if c.started}
      <span class="round">Round {c.round}</span>
      <button class="btn sm ghost" title="Save and pause" onclick={()=>initiative.pause()}>Pause</button>
      <button class="btn sm" title="Previous turn" onclick={() => initiative.next(-1)}><Icon name="skip-back" size={13} /></button>
      <button class="btn primary sm launch" onclick={() => initiative.next(1)}>Next turn <Icon name="skip-forward" size={13} /></button>
    {:else}
      <button class="btn primary launch" onclick={start} disabled={starting||(!c.list.length&&!party.length)}>Start Combat</button>
    {/if}
    <button class="btn icon ghost" title="Undo last change" aria-label="Undo last change" disabled={!initiative.previous} onclick={()=>initiative.undo()}><Icon name="rotate-ccw" size={15}/></button>
    {#if !c.started}<button class="btn icon ghost" title="Encounter Builder" onclick={()=>showTool('Encounter Builder')}><Icon name="swords" size={15}/></button>{/if}
    <button class="btn icon ghost" title="Encounter options" onclick={options}><Icon name="ellipsis" size={16}/></button>
  </div>
  {#if c.paused}<div class="paused" role="status">Paused · Round {c.round} · {initiative.current?.name}’s turn</div>{/if}
  {#if app.prefs.fightBudget}<Budget levels={c.list.filter(x=>x.side==='party').map(x=>x.level||1)} xp={c.list.reduce((n,x)=>n+(x.side==='foe'?xp(x):0),0)}/>{/if}

  <!-- The Dashboard shows the connection. Only trouble interrupts the tracker. -->
  {#if wayfarer.broken}
    <button class="trouble" aria-haspopup="dialog" onclick={()=>sync=true}>Wayfarer sync problem</button>
  {/if}
  {#if initiative.setup===uid}<InitiativeSetup/>{/if}
  {#if sync}
    <WayfarerDialog combat={c} close={()=>sync=false}/>
  {/if}
  {#if !paired||adding}
  <div class="add">
    <Icon name="search" size={13} />
    <input
      class="q" bind:this={search} aria-label="Add creature"
      placeholder={compendium.status === 'missing' ? 'Add a creature by name' : 'Add a creature from the compendium'}
      bind:value={q}
      onfocus={focusSearch}
      onblur={() => setTimeout(() => (searching = false), 150)}
      onkeydown={(e) => e.key === 'Enter' && addTyped()}
    />
    <input class="count" type="number" min="1" max="20" title="How many" bind:value={count} onfocus={focusSearch} onblur={() => setTimeout(() => (searching = false), 150)} onkeydown={(e) => e.key === 'Enter' && addTyped()} />
    {#if searching && hits.length}
      <div class="hits">
        {#each hits as h (h.slug)}
          <button onmousedown={(e) => e.preventDefault()} onclick={() => add(h)}>
            <span>{h.name}</span><span class="muted">CR {crOf(h) || '–'} · {h.source}</span>
          </button>
        {/each}
      </div>
    {:else if searching && compendium.status === 'loading'}
      <div class="hits"><p class="muted">Opening the compendium…</p></div>
    {/if}
  </div>

  {/if}
  <div class="row labels" style:zoom={size}>
    <span title="Initiative"><Icon name="dices" size={13}/></span><span>Name</span>
    <span title="Temporary HP"><Icon name="heart-plus" size={13}/></span>
    <span title="Hit points"><Icon name="heart" size={13}/></span>
    <span title="Armour class"><Icon name="shield" size={13}/></span>
  </div>
  <ol class="list" style:zoom={size} bind:this={list}>
    {#each c.list as x, i (x.id)}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <li class="row {x.side}" class:turn={c.started && i === c.turn} class:down={x.max > 0 && x.hp <= 0} oncontextmenu={(e) => rowMenu(e, x)} ondblclick={e=>twice(x,e)}
        ondragover={e=>{if(dragged)e.preventDefault()}}
        ondrop={e=>{
          if(!dragged)return;
          e.preventDefault();
          const rect=e.currentTarget.getBoundingClientRect();
          initiative.reorder(dragged,x.id,e.clientY>rect.top+rect.height/2);
          dragged='';
        }}>
        <input
          class="ini" aria-label={'Initiative for '+x.name}
          onkeydown={e=>{if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move(x.id,e.key==='ArrowUp'?-1:1)}}}
          type="number"
          title={`Initiative (bonus ${signed(x.bonus)})`}
          value={x.init ?? ''}
          placeholder={signed(x.bonus)}
          onchange={(e) => initiative.update(x.id, { init: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) })}
        />
        <div class="who">
          <button class="name" draggable="true" title="Double-click for hit points and conditions. Drag to reorder." ondragstart={e=>{dragged=x.id;e.dataTransfer?.setData('text/plain',x.name)}} ondragend={()=>dragged=''} onclick={(e) => nameClick(x, e)}>{x.name}{#if x.hidden}<Icon name="eye-off" size={11} />{/if}</button>
          {#if note(x)}<small class="note">{note(x)}</small>{/if}
          {#if x.conditions.length}
            <div class="conds">{#each x.conditions as k}
              {@const timer=x.timers?.[k]}
              <button class="cond" class:owed={k==='Concentrating'&&initiative.saves[x.id]} title={(initiative.conditionHelp(k)+' Click to set a timer. Right-click to remove.').trim()} onclick={()=>openPanel(x,k)}
                oncontextmenu={e=>{e.preventDefault();e.stopPropagation();initiative.toggleCondition(x.id,k)}}>
                {k}{#if timer} · {timer.rounds} {timer.ends}{/if}{#if k==='Concentrating'&&initiative.saves[x.id]} · save DC {initiative.saves[x.id]}{/if}
              </button>
            {/each}</div>
          {/if}
        </div>
        <button class="temp" title="Temporary HP" onclick={()=>editing=x.id}>{x.temp?'+'+x.temp:'—'}</button>
        {#if change===x.id}
          <input class="dmg" placeholder="± HP" aria-label={'Adjust HP for '+x.name} bind:value={hpEdit[x.id]} onblur={()=>change=''}
            onkeydown={e=>{if(e.key==='Enter')applyHp(x);else if(e.key==='Escape'){e.stopPropagation();change=''}}}/>
        {:else}
          <button class="hp" class:bloodied={x.max>0&&x.hp<=x.max/2} aria-label={'Hit points for '+x.name} title={(x.max>0&&x.hp>0&&x.hp<=x.max/2?'Bloodied. ':'')+HP_HINT} onclick={e=>editHP(x.id,e)}>
            {x.hp}{#if x.max}/{x.max}{/if}
          </button>
        {/if}
        <button class="ac" title="Edit armour class and health" onclick={()=>editing=x.id}>{x.ac}</button>
        <button class="row-menu" title="Combatant options" aria-label={'Options for '+x.name} onclick={e=>rowMenu(e,x)}><Icon name="ellipsis" size={16}/></button>
        {#if status===x.id}
          {#key opened}<CombatantPanel {x} start={condition} close={()=>status=''}/>{/key}
        {:else if editing===x.id}
          <form class="stats" onsubmit={e=>{
            e.preventDefault();
            const fields=new FormData(e.currentTarget);
            const max=Number(fields.get('max'));
            initiative.update(x.id,{max,hp:Math.min(max||Infinity,Number(fields.get('hp'))),ac:Number(fields.get('ac')),temp:Number(fields.get('temp')),level:Number(fields.get('level'))||undefined});
            editing='';
          }}>
            {#each [['HP','hp',x.hp],['Max','max',x.max],['Temp','temp',x.temp],['AC','ac',x.ac],...(x.side==='party'?[['Level','level',x.level||1]]:[])] as [label,key,value]}
              <label>{label}<input class="input" type="number" name={String(key)} value={Number(value)} required min={key==='level'?1:0} max={key==='level'?20:99999}/></label>
            {/each}
            <button class="btn small" type="submit">Apply</button>
            <button class="btn icon ghost" type="button" title="Cancel" onclick={()=>editing=''}><Icon name="x" size={14}/></button>
          </form>
        {/if}
      </li>
    {:else}
      <li class="empty muted">Add your party and a few creatures, then press Start. Double-click anyone for hit points and conditions.</li>
    {/each}
  </ol>
  {#if absent.length}
    <div class="absent" role="group" aria-label="Players not in this fight">
      <span>Not in this fight</span>
      {#each absent as p (p.id)}
        {@const away=initiative.elsewhere(p)}
        {@const there=online(p.character,wayfarer.party)}
        <button class="btn sm" title={(away?'In '+away.name+'. Click to bring them here, as hurt as they are.':'Click to bring them in.')+(there===undefined?'':there?' Connected on Wayfarer.':' Not connected on Wayfarer.')}
          onclick={()=>initiative.addParty(true,[p.id])}>{#if there!==undefined}<i class:there></i>{:else}<Icon name="plus" size={12}/>{/if}{p.title}{#if away}<small>{away.name}</small>{/if}</button>
      {/each}
    </div>
  {/if}
  {#if changes.length}
    <details class="changes">
      <summary>HP and conditions <small>{changes.length} {changes.length===1?'change':'changes'}</small></summary>
      <div>
        {#each changes as v (v.id)}
          <p><b>{v.name}</b><span>{describeChange(v)}</span>{#if v.round}<small>Round {v.round}</small>{/if}
            <button class="btn sm ghost" title="Undo only this change" aria-label={'Undo '+describeChange(v)+' for '+v.name} onclick={()=>initiative.reverse(v.id)}><Icon name="rotate-ccw" size={13}/>Undo</button></p>
        {/each}
      </div>
    </details>
  {/if}
  <div class="bar bottom">
    <button class="btn sm ghost" aria-label="Add creature" title="Add creature" aria-expanded={adding} onclick={toggleSearch}><Icon name="plus" size={15}/>{#if !c.list.length}Creature{/if}</button>
    <button class="btn sm ghost" aria-label="Players in this fight" title="Players in this fight" onclick={players}><Icon name="users" size={15}/>{#if !c.list.length}Party{/if}</button>
    <button class="btn sm" onclick={savedEncounters}>Saved Encounters</button>
    <span class="end"></span>
    {#if !c.started}<button class="btn sm ghost" title="Roll creatures" aria-label="Roll creatures" disabled={!c.list.length} onclick={()=>initiative.rollMissing()}><Icon name="dices" size={15}/></button>{/if}
    <BasicCreatures/>
  </div>
</div>

<style>
  .trouble{align-self:flex-start;padding:2px 0;color:var(--danger);font-size:12px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
  .absent{display:flex;flex-shrink:0;flex-wrap:wrap;align-items:center;gap:5px;padding-top:6px;border-top:1px solid var(--line);font-size:12px;color:var(--ink-2)}
  .absent .btn{gap:5px;padding:3px 8px;font-size:12px}
  .absent small{color:var(--ink-3)}
  .absent i{width:7px;height:7px;border:1px solid var(--ink-3);border-radius:50%}
  .absent i.there{border-color:var(--accent);background:var(--accent)}
  .init.paired{gap:6px;min-height:255px}
  .paired .row{padding-block:3px}
  .paired .row .ini{padding-block:2px;font-size:14px}
  .paired .bottom .btn{padding:5px 6px}
  .paired .bottom{gap:3px}
  .paired .bar{flex-shrink:0}
  .paired .name{font-size:13px}
  .paired .round{white-space:nowrap}
  .paired .add{flex-shrink:0}
  @container(max-width:405px){
    .init .bar{gap:3px}
    .init .bar .btn{padding-inline:5px;font-size:12px}
    .init .bar .round{font-size:15px}
    .init .row{gap:4px}
  }
  .paired .list{flex:1 0 68px;min-height:68px;overscroll-behavior:contain}
  .paired .row.labels{margin-bottom:-5px}
  .paired .hits{max-height:min(180px,22dvh)}
  .stats{display:flex;align-items:end;grid-column:1/-1;gap:5px;font-size:11px;padding:6px 0}
  .row .hp.bloodied{color:var(--danger)}
  .cond.owed{color:var(--danger);font-weight:600}
  .stats label{min-width:0;flex:1}
  .stats input{display:block;width:100%;min-width:0;padding:4px 2px}
  .launch{flex:1;justify-content:center}
  .bottom{flex-wrap:wrap}
  .bottom .btn{padding:6px 8px;font-size:12px}
  .row.labels{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-2);margin-bottom:-10px}
  .row .ini{width:100%;border-color:transparent;padding-inline:0}
  .row .ini:hover,.row .ini:focus{border-color:var(--line-strong)}
  .row .name{white-space:normal;overflow-wrap:anywhere}
  .row-menu{display:grid;place-items:center;align-self:stretch;padding:0}
  .row button{color:var(--ink)}
  .changes{flex-shrink:0;font-size:12px;border-top:1px solid var(--line);padding-top:6px}
  .changes summary{cursor:pointer;color:var(--accent);font-weight:600}
  .changes small{color:var(--ink-2);font-weight:400;font-size:11px}
  .changes summary small{margin-left:5px}
  .changes div{max-height:min(150px,20dvh);overflow:auto;margin-top:4px}
  .changes p{display:flex;align-items:center;gap:8px;margin:0;padding:3px 0;border-top:1px solid var(--line)}
  .changes .btn{font-size:12px;padding:4px 6px}
  .changes b{overflow-wrap:anywhere}
  .changes span{flex:1;color:var(--ink-2)}
  .init {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .end {
    margin-left: auto;
  }
  .round {
    font-family: var(--font-display);
    font-size: 17px;
    color: var(--accent);
    margin-right: 4px;
  }
  .add {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 8px;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    color: var(--ink-3);
  }
  .add input {
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    outline: none;
  }
  .q {
    flex: 1;
    padding: 7px 0;
  }
  .count {
    width: 40px;
    text-align: right;
  }
  .hits {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% + 4px);
    z-index: 5;
    max-height: 260px;
    overflow: auto;
    padding: 4px;
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-sm);
    box-shadow: var(--shadow);
  }
  .hits p {
    margin: 6px 8px;
    font-size: 13px;
  }
  .hits button {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    padding: 6px 8px;
    border-radius: 6px;
    font-size: 13px;
    text-align: left;
    color: var(--ink);
  }
  .hits button:hover {
    background: var(--glass-soft);
  }
  .hits .muted {
    font-size: 12px;
    white-space: nowrap;
  }
  .list {
    flex: 1;
    min-height: 0;
    overflow: auto;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .row {
    display: grid;
    grid-template-columns: 38px minmax(0,1fr) 34px 60px 24px 18px;
    align-items: center;
    gap: 6px;
    padding: 7px 3px;
    border-left: 3px solid transparent;
    border-bottom: 1px solid var(--line);
  }
  .row.party{border-left-color:var(--ink-2)}
  .row.foe,.row.turn{border-left-color:var(--accent)}
  .row.turn {
    background: var(--accent-soft);
  }
  .row.down .name {
    text-decoration: line-through;
    color: var(--ink-4);
  }
  .ini {
    width: 46px;
    padding: 4px 6px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    text-align: center;
    appearance: textfield;
    -moz-appearance: textfield;
  }
  .ini::-webkit-inner-spin-button,
  .count::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
  .ini::placeholder {
    color: var(--ink-4);
    font-weight: 400;
    font-size: 13px;
  }
  .who {
    min-width: 0;
  }
  .name {
    display: flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    font-size: 14px;
    font-weight: 550;
    color: var(--ink);
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name:hover {
    color: var(--accent);
  }
  .conds {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-top: 3px;
  }
  .cond {
    padding: 0 6px;
    border-radius: 4px;
    font-size: 11px;
    background: color-mix(in srgb, var(--ink) 8%, transparent);
    color: var(--ink-2);
  }
  .note{display:block;font-size:11px;line-height:1.35;color:var(--ink-2)}
  .cond:hover{background:var(--accent-soft);color:var(--accent)}
  .row.labels>span:not(:nth-child(2)){display:grid;place-items:center}
  .row .temp,.row .hp,.row .ac{font:500 12px var(--font-ui);font-variant-numeric:tabular-nums;text-align:center;overflow-wrap:anywhere;padding:6px 0}
  .row .temp{color:var(--ink-2)}
  .row .hp:hover,.row .ac:hover,.row .temp:hover{background:var(--accent-soft)}
  .row .name[draggable=true]{cursor:grab}
  .row.foe .name{color:var(--accent)}
  .paused{font:12px var(--font-ui);color:var(--ink-2)}
  .dmg{padding:3px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-note);color:var(--ink);font:13px var(--font-ui);text-align:center;width:100%}
  .empty {
    padding: 14px 4px;
    font-size: 13px;
  }
</style>
