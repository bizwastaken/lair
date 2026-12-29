<script lang="ts">
  import {initiative,type Combat} from '../tools/initiative.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {askName} from '../naming.svelte';
  import {app} from '../store.svelte';
  import Icon from '../components/Icon.svelte';

  const current=$derived(initiative.combat);
  const multiple=$derived(initiative.others.length>0);
  const populated=$derived(initiative.fights.some(f=>f.list.length));
  const activeName=(f:Combat)=>f.name||'Combat 1';
  const fightStatus=(f:Combat)=>!f.started?(f.list.length?'Not started':'Empty'):
    (f.paused?'Paused · ':'')+'Round '+f.round+' · '+(f.list[f.turn]?.name??'');

  function show(node:HTMLDialogElement){node.showModal();return {destroy:()=>node.close()}}
  let pending=$state<Combat>();
  const removeLabel=$derived(multiple?'Remove current combat':'Clear current combat');

  function switchFight(id:string){
    pending=undefined;
    initiative.view(id);
  }
  function add(){
    pending=undefined;
    initiative.add();
  }
  function requestRemoval(){
    pending=current;
  }
  function remove(){
    if(pending!==current)return;
    pending=undefined;
    if(multiple)initiative.closeFight(current.id!);
    else initiative.clear();
  }

  async function save(){
    const world=app.worldPath;
    const suggestion=activeName(current)+(current.started?' · Round '+current.round:'');
    const name=await askName({kind:multiple?'all fights':'fight',icon:'archive',suggestion,save:true});
    if(name&&world===app.worldPath)await initiative.checkpoint(name);
  }

  async function rename(f:Combat){
    const world=app.worldPath;
    const name=await askName({kind:'fight',icon:'swords',suggestion:activeName(f),rename:true});
    if(name&&world===app.worldPath)initiative.rename(f.id,name);
  }

  function options(e:MouseEvent){
    showMenu(e,[
      {head:activeName(current),icon:'swords',hint:fightStatus(current)},
      {label:'Rename combat',icon:'pencil',run:()=>rename(current)},
      ...(multiple?[
        {label:'Merge into this fight',icon:'users',sub:initiative.others.map(f=>({
          label:activeName(f),confirm:true,run:()=>initiative.joinIn(f.id!)
        }))},
      ]:[]),
    ]);
  }

  function saved(e:MouseEvent){
    showMenu(e,[
      {head:'Saved fights',icon:'archive'},
      ...initiative.savedFights.map(s=>({
        label:s.name,hint:new Date(s.date).toLocaleDateString(),sub:[
          {head:s.name,hint:new Date(s.date).toLocaleString()},
          ...[s.combat,...s.others].map(f=>({label:activeName(f),hint:fightStatus(f),disabled:true})),
          {sep:true},
          {label:populated?'Replace open fights':'Restore',icon:'rotate-ccw',confirm:populated,run:()=>initiative.restore(s.id)},
          {label:'Delete saved copy',icon:'trash-2',danger:true,confirm:true,run:()=>initiative.deleteCheckpoint(s.id)}
        ]
      }))
    ]);
  }
</script>
<div class="fights" role="group" aria-label="Fights">
  <select class="input" aria-label="Switch combat" title="Switch combat" bind:value={()=>current.id??'',switchFight}>
    {#each initiative.fights as f (f.id)}
      <option value={f.id??''}>{activeName(f)} · {fightStatus(f)}</option>
    {/each}
  </select>
  <div class="actions">
    <button class="btn icon" title="New combat" aria-label="New combat" onclick={add}><Icon name="plus" size={16}/></button>
    <button class="btn icon" title={removeLabel} aria-label={removeLabel} disabled={!multiple&&!current.list.length} onclick={requestRemoval}><Icon name="trash-2" size={15}/></button>
  </div>
  <button class="btn icon ghost" title="Fight options" aria-label="Fight options" onclick={options}><Icon name="sliders-horizontal" size={14}/></button>
  <button class="btn sm save" title={multiple?'Save all fights':'Save fight'} aria-label={multiple?'Save all fights':'Save fight'} disabled={!populated} onclick={save}>
    Save<span>{multiple?' all':' fight'}</span>
  </button>
  <button class="btn icon ghost" title="Saved fights" aria-label="Saved fights" disabled={!initiative.savedFights.length} onclick={saved}><Icon name="folder-open" size={16}/></button>
</div>
{#if pending===current}
  <dialog use:show aria-labelledby="remove-combat" oncancel={()=>pending=undefined}>
    <h2 id="remove-combat">{multiple?'Remove':'Clear'} {activeName(current)}?</h2>
    <p>{multiple?'This removes the selected combat from the tracker.':'This clears the turn order and all combatants.'} Saved copies are kept.</p>
    <footer>
      <button class="btn" onclick={()=>pending=undefined}>Cancel</button>
      <button class="btn primary" onclick={remove}>{multiple?'Remove':'Clear'}</button>
    </footer>
  </dialog>
{/if}
<style>
  dialog{margin:auto;padding:22px;width:min(400px,92vw);color:var(--ink);background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow);overflow-wrap:anywhere}
  dialog::backdrop{background:#0007}
  h2{margin:0;font:600 23px var(--font-display)}
  p{font:14px/1.5 var(--font-ui);color:var(--ink-2)}
  footer{display:flex;gap:8px;justify-content:flex-end;margin-top:20px}
  .fights{display:flex;align-items:center;gap:4px;flex-shrink:0}
  .fights select{flex:1;min-width:0;height:30px;padding:3px 6px;font-size:12px;text-overflow:ellipsis}
  .fights button{flex:none;height:30px}
  .actions{display:flex}
  .actions .btn:first-child{border-radius:var(--radius) 0 0 var(--radius)}
  .actions .btn:last-child{border-radius:0 var(--radius) var(--radius) 0;margin-left:-1px}
  .actions .btn:last-child:hover:enabled{color:var(--danger)}
  .save{gap:0;padding-inline:9px}
  .save span{white-space:pre}
  @container(max-width:420px){
    .fights{gap:2px}
    .fights .icon{width:26px}
    .save{padding-inline:6px}
    .save span{display:none}
  }
</style>
