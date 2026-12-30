<script lang="ts">
  // Set everyone's initiative before a fight: typed totals, dice, or players' own rolls from Wayfarer.
  import {movable} from '../floating.svelte';
  import {onMount,untrack} from 'svelte';
  import {api} from '../api';
  import {app} from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import WayfarerDialog from './WayfarerDialog.svelte';
  import {signed} from './dice';
  import {initiative,type Combatant,type Reveal} from './initiative.svelte';
  import {groupName,groupRows,kindOf} from './matching';
  import {wayfarer} from './wayfarer.svelte';

  let dialog:HTMLDialogElement;
  let sync=$state(false);
  let asking=$state(false);
  let issue=$state('');
  /** The die behind each total rolled here, so the DM can read it out. */
  let dice=$state<Record<string,{die:number;total:number}>>({});
  const c=$derived(initiative.combat);
  const together=$derived(app.settings.initiativeTogether!==false);

  // Rows keep their places while totals arrive. The tracker behind sorts itself.
  const opened=initiative.combat.list.map(x=>x.id);
  const place=(x:Combatant)=>{const i=opened.indexOf(x.id);return i<0?Infinity:i};
  const rows=$derived(c.list.filter(x=>!x.summon?.follows).sort((a,b)=>place(a)-place(b)||0));
  const players=$derived(rows.filter(x=>x.side==='party').sort((a,b)=>a.name.localeCompare(b.name)));
  const others=$derived(rows.filter(x=>x.side!=='party'));
  const creatures=$derived(groupRows(others,together));
  const duplicates=$derived(new Set(others.map(kindOf)).size<others.length);
  const waiting=$derived(players.filter(x=>x.init==null));
  const missing=$derived(rows.filter(x=>x.init==null));
  /** Start Combat was pressed, and the fight begins once every player on Wayfarer has rolled. */
  let holding=$state(false);
  /** Asked again since anyone was last due, so an answer that never comes can't ask forever. */
  let renewed=false;
  const names=new Intl.ListFormat('en',{type:'conjunction'});

  const rolling=(x:Combatant)=>x.init==null&&!!x.character&&wayfarer.waiting.includes(x.character);
  const due=$derived(players.filter(rolling));
  const away=(x:Combatant)=>wayfarer.party.some(m=>m.characterId===x.character&&m.connected===false);
  const loose=$derived(wayfarer.party.some(m=>!c.list.some(x=>x.character===m.characterId))&&players.some(x=>!x.character));
  /** Asked for this fight. Others may still be rolling for another one. */
  const asked=$derived(wayfarer.asked.filter(id=>players.some(x=>x.character===id)));
  const sent=$derived(asked.filter(id=>!wayfarer.waiting.includes(id)).length);

  const absent=$derived(initiative.players.filter(p=>!initiative.rowOf(p)));

  const secret=$derived(others.filter(x=>!x.summon));
  const shown=$derived.by(()=>{
    const all=new Set(secret.map(x=>x.reveal??'none'));
    return all.size===1?[...all][0]:'mixed';
  });
  const choices:{key:'none'|Reveal;label:string}[]=[{key:'none',label:'Anonymous enemies'},{key:'name',label:'Names only'},{key:'stats',label:'Names, HP and AC'}];

  const face=(x:Combatant)=>app.pages.find(p=>p.id===x.page)?.banner;
  function detail(g:Combatant[]){
    const x=g[0],roll=dice[x.id];
    if(roll&&roll.total===x.init)return 'Rolled '+roll.die+' '+signed(x.bonus);
    if(rolling(x))return away(x)?'Wayfarer · Offline':'Waiting for Wayfarer…';
    if(x.character&&x.init!=null&&wayfarer.rolls[x.character]===x.init)return 'Sent from Wayfarer';
    const owner=x.summon&&c.list.find(o=>o.side==='party'&&o.character===x.summon!.owner)?.name;
    return (owner?owner+'’s summon, ':'')+'modifier '+signed(x.bonus);
  }
  function type(g:Combatant[],input:HTMLInputElement){
    if(!input.checkValidity())return;
    initiative.setInit(g.map(x=>x.id),input.value===''?null:Number(input.value));
  }
  function roll(g:Combatant[]){
    const die=initiative.rollFor(g.map(x=>x.id));
    dice[g[0].id]={die,total:die+g[0].bonus};
  }
  function share(on:boolean){
    void app.setSetting('initiativeTogether',on);
    if(!on)return;
    // Copies take the first total any of them already has.
    for(const g of groupRows(others.map(x=>({...x,init:null})),true)){
      const ids=g.map(x=>x.id),known=others.find(x=>ids.includes(x.id)&&x.init!=null);
      if(known&&others.some(x=>ids.includes(x.id)&&x.init!==known.init))initiative.setInit(ids,known.init);
    }
  }
  // A connection or character match can arrive after the dialog opens.
  // Wayfarer supports one request at a time. Let pending players finish first.
  let invited=new Set<string>();
  let connection='';
  $effect(()=>{
    if(connection!==wayfarer.linked){connection=wayfarer.linked;invited.clear()}
    if(!connection||asking||holding||due.length)return;
    if(initiative.askable.some(x=>!invited.has(x.character!)))untrack(()=>void ask());
  });
  async function ask(){
    if(asking)return;
    for(const x of initiative.askable)invited.add(x.character!);
    asking=true;issue='';
    try{await initiative.ask()}
    catch(e){issue='Wayfarer could not ask your players. '+String(e).replace(/^Error: /,'')}
    finally{asking=false}
  }
  function start(e:SubmitEvent){
    e.preventDefault();
    if(asking||due.length||wayfarer.linked&&!issue&&initiative.askable.length)holding=true;
    else initiative.start(together);
  }
  $effect(()=>{
    if(due.length)renewed=false;
    if(!holding||asking||due.length)return;
    untrack(()=>{
      // A request lasts ten minutes. Anyone still to roll is asked again.
      if(issue){holding=false;return}
      if(wayfarer.linked&&!renewed&&initiative.askable.length){renewed=true;return void ask()}
      // Keep a total the DM is halfway through typing.
      (dialog.ownerDocument.activeElement as HTMLElement|null)?.blur();
      initiative.start(together);
    });
  });
  function cancel(){
    if(initiative.combat.started)return;
    initiative.stopAsking();
    initiative.setup='';
  }
  onMount(()=>{
    dialog.showModal();
    ([...dialog.querySelectorAll<HTMLInputElement>('.total')].find(i=>!i.value)??dialog.querySelector<HTMLElement>('[type=submit]'))?.focus();
  });
</script>

{#snippet line(g:Combatant[])}
  {@const x=g[0]}
  {@const picture=x.side==='party'?face(x):undefined}
  <li class={x.side} class:set={x.init!=null}>
    <span class="face" style:background-image={picture?'url("'+app.asset(picture)+'")':undefined}>
      {#if !picture}<Icon name={x.side==='party'?'user-round':x.summon?'paw-print':x.side==='ally'?'shield':'skull'} size={20} stroke={1.4}/>{/if}
    </span>
    <span class="who">
      <b>{groupName(g)}{#if g.length>1}<span class="many">× {g.length}</span>{/if}</b>
      <small class:live={rolling(x)}>{detail(g)}{#if x.hidden}. Hidden from players{/if}</small>
    </span>
    {#if x.side!=='party'&&!x.summon&&!x.hidden}
      <button type="button" class="tool" aria-pressed={!!x.reveal} title={x.reveal?'Players see the name. Click to hide it.':'Players see “Enemy”. Click to show the name.'}
        aria-label={(x.reveal?'Hide the name of ':'Show the name of ')+groupName(g)} onclick={()=>initiative.show(g.map(m=>m.id),x.reveal?undefined:'name')}><Icon name={x.reveal?'eye':'eye-off'} size={16}/></button>
    {/if}
    {#if x.side==='party'}
      <button type="button" class="tool" title={'Leave '+x.name+' out of this fight'} aria-label={'Leave '+x.name+' out of this fight'} onclick={()=>initiative.remove(x.id)}><Icon name="x" size={16}/></button>
    {/if}
    <button type="button" class="tool" title={'Roll for '+groupName(g)} aria-label={'Roll initiative for '+groupName(g)} onclick={()=>roll(g)}><Icon name="dices" size={18}/></button>
    <input class="total" type="number" min="-100" max="1000" step="1" placeholder="–" aria-label={'Initiative for '+groupName(g)}
      value={x.init??''} onchange={e=>type(g,e.currentTarget)}/>
  </li>
{/snippet}

<dialog use:movable bind:this={dialog} aria-labelledby="setup-title" onclose={cancel}>
  <form onsubmit={start}>
    <header>
      <div>
        <h2 id="setup-title">Set encounter initiative</h2>
        <p>Enter totals including modifiers, or use the dice to roll.</p>
      </div>
      <button type="button" class="btn icon ghost" title="Close" aria-label="Close" onclick={()=>dialog.close()}><Icon name="x" size={16}/></button>
    </header>

    <div class="body">
      {#if players.length||absent.length}
        <section>
          <div class="head">
            <h3>Players</h3>
            {#if asked.length}
              <span class="count" role="status">Wayfarer · {sent} of {asked.length} received</span>
            {:else if wayfarer.linked&&initiative.askable.length}
              <button type="button" class="btn small" disabled={asking} onclick={ask}>{asking?'Asking…':'Ask players to roll'}</button>
            {/if}
          </div>
          {#if asked.length}
            <div class="meter" aria-hidden="true"><span style:width={sent/asked.length*100+'%'}></span></div>
          {/if}
          {#if issue||wayfarer.trouble}<p class="issue" role="alert">{issue||wayfarer.trouble}</p>{/if}
          <ol class="players">{#each players as x (x.id)}{@render line([x])}{/each}</ol>
          {#if absent.length}
            <select class="input add" aria-label="Add player" value="" onchange={e=>{const id=e.currentTarget.value;e.currentTarget.value='';void initiative.addParty(true,[id])}}>
              <option value="" disabled hidden>Add player</option>
              {#each absent as p (p.id)}{@const where=initiative.sitsOut(p.id)?'excluded':initiative.elsewhere(p)?.name}<option value={p.id}>{p.title}{where?' ('+where+')':''}</option>{/each}
            </select>
          {/if}
          {#if loose}
            <p class="hint">Someone on Wayfarer isn’t matched to a player here. <button type="button" class="text" onclick={()=>sync=true}>Match them</button></p>
          {:else if !wayfarer.linked&&api.backend==='sqlite'&&app.moduleOn('wayfarer')}
            <p class="hint">Players can roll for themselves on Wayfarer. <button type="button" class="text" onclick={()=>sync=true}>Connect</button></p>
          {/if}
        </section>
      {/if}
      {#if creatures.length}
        <section>
          <div class="head">
            <h3>Creatures</h3>
            {#if duplicates}
              <label class="share"><input type="checkbox" checked={together} onchange={e=>share(e.currentTarget.checked)}/>Matching creatures share initiative</label>
            {/if}
          </div>
          <ol>{#each creatures as g (g[0].id)}{@render line(g)}{/each}</ol>
        </section>
      {/if}
    </div>

    <footer>
      <div class="controls">
        {#if secret.length}
          <label>Players see
            <select class="input" value={shown} onchange={e=>initiative.show(secret.map(x=>x.id),e.currentTarget.value==='none'?undefined:e.currentTarget.value as Reveal)}>
              {#if shown==='mixed'}<option value="mixed" disabled>Custom</option>{/if}
              {#each choices as o (o.key)}<option value={o.key}>{o.label}</option>{/each}
            </select>
          </label>
        {/if}
        <button type="button" class="btn small" disabled={asking||!missing.some(x=>!rolling(x))} onclick={()=>initiative.rollMissing(true,true,together,true)}><Icon name="dices" size={15}/>Roll missing totals</button>
      </div>
      <div class="actions">
        <p class="state" role="status">
          {#if holding}Waiting for {names.format((due.length?due:waiting).map(x=>x.name))}.
          {:else if due.length}Players can enter their own totals.
          {:else if waiting.length}Players without a total act last.
          {:else if missing.length}Unrolled creatures roll at the start.{/if}
        </p>
        <button type="button" class="btn ghost" onclick={()=>dialog.close()}>Cancel</button>
        {#if holding}<button type="button" class="btn" title="Players who haven’t rolled act last until their total arrives" onclick={()=>initiative.start(together)}>Start Now</button>{/if}
        <button type="submit" class="btn primary" disabled={holding||!rows.length}>{holding?'Waiting…':'Start encounter'}</button>
      </div>
    </footer>
  </form>
  {#if sync}<WayfarerDialog combat={c} close={()=>sync=false}/>{/if}
</dialog>

<style>
  dialog{width:min(580px,94vw);max-height:none;margin:auto;padding:0;overflow:hidden;color:var(--ink);background:var(--bg-note);border:1px solid var(--line-strong);border-top:3px solid var(--accent);border-radius:var(--radius);box-shadow:var(--shadow);font:14px/1.45 var(--font-ui)}
  dialog::backdrop{background:rgb(20 12 7 / .48)}
  form{display:flex;flex-direction:column;max-height:min(760px,90dvh)}
  header{display:flex;align-items:start;justify-content:space-between;gap:12px;padding:18px 22px 12px}
  h2{margin:0;font:600 24px/1.1 var(--font-display);color:var(--h1)}
  header p{margin:6px 0 0;font-size:13px;color:var(--ink-2)}
  .body{flex:1;min-height:0;overflow:auto;padding:0 22px 16px;display:grid;gap:18px;align-content:start}
  .head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;min-height:30px;padding-bottom:5px;border-bottom:1px solid var(--line-strong)}
  h3{margin:0;font:600 18px/1.2 var(--font-display);color:var(--h2)}
  .count{font-size:12.5px;font-weight:600;color:var(--ink-2);font-variant-numeric:tabular-nums}
  .meter{height:3px;margin-top:-2px;background:var(--bg-input)}
  .meter span{display:block;height:100%;background:var(--accent);transition:width .25s ease}
  ol{list-style:none;margin:0;padding:0}
  li{display:flex;align-items:center;gap:8px;padding:9px 0}
  li+li{border-top:1px solid var(--line)}
  .face{width:30px;height:30px;flex:none;display:grid;place-items:center;color:var(--ink-3);background:transparent center 20%/cover;border-radius:50%}
  .party .face{color:var(--accent)}
  .foe .face{color:var(--danger)}
  .ally .face{color:var(--ally)}
  .who{flex:1;min-width:0;display:grid;gap:1px}
  b{font:600 17px/1.2 var(--font-display);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .many{margin-left:7px;font:600 13px var(--font-ui);color:var(--ink-2)}
  small{font-size:12px;color:var(--ink-2)}
  small::first-letter{text-transform:uppercase}
  .live{color:var(--accent);font-weight:600}
  .tool{display:grid;place-items:center;width:34px;height:34px;flex:none;color:var(--ink-2);border-radius:var(--radius-sm)}
  .tool:hover,.tool[aria-pressed=true]{color:var(--accent);background:var(--accent-soft)}
  .total{order:-1;width:58px;height:36px;flex:none;padding:0;text-align:center;font:600 22px/1 var(--font-display);font-variant-numeric:tabular-nums;color:var(--ink);background:var(--bg-input);border:1px solid var(--line-strong);border-radius:var(--radius-sm);appearance:textfield}
  .total::-webkit-inner-spin-button{appearance:none}
  .set .total{color:var(--accent);background:var(--bg-raised)}
  .total:focus{outline:2px solid var(--accent);outline-offset:-1px}
  .total:invalid{border-color:var(--danger);color:var(--danger)}
  .share{display:flex;align-items:center;gap:7px;font-size:12.5px;color:var(--ink-2);cursor:pointer}
  .share input{accent-color:var(--accent)}
  .add{width:auto;margin-top:10px}
  .hint,.issue{margin:9px 0 0;font-size:12.5px;color:var(--ink-2)}
  .issue{color:var(--danger)}
  .text{color:var(--link);font-weight:600;text-decoration:underline;text-underline-offset:3px}
  footer{display:grid;gap:10px;padding:13px 22px 17px;border-top:1px solid var(--line-strong);background:var(--bg-raised)}
  .controls,.actions,.controls label{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .controls{justify-content:space-between}
  .controls label,.state{font-size:12.5px;color:var(--ink-2)}
  .controls .input{width:auto;height:30px;padding:3px 6px;font-size:13px}
  .state{flex:1;margin:0;max-height:4.5em;overflow:auto;overflow-wrap:anywhere}
  .actions{justify-content:flex-end}
  @media(max-width:500px){.face{display:none}.state:not(:empty){flex-basis:100%}li{gap:5px}.total{width:54px}.body,footer,header{padding-inline:12px}b{font-size:15px}}
</style>
