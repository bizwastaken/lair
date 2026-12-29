<script lang="ts">
  import type {WorldMap} from '../types';
  let {data=$bindable(),touch}:{data:WorldMap['data'];touch:()=>void}=$props();
  const unit=$derived(data.scale?.unit);
  function grid(kind:string){
    data.grid=kind?{size:data.scale?Number((data.scale.perWidth/24).toPrecision(1)):4,opacity:35,...data.grid,kind:kind as 'square'|'hex'}:undefined;
    touch();
  }
</script>

<div class="grid-options">
  <div class="choices" role="group" aria-label="Grid type">
    {#each [['','None'],['square','Square'],['hex','Hex']] as [kind,label]}
      <button type="button" aria-pressed={(data.grid?.kind??'')===kind} onclick={()=>grid(kind)}>{label}</button>
    {/each}
  </div>
  {#if data.grid}
    <div class="pair">
      <label>Cell width ({unit??'%'})<input class="input" type="number" min=".001" step="any" value={data.grid.size}
        onchange={e=>{const v=e.currentTarget.valueAsNumber;if(v>0&&Number.isFinite(v)){data.grid!.size=v;touch()}else e.currentTarget.value=String(data.grid!.size)}}/></label>
      <label>Grid opacity<input type="range" min="10" max="90" bind:value={data.grid.opacity} oninput={touch}/></label>
    </div>
  {/if}
</div>
<style>
  .grid-options{display:grid;gap:10px;font:13px var(--font-ui);color:var(--ink-2)}
  .choices{display:flex;overflow:hidden;border:1px solid var(--line-strong);border-radius:var(--radius-sm)}
  button{flex:1;padding:7px 4px;font-weight:550}
  button:hover{background:var(--accent-soft)}
  button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  .pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  label{display:grid;gap:5px;grid-template-rows:auto 32px;align-items:center;min-width:0}
  input{width:100%;min-width:0;margin:0}
</style>
