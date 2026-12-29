<script lang="ts">
  // What a thread can hold besides its replies: who gave it, the reward, steps, and whether the party knows.
  // Nothing shows until there is something to show, apart from one quiet button.
  import {app} from '../store.svelte';
  import {cardTypeIds} from '../seed';
  import {linkTitle} from '../links';
  import {plain} from '../steps';
  import type {Details} from '../threadLog';
  import Icon from './Icon.svelte';

  export interface Draft {giver:string;reward:string;known:boolean;rows:{at?:number;text:string}[]}
  let {details,busy,tick,save}:{
    details:Details;busy:boolean;tick:(at:number)=>void;save:(draft:Draft)=>Promise<boolean>;
  }=$props();

  const steps=$derived(details.steps??[]);
  const giver=$derived(linkTitle(details.giver??''));
  const note=$derived(app.pageByTitle.get(giver.toLowerCase()));
  const any=$derived(!!(giver||details.reward||details.known||steps.length));
  const people=$derived.by(()=>{
    const type=cardTypeIds(app.types).get('character')??'character';
    return app.pages.filter(p=>p.type_id===type).map(p=>p.title).sort((a,b)=>a.localeCompare(b));
  });

  let draft=$state<Draft>();
  let next=$state('');
  function open(){
    next='';
    // Steps keep their own words, links included.
    draft={giver,reward:details.reward??'',known:!!details.known,rows:steps.map((s,at)=>({at,text:s.text}))};
  }
  function add(){
    if(!draft||!next.trim())return;
    draft.rows.push({text:next.trim()});
    next='';
  }
  async function keep(e:SubmitEvent){
    e.preventDefault();
    add();
    if(draft&&await save($state.snapshot(draft)))draft=undefined;
  }
  const focus=(el:HTMLElement)=>el.focus();
</script>

{#if draft}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <form onsubmit={keep} onkeydown={e=>{if(e.key==='Escape'){e.stopPropagation();draft=undefined}}}>
    <label><span>Given by</span><input class="input" list="thread-people" bind:value={draft.giver} use:focus/></label>
    <datalist id="thread-people">{#each people as name (name)}<option value={name}></option>{/each}</datalist>
    <label><span>Reward</span><textarea class="input" rows={Math.min(6,draft.reward.split('\n').length)} bind:value={draft.reward}></textarea></label>
    <div class="field"><span>Steps</span>
      <div class="rows">
        {#each draft.rows as row,i (row)}
          <div><input class="input" aria-label={'Step '+(i+1)} bind:value={row.text}/>
            <button type="button" class="glyph" title="Remove step" onclick={()=>draft!.rows.splice(i,1)}><Icon name="x" size={14}/></button></div>
        {/each}
        <input class="input" aria-label="Add a step" placeholder="Add a step" bind:value={next}
          onkeydown={e=>{if(e.key==='Enter'&&!e.isComposing&&next.trim()){e.preventDefault();add()}}}/>
      </div>
    </div>
    <label class="check"><input type="checkbox" bind:checked={draft.known}/>The party knows about this</label>
    <div class="acts"><button class="btn primary" disabled={busy}>Save</button><button type="button" class="btn" onclick={()=>draft=undefined}>Cancel</button></div>
  </form>
{:else}
  {#if any}
    <div class="details">
      {#if giver}<p><small>Given by</small>{#if note}<button class="text" data-preview={note.id} onclick={()=>app.openSplit(note.id)}>{giver}</button>{:else}{giver}{/if}</p>{/if}
      {#if details.reward}<p><small>Reward</small><span class="reward">{plain(details.reward)}</span></p>{/if}
      {#if details.known}<p class="known"><Icon name="eye" size={13}/>The party knows about this</p>{/if}
      {#if steps.length}
        <ul>
          {#each steps as s,i (i)}
            <li><label class:done={s.done}><input type="checkbox" checked={s.done} disabled={busy} onchange={()=>tick(i)}/><span>{plain(s.text)}</span></label></li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
  <button class="text edit" onclick={open}><Icon name={any?'pencil':'plus'} size={12}/>{any?'Edit details':'Add details'}</button>
{/if}

<style>
  .details,form{margin-top:12px;font-size:13px;color:var(--ink)}
  p{display:flex;gap:10px;margin:4px 0}
  small,.field>span,label>span:first-child:not(:last-child){flex:none;width:62px;font-size:12px;color:var(--ink-2)}
  p small{line-height:1.6}
  .reward{white-space:pre-line;overflow-wrap:anywhere;min-width:0}
  .known{align-items:center;gap:6px;color:var(--ink-2)}
  ul{list-style:none;margin:8px 0 0;padding:0}
  li label{display:flex;align-items:baseline;gap:9px;padding:3px 0;cursor:pointer}
  li input{flex:none;position:relative;top:2px;accent-color:var(--accent)}
  li span{overflow-wrap:anywhere;min-width:0}
  .done span{color:var(--ink-3);text-decoration:line-through}
  .text{color:var(--link);font:inherit;text-align:left}
  .text:hover{text-decoration:underline;text-underline-offset:3px}
  .edit{display:flex;align-items:center;gap:5px;margin-top:9px;font-size:12px;color:var(--ink-2)}
  .edit:hover{color:var(--accent)}
  form{display:grid;gap:8px;max-width:520px}
  form>label:not(.check),.field{display:flex;align-items:flex-start;gap:10px}
  form>label>span,.field>span{line-height:32px}
  .input{flex:1;min-width:0;width:100%}
  textarea.input{height:auto;min-height:32px;padding:6px 10px;resize:vertical;font:inherit}
  .rows{flex:1;min-width:0;display:grid;gap:5px}
  .rows>div{display:flex;gap:4px}
  .glyph{display:grid;place-items:center;width:30px;flex:none;color:var(--ink-3);border-radius:var(--radius-sm)}
  .glyph:hover{color:var(--accent);background:var(--accent-soft)}
  .check{display:flex;align-items:center;gap:8px;cursor:pointer}
  .check input{accent-color:var(--accent)}
  .acts{display:flex;gap:8px}
</style>
