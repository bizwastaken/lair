<script lang="ts">
  // Opens under a row in the tracker: damage, healing, temporary hit points and conditions.
  import {onMount,untrack} from 'svelte';
  import Icon from '../components/Icon.svelte';
  import {app} from '../store.svelte';
  import {CONDITIONS,initiative,type Combatant} from '../tools/initiative.svelte';
  import {readAmount,type Amount} from '../tools/damage';
  import {NAME_LENGTH,nameProblem} from '../tools/ownConditions';
  let {x,start='',close}:{x:Combatant;start?:string;close:()=>void}=$props();
  let panel:HTMLDivElement,amountBox:HTMLInputElement;
  let amount=$state(''),condition=$state(untrack(()=>start==='new'?'':start));
  let turns=$state(untrack(()=>x.timers?.[start]?.rounds??0)),edge=$state<'start'|'end'>(untrack(()=>x.timers?.[start]?.ends??'end'));
  /** The DM's own condition being written: its old name, or '' for a new one. */
  let writing=$state<string|undefined>(untrack(()=>start==='new'?'':undefined));
  let name=$state(''),text=$state('');
  const own=$derived(initiative.own);
  const listed=$derived(initiative.choices(x.conditions));
  const has=$derived(!!condition&&x.conditions.includes(condition));
  const mine=$derived(own.find(c=>c.name===condition));
  onMount(()=>{
    if(!start)amountBox.focus({preventScroll:true});
    panel.scrollIntoView({block:'nearest'});
  });
  function apply(kind:Amount['kind']){
    const read=readAmount(amount);
    if(!read){amountBox.focus();if(amount.trim())app.notify('Enter a number, or a sum such as 8+5.');return}
    // Typing +5 or t5 still heals or shields when Enter is pressed.
    initiative.affect([x.id],{kind:kind==='damage'?read.kind:kind,value:read.value});
    amount='';amountBox.focus();
  }
  function choose(value:string){
    if(value==='new'){write();return}
    condition=value;writing=undefined;
    turns=x.timers?.[value]?.rounds??0;
    edge=x.timers?.[value]?.ends??'end';
  }
  function write(was=''){
    writing=was;name=was;
    text=own.find(c=>c.name===was)?.text??'';
  }
  async function keep(){
    const problem=nameProblem(name,initiative.conditions,writing);
    if(problem)return app.notify(problem);
    const saved=name.trim().slice(0,NAME_LENGTH);
    await initiative.saveOwn({name,text},writing);
    choose(saved);
  }
  async function forget(){
    const gone=writing!;
    choose('');
    await initiative.removeOwn(gone);
  }
</script>
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="affect" bind:this={panel} onkeydown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
  <div class="head"><span>{x.name} · {x.hp}{x.max?'/'+x.max:''} HP{x.temp?' · '+x.temp+' temporary':''}</span>
    <button class="btn icon ghost" type="button" title="Close" aria-label="Close" onclick={close}><Icon name="x" size={14}/></button></div>
  <form class="line" onsubmit={e=>{e.preventDefault();apply('damage')}}>
    <input class="input amount" aria-label="Amount" placeholder="Amount" autocomplete="off" bind:value={amount} bind:this={amountBox}/>
    <button class="btn small primary" type="submit" title="Enter also applies damage">Damage</button>
    <button class="btn small" type="button" onclick={()=>apply('heal')}>Heal</button>
    <button class="btn small" type="button" onclick={()=>apply('temp')}>Temp HP</button>
  </form>
  {#if writing===undefined}
    <form class="line" onsubmit={e=>{e.preventDefault();if(condition)initiative.setCondition(x.id,condition,turns||0,edge)}}>
      <select class="input which" aria-label="Condition" bind:value={()=>condition,choose}>
        <option value="">Choose a condition</option>
        {#each CONDITIONS.filter(k=>listed.includes(k)||k===condition) as k}<option>{k}</option>{/each}
        {#if own.length}<optgroup label="This campaign">{#each own as c (c.name)}<option>{c.name}</option>{/each}</optgroup>{/if}
        <option value="new">New condition…</option>
      </select>
      <button class="btn small" type="submit" disabled={!condition}>{has?'Update':'Add'}</button>
      <button class="btn small" type="button" disabled={!has} onclick={()=>initiative.toggleCondition(x.id,condition)}>Remove</button>
      {#if condition}
        <label>Turns <input class="input turns" type="number" min="0" max="999" bind:value={turns} title="0 keeps it until you remove it"/></label>
        <label>Ends <select class="input" bind:value={edge} disabled={!turns}><option value="start">at the start of its turn</option><option value="end">at the end of its turn</option></select></label>
        {#if initiative.conditionHelp(condition)||mine}
          <p>{initiative.conditionHelp(condition)} {#if mine}<button class="link" type="button" onclick={()=>write(condition)}>Edit</button>{/if}</p>
        {/if}
      {/if}
    </form>
  {:else}
    <form class="line" onsubmit={e=>{e.preventDefault();void keep()}}>
      <!-- svelte-ignore a11y_autofocus -->
      <input class="input wide" aria-label="Condition name" placeholder="Condition name" maxlength={NAME_LENGTH} autofocus bind:value={name}/>
      <textarea class="input wide" aria-label="What it does" placeholder="What it does (optional)" rows="2" bind:value={text}></textarea>
      <button class="btn small primary" type="submit">Save</button>
      <button class="btn small" type="button" onclick={()=>choose(writing??'')}>Cancel</button>
      {#if writing}<button class="btn small" type="button" onclick={forget}>Delete</button>{/if}
      <p>Saved with this campaign, for every fight.</p>
    </form>
  {/if}
</div>
<style>
  .affect{grid-column:1/-1;display:flex;flex-direction:column;gap:7px;margin:4px 0;padding:8px 9px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-raised);color:var(--ink);font-size:12px;cursor:auto}
  .head{display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--ink-2);overflow-wrap:anywhere}
  .line{display:flex;flex-wrap:wrap;align-items:center;gap:5px}
  .input{width:auto;min-width:0;margin:0;padding:4px 6px;font-size:12px}
  .amount{flex:1 1 60px;width:60px}
  .which{flex:1 1 120px;width:120px}
  .wide{flex:1 0 100%;resize:vertical}
  .turns{width:48px}
  label{display:flex;align-items:center;gap:5px;color:var(--ink-2)}
  p{flex-basis:100%;margin:0;line-height:1.4;color:var(--ink-2)}
  .link{color:var(--accent);text-decoration:underline;text-underline-offset:3px}
</style>
