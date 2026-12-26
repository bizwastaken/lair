<script lang="ts">
  // One tab per fight when several run at once, each showing its own round and turn.
  import {initiative,type Combat} from '../tools/initiative.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {askName} from '../naming.svelte';
  import Icon from '../components/Icon.svelte';
  const state=(f:Combat)=>!f.started?(f.list.length?'Not started':'Empty'):f.paused?'Paused, round '+f.round:'Round '+f.round+' · '+(f.list[f.turn]?.name??'');
  async function rename(f:Combat){
    const name=await askName({kind:'fight',icon:'swords',suggestion:f.name,rename:true});
    if(name)initiative.rename(f.id!,name);
  }
  function options(e:MouseEvent,f:Combat){
    const here=f.id===initiative.combat.id;
    showMenu(e,[
      {head:f.name,icon:'swords',hint:state(f)},
      ...(here?[]:[{label:'Show this fight',icon:'eye',run:()=>initiative.view(f.id!)},
        {label:'Bring everyone into '+initiative.combat.name,icon:'arrow-left',confirm:true,run:()=>initiative.joinIn(f.id!)}]),
      {label:'Rename',icon:'pencil',run:()=>rename(f)},
      {sep:true},
      {label:'Close this fight',icon:'x',danger:true,confirm:f.list.length>0,run:()=>initiative.closeFight(f.id!)},
    ]);
  }
</script>
<div class="fights" role="group" aria-label="Fights">
  {#each initiative.fights as f (f.id)}
    {@const here=f.id===initiative.combat.id}
    <button class="fight" class:here aria-pressed={here} title={here?'Right-click to rename or close':'Show this fight. Right-click for more'} onclick={e=>here?options(e,f):initiative.view(f.id!)} oncontextmenu={e=>options(e,f)}>
      <b>{f.name}</b><small>{state(f)}</small>
    </button>
  {/each}
  <button class="more" title="Add another fight" aria-label="Add another fight" onclick={()=>initiative.add()}><Icon name="plus" size={14}/></button>
</div>
<style>
  .fights{display:flex;flex-shrink:0;gap:4px;overflow-x:auto;scrollbar-width:thin}
  .fight{flex:1 1 0;min-width:104px;display:grid;gap:1px;padding:6px 9px;text-align:left;border:1px solid var(--line);border-bottom:2px solid var(--line-strong);border-radius:var(--radius-sm) var(--radius-sm) 0 0;color:var(--ink-2)}
  .fight:hover{background:var(--accent-soft)}
  .here{border-bottom-color:var(--accent);background:var(--accent-soft)}
  b{font:600 14px var(--font-display);color:var(--ink)}
  .here b{color:var(--accent)}
  b,small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  small{font-size:11px}
  .more{flex:none;width:28px;display:grid;place-items:center;color:var(--accent);border-radius:var(--radius-sm)}
  .more:hover{background:var(--accent-soft)}
</style>
