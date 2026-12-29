<script lang="ts">
  import type {Scene} from './scene';
  import Icon from '../../lib/components/Icon.svelte';
  let {scene=$bindable(),save,settings,align}:{scene:Scene;save:()=>void;settings:()=>void;align:()=>void}=$props();
  const hex=$derived(scene.gridKind==='hex');
  const offsets=[['dx','Horizontal'],['dy','Vertical']] as const;
  function update(key:'grid'|'dx'|'dy',input:HTMLInputElement){
    if(input.value!==''&&input.validity.valid){scene[key]=input.valueAsNumber;save()}
    input.value=String(+scene[key].toFixed(2));
  }
</script>

<div class="controls">
  <div class="size">
    <label>Grid type
      <select class="input" aria-label="Grid type" value={scene.gridKind} onchange={e=>{scene.gridKind=e.currentTarget.value==='hex'?'hex':'square';scene.show=true;save()}}>
        <option value="square">Square</option><option value="hex">Hex</option>
      </select>
    </label>
    <label>{hex?'Hexes':'Squares'} across <input type="number" min="2" max="200" step="any" value={+scene.grid.toFixed(2)} onchange={e=>update('grid',e.currentTarget)}/></label>
  </div>
  <div class="position">
    {#each offsets as [key,name]}
      <label><span>{name}</span>
        <input type="range" aria-label={name+' offset'} min="-50" max="50" step="any" bind:value={scene[key]} onchange={save}/>
        <input type="number" aria-label={name+' offset in percent'} min="-50" max="50" step="any" value={+scene[key].toFixed(2)} onchange={e=>update(key,e.currentTarget)}/>
        <span>%</span>
      </label>
    {/each}
  </div>
  <div class="actions">
    {#if !hex}<button class="btn small" title="Drag along a few squares printed on the map" onclick={align}>Match the map</button>{/if}
    <button class="btn small" title="Reset both offsets" disabled={!scene.dx&&!scene.dy} onclick={()=>{scene.dx=scene.dy=0;save()}}><Icon name="rotate-ccw" size={13}/>Reset</button>
    <button class="btn small" title="Grid settings" aria-label="Grid settings" onclick={settings}><Icon name="settings" size={15}/></button>
  </div>
</div>
<style>
  .controls{display:grid;grid-template-columns:185px minmax(0,1fr) auto;gap:16px;font-size:12.5px}
  .size,.position,.actions{display:grid;gap:5px;grid-auto-rows:31px;align-items:stretch}
  .controls label{display:grid;white-space:nowrap;gap:7px;grid-template-columns:1fr 84px;align-items:center}
  .controls .position label{grid-template-columns:62px minmax(42px,1fr) 60px auto}
  .controls label input[type=range],.controls label input[type=number],.controls label select{min-width:0;width:100%;margin:0;accent-color:var(--accent)}
  .controls label input[type=number],.controls label select{height:30px;font:inherit;padding:4px 6px;border:1px solid var(--line-strong);font-variant-numeric:tabular-nums}
  .actions{grid-template-columns:1fr 32px;align-content:center}
  .actions button:first-child:nth-last-child(3){grid-column:1/-1}
  @container(max-width:550px){
    .controls{grid-template-columns:1fr;gap:7px}
    .size{grid-template-columns:repeat(auto-fit,minmax(176px,1fr))}
    .controls .size label{grid-template-columns:auto 1fr}
    .actions{display:flex;flex-wrap:wrap}
    .actions button{flex:auto}
  }
</style>
