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
  const state=(f:Combat)=>!f.started?(f.list.length?'Not started':'Empty'):
    (f.paused?'Paused · ':'')+'Round '+f.round+' · '+(f.list[f.turn]?.name??'');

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
      {head:activeName(current),icon:'swords',hint:state(current)},
      {label:'Rename fight',icon:'pencil',run:()=>rename(current)},
      ...(multiple?[
        {label:'Merge into this fight',icon:'users',sub:initiative.others.map(f=>({
          label:activeName(f),confirm:true,run:()=>initiative.joinIn(f.id!)
        }))},
        {label:'Close this fight',icon:'x',danger:true,confirm:!!current.list.length,run:()=>initiative.closeFight(current.id!)},
      ]:[]),
    ]);
  }

  function saved(e:MouseEvent){
    showMenu(e,[
      {head:'Saved fights',icon:'archive'},
      ...initiative.savedFights.map(s=>({
        label:s.name,hint:new Date(s.date).toLocaleDateString(),sub:[
          {head:s.name,hint:new Date(s.date).toLocaleString()},
          ...[s.combat,...s.others].map(f=>({label:activeName(f),hint:state(f),disabled:true})),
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
    if(e.currentTarget.value==='new')initiative.add();
    else initiative.view(e.currentTarget.value);
  }}>
    {#each initiative.fights as f (f.id)}
      <option value={f.id??''} selected={current===f}>{activeName(f)} · {state(f)}</option>
    {/each}
    <option value="new">+ New fight</option>
  </select>
  <button class="btn icon ghost" title="Fight options" aria-label="Fight options" onclick={options}><Icon name="sliders-horizontal" size={14}/></button>
  <button class="btn sm" disabled={!populated} onclick={save}>{multiple?'Save all':'Save fight'}</button>
  <button class="btn icon ghost" title="Saved fights" aria-label="Saved fights" disabled={!initiative.savedFights.length} onclick={saved}><Icon name="folder-open" size={16}/></button>
</div>
<style>
  .fights{display:flex;align-items:center;gap:4px;flex-shrink:0}
  .fights select{flex:1;min-width:0;height:30px;padding:3px 6px;font-size:12px;text-overflow:ellipsis}
  .fights button{flex:none;height:30px}
</style>
