<script lang="ts">
  import {initiative,type Combat} from '../tools/initiative.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {askName} from '../naming.svelte';
  import {app} from '../store.svelte';
  import Icon from '../components/Icon.svelte';

  const current=$derived(initiative.combat);
  const multiple=$derived(initiative.others.length>0);
  const populated=$derived(initiative.fights.some(f=>f.list.length));
  const activeName=(f:Combat)=>f.name||'Fight 1';
  const fightStatus=(f:Combat)=>!f.started?(f.list.length?'Not started':'Empty'):
    (f.paused?'Paused · ':'')+'Round '+f.round+' · '+(f.list[f.turn]?.name??'');

  let pending=$state<Combat>();
  const removeLabel=$derived(multiple?'Remove current fight':'Clear current fight');

  function switchFight(id:string){
    pending=undefined;
    initiative.view(id);
  }
  function add(){
    pending=undefined;
    initiative.add();
  }
  function requestRemoval(){
    if(current.list.length)pending=current;
    else if(multiple)remove();
  }
  function remove(){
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
      {label:'Rename fight',icon:'pencil',run:()=>rename(current)},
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
  <select class="input" aria-label="Switch fight" title="Switch fight" bind:value={()=>current.id??'',switchFight}>
    {#each initiative.fights as f (f.id)}
      <option value={f.id??''}>{activeName(f)} · {fightStatus(f)}</option>
    {/each}
  </select>
  <div class="actions">
    <button class="btn icon" title="New fight" aria-label="New fight" onclick={add}><Icon name="plus" size={16}/></button>
    <button class="btn icon" title={removeLabel} aria-label={removeLabel} disabled={!multiple&&!current.list.length} onclick={requestRemoval}><Icon name="minus" size={16}/></button>
  </div>
  <button class="btn icon ghost" title="Fight options" aria-label="Fight options" onclick={options}><Icon name="sliders-horizontal" size={14}/></button>
  <button class="btn sm save" title={multiple?'Save all fights':'Save fight'} aria-label={multiple?'Save all fights':'Save fight'} disabled={!populated} onclick={save}>
    Save<span>{multiple?' all':' fight'}</span>
  </button>
  <button class="btn icon ghost" title="Saved fights" aria-label="Saved fights" disabled={!initiative.savedFights.length} onclick={saved}><Icon name="folder-open" size={16}/></button>
</div>
{#if pending===current}
  <div class="confirm" role="group" aria-label="Confirm fight removal">
    <span>{multiple?'Remove':'Clear'} {activeName(current)}?</span>
    <button class="btn sm" onclick={()=>pending=undefined}>Cancel</button>
    <button class="btn sm primary" onclick={remove}>{multiple?'Remove':'Clear'}</button>
  </div>
{/if}
<style>
  .confirm{display:flex;align-items:center;gap:6px;padding:6px;background:var(--accent-soft);font-size:13px}
  .confirm span{flex:1;min-width:0;overflow-wrap:anywhere}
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
