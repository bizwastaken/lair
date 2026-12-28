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
  <select class="input" aria-label="Switch fight" title="Switch fight" onchange={e=>{
    const choice=e.currentTarget.value;
    pending=undefined;
    if(choice==='new')initiative.add();
    else if(choice==='remove'){
      e.currentTarget.value=current.id??'';
      if(current.list.length)pending=current;
      else remove();
    }else initiative.view(choice);
  }}>
    {#each initiative.fights as f (f.id)}
      <option value={f.id??''} selected={current===f}>{activeName(f)} · {fightStatus(f)}</option>
    {/each}
    <option value="new">+ New fight</option>
    {#if multiple || current.list.length}
      <option value="remove">− {multiple?'Remove current fight':'Clear current fight'}</option>
    {/if}
  </select>
  <button class="btn icon ghost" title="Fight options" aria-label="Fight options" onclick={options}><Icon name="sliders-horizontal" size={14}/></button>
  <button class="btn sm" disabled={!populated} onclick={save}>{multiple?'Save all':'Save fight'}</button>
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
</style>
