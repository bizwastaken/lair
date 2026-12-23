<script lang="ts">
  // What one wall, door or window does. Opened by right-clicking it.
  import Icon from '../../lib/components/Icon.svelte';
  import type {Wall} from './scene';
  import {barrierName,become,usualRange,wallStyles,windowViews,type WallStyle,type WindowView} from './barriers';
  let {wall,unit,others,change,all,remove,onclose}:{wall:Wall;unit:string;/** More of the same kind on this map. */ others:number;change:(edit:(w:Wall)=>void)=>void;all:()=>void;remove:()=>void;onclose:()=>void}=$props();
  const kind=$derived(wall.door?'door':wall.window?'window':'wall');
  const icons={wall:'minus',door:'door-closed',window:'grid-2x2'};
  const view=$derived(wall.view??'clear'),style=$derived(wall.style??'solid');
  const state=$derived(wall.open?'open':wall.locked?'locked':'closed');
  const set=(next:Partial<Wall>)=>change(w=>Object.assign(w,next));
</script>
{#snippet choice(options:[string,string][],now:string,label:string,pick:(id:string)=>void)}
  <div class="seg" role="group" aria-label={label}>{#each options as [id,name]}<button aria-pressed={now===id} onclick={()=>pick(id)}>{name}</button>{/each}</div>
{/snippet}
{#snippet tick(on:boolean,label:string,hint:string,to:(on:boolean)=>void)}
  <label class="tick"><input type="checkbox" checked={on} onchange={e=>to(e.currentTarget.checked)}/><span>{label}<small>{hint}</small></span></label>
{/snippet}
<div class="wall-card">
  <header><Icon name={icons[kind]} size={18}/><h3>{barrierName(wall)}</h3><button title="Close" aria-label="Close" onclick={onclose}><Icon name="x" size={16}/></button></header>
  {@render choice([['wall','Wall'],['door','Door'],['window','Window']],kind,'What it is',id=>change(w=>become(w,id as 'wall'|'door'|'window')))}
  {#if kind==='wall'}
    <strong>Kind of wall</strong>
    {@render choice(Object.entries(wallStyles).map(([id,[name]])=>[id,name]),style,'Kind of wall',id=>set({style:id as WallStyle}))}
    <p>{wallStyles[style][1]}</p>
  {:else if kind==='door'}
    <strong>Now</strong>
    {@render choice([['closed','Closed'],['open','Open'],['locked','Locked']],state,'Door state',id=>set({open:id==='open',locked:id==='locked'}))}
    {@render tick(!!wall.secret,'Secret','Looks like plain wall to players until it opens.',secret=>set({secret}))}
    {@render tick(!!wall.bars,'See through when closed','For gates and barred doors.',bars=>set({bars}))}
  {:else}
    <strong>What the party sees through it</strong>
    {@render choice(Object.entries(windowViews).map(([id,[name]])=>[id,name]),view,'What the party sees through it',id=>set({view:id as WindowView}))}
    <p>{windowViews[view][1]}</p>
    {#if view==='near'||view==='fade'}
      <label class="range">Within <input type="number" aria-label="How close" min="0" step="any" value={wall.near??usualRange} onchange={e=>{const n=e.currentTarget.valueAsNumber;if(n>=0)set({near:n});else e.currentTarget.value=String(wall.near??usualRange)}}/> {unit}</label>
    {/if}
    {#if view!=='shut'}{@render tick(!!wall.climb,'Can be climbed through','The party marker can pass.',climb=>set({climb}))}{/if}
  {/if}
  <footer>
    {#if others}<button onclick={all}><Icon name="copy" size={14}/>Same for all {kind}s</button>{/if}
    <button class="remove" onclick={remove}><Icon name="trash-2" size={14}/>Remove</button>
  </footer>
</div>
<style>
.wall-card{display:grid;gap:10px;font:13px var(--font-ui);color:var(--ink)}
header{display:flex;align-items:center;gap:8px}
h3{flex:1;margin:0;font:600 18px var(--font-display)}
button{font:inherit;color:inherit}
header button,footer button{display:flex;align-items:center;gap:6px;padding:6px;border-radius:var(--radius-sm);color:var(--ink-2)}
header button:hover,footer button:hover{color:var(--ink);background:color-mix(in srgb,var(--ink) 7%,transparent)}
strong{margin-top:4px;font-weight:600}
.seg{display:flex;flex-wrap:wrap;gap:2px;padding:3px;border-radius:9px;background:color-mix(in srgb,var(--ink) 7%,transparent)}
.seg button{flex:1 0 auto;padding:6px 9px;border-radius:7px}
.seg button:hover{background:color-mix(in srgb,var(--ink) 7%,transparent)}
.seg button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
p,small{color:var(--ink-2);line-height:1.4}
p{margin:-4px 0 0}
small{display:block;font-size:12px}
.tick{display:flex;gap:9px;align-items:flex-start;cursor:pointer}
.tick input{margin-top:2px;accent-color:var(--accent)}
.range{display:flex;align-items:center;gap:7px}
.range input{width:60px;padding:5px;background:var(--bg-input);color:inherit;border:1px solid var(--line);border-radius:6px}
footer{display:flex;justify-content:space-between;margin:2px -6px -6px;padding-top:7px;border-top:1px solid var(--line)}
.remove{margin-left:auto}
.remove:hover{color:var(--danger)}
</style>
