<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import {app} from '../store.svelte';
  import {colours} from '../palettes';
  import {finishes,sliders,type MapLook} from './cartography';
  let {value,change,live=true}:{value:MapLook;live?:boolean;change:(patch:Partial<MapLook>)=>void}=$props();
  const shapes=['seal','drop','shield','dot'] as const;
  const defaultInk=$derived(value.finish==='campaign'?colours(app.style).accent:finishes[value.finish].route);
</script>

<div class="appearance">
  <div class="styles">
    {#each Object.entries(finishes) as [key,finish]}
      <button aria-pressed={value.finish===key} style:--paper={finish.paper} style:--tone={finish.ink} style:--trim={finish.edge}
        onclick={()=>change({finish:key as MapLook['finish']})}>
        <Icon name="castle" size={17}/>{finish.name}
      </button>
    {/each}
  </div>
  <div class="choices" role="group" aria-label="Marker shape">
    {#each shapes as shape}
      <button aria-pressed={value.marker===shape} onclick={()=>change({marker:shape})}>
        <span class={shape}></span>{shape==='seal'?'round':shape}
      </button>
    {/each}
  </div>
  {#each sliders as [key,title,min,max]}
    <label class="slider">{title}
      <input type="range" {min} {max} value={value[key]} aria-label={title}
        oninput={e=>{if(live)change({[key]:e.currentTarget.valueAsNumber})}}
        onchange={e=>{if(!live)change({[key]:e.currentTarget.valueAsNumber})}}/>
      <output>{value[key]}{key==='tint'?'%':' px'}</output>
    </label>
  {/each}
  <details>
    <summary>More choices</summary>
    <div class="finer">
  <label>Names
    <select class="input" value={value.names} onchange={e=>change({names:e.currentTarget.value as MapLook['names']})}>
      <option value="smart">Avoid overlaps</option><option value="all">Show all</option><option value="hover">On hover</option>
    </select>
  </label>
  <label>Lettering
    <select class="input" value={value.lettering} onchange={e=>change({lettering:e.currentTarget.value as MapLook['lettering']})}>
      <option value="plate">Nameplate</option><option value="ink">Ink</option><option value="smallcaps">Small caps</option>
    </select>
  </label>
  <label>Map artwork
    <select class="input" value={value.wash} onchange={e=>change({wash:e.currentTarget.value as MapLook['wash']})}>
      <option value="none">As drawn</option><option value="aged">Aged paper</option><option value="ink">Sepia ink</option>
    </select>
  </label>
  <label>Route line
    <select class="input" value={value.line} onchange={e=>change({line:e.currentTarget.value as MapLook['line']})}>
      <option value="dashed">Dashed</option><option value="solid">Solid</option><option value="dotted">Dotted</option>
    </select>
  </label>
  <div class="colour">Route ink
    <button class="btn small ghost" disabled={!value.routeInk} onclick={()=>change({routeInk:''})}>Default</button>
    <input type="color" aria-label="Route ink" value={value.routeInk||defaultInk} onchange={e=>change({routeInk:e.currentTarget.value})}/>
  </div>
  {#each [['compass','Compass rose'],['previews','Place previews']] as [key,title]}
    <label class="tick"><input type="checkbox" checked={!!value[key as keyof MapLook]} onchange={e=>change({[key]:e.currentTarget.checked})}/>{title}</label>
  {/each}
    </div>
  </details>
</div>

<style>
  .appearance{display:grid;gap:10px;font:13px/1.45 var(--font-ui);padding-block:8px;min-width:0}
  .styles,.choices{display:grid;gap:6px}
  .styles{grid-template-columns:1fr 1fr}
  .styles button,.choices button{display:flex;align-items:center;justify-content:center;gap:7px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);padding:8px 2px}
  .styles button{background:var(--paper);color:var(--tone);border-color:var(--trim);font:600 16px var(--font-display)}
  .styles button[aria-pressed=true]{outline:2px solid var(--accent);outline-offset:1px}
  .finer{display:grid;gap:10px;padding-top:10px}
  summary{cursor:pointer;color:var(--ink-2)}
  summary:hover{color:var(--accent)}
  .choices{grid-template-columns:repeat(4,minmax(0,1fr));margin:3px 0}
  .choices button{flex-direction:column;font-size:12px;text-transform:capitalize}
  .choices button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
  .choices span{width:15px;height:15px;border:2px solid currentColor;border-radius:50%}
  .choices .drop{border-bottom-left-radius:0;transform:rotate(-45deg)}
  .choices .shield{border-radius:2px 2px 9px 9px}
  .choices .dot{background:currentColor;transform:scale(.56)}
  label,.colour{display:grid;align-items:center;gap:5px;grid-template-columns:minmax(85px,1fr) minmax(110px,1.3fr)}
  .slider,.colour{grid-template-columns:minmax(86px,1fr) minmax(64px,1.15fr) 45px}
  output{text-align:right;font-size:12px;color:var(--ink-2)}
  .input{height:30px;padding:0 6px;font-size:13px}
  input{min-width:0}
  input[type=color]{width:100%;height:26px;background:var(--bg-note);border:1px solid var(--line-strong);padding:2px}
  .tick{display:flex;cursor:pointer}
</style>
