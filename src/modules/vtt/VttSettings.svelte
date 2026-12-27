<script lang="ts">
  // This battlemap's settings, on one page. The map stays in sight, so each change shows as it is made.
  // The TV has its own card (TvControls), and lining the grid up belongs to the Grid tool.
  import type {Snippet} from 'svelte';
  import {app} from '../../lib/store.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import Row from '../../lib/settings/Row.svelte';
  import Switch from '../../lib/settings/Switch.svelte';
  import {lights,setLight,setWeather,weathers,type Light,type Weather} from './light';
  import type {Scene} from './scene';
  import {sceneries,type Scenery} from './scenery';
  let {scene=$bindable(),own,save,align,start,basics,onclose}:{
    scene:Scene;/** This map has its own background picture. */ own:boolean;save:()=>void;align:()=>void;
    /** Use this map's settings for new ones. */ start:()=>void;
    /** The map's own name and picture. */ basics?:Snippet;onclose:()=>void;
  }=$props();
  const set=(next:Partial<Scene>)=>{Object.assign(scene,next);save()};
  const inks:[string,string][]=[['Auto',''],['White','#ffffff'],['Black','#15110d'],['Red','#a3342a'],['Blue','#2f5f94'],['Gold','#d9a441']];
</script>
{#snippet slide(label:string,value:number,limits:readonly [number,number,number],unit:string,move:(n:number)=>void,done?:()=>void)}
  <input type="range" aria-label={label} min={limits[0]} max={limits[1]} step={limits[2]} {value} oninput={e=>move(e.currentTarget.valueAsNumber)} onchange={()=>done?.()}/><output>{+value.toFixed(1)}{unit}</output>
{/snippet}
{#snippet pick(label:string,value:string,options:[string,string][],run:(v:string)=>void)}
  <div class="seg" role="group" aria-label={label}>{#each options as [id,name]}<button type="button" aria-pressed={value===id} onclick={()=>run(id)}>{name}</button>{/each}</div>
{/snippet}
<div class="card" role="dialog" aria-label="Battlemap settings">
  <header><h2>Battlemap settings</h2><button class="shut" title="Close" aria-label="Close settings" onclick={onclose}><Icon name="x" size={16}/></button></header>
  <div class="page">
    {@render basics?.()}
    <h3>Grid</h3>
    <Row label="Line up with the map" hint="Drag along a few squares already drawn on it."><button class="btn small" onclick={align}>Match grid</button></Row>
    <Row label="Show the grid"><Switch label="Show the grid" on={scene.show} change={show=>set({show})}/></Row>
    {#if scene.show}
      <Row label="Line colour"><span class="inks">{#each inks as [name,ink]}<button type="button" title={name} aria-label={name} aria-pressed={scene.gridInk===ink} class:auto={!ink} style:background={ink||undefined} onclick={()=>set({gridInk:ink})}></button>{/each}</span></Row>
      <Row label="Line opacity">{@render slide('Line opacity',scene.opacity,[5,100,5],'%',n=>scene.opacity=n,save)}</Row>
    {/if}
    <Row label="Snap to the grid" hint="Hold Alt to ignore the grid once."><Switch label="Snap to the grid" on={scene.snap} change={snap=>set({snap})}/></Row>
    <Row label="Size of one square"><input type="number" aria-label="Size of one square" min=".1" step="any" value={scene.feet} onchange={e=>{const n=e.currentTarget.valueAsNumber;if(n>=.1)set({feet:n});else e.currentTarget.value=String(scene.feet)}}/>
      {@render pick('Units',scene.unit,[['ft','Feet'],['m','Metres']],v=>set({unit:v as Scene['unit']}))}</Row>
    <Row label="Diagonal movement" hint="How many squares a diagonal step counts as.">{@render pick('Diagonal movement',scene.diagonal,[['single','1 square'],['alternating','1, then 2']],v=>set({diagonal:v as Scene['diagonal']}))}</Row>
    <h3>Party</h3>
    <Row label="Clear fog as the party moves"><Switch label="Clear fog as the party moves" on={scene.clears} change={clears=>set({clears})}/></Row>
    <Row label="Sight distance" hint="How far the party can see. Enter 0 for no limit."><input type="number" aria-label="Sight distance" min="0" step="5" value={scene.sight} onchange={e=>set({sight:Math.max(0,e.currentTarget.valueAsNumber||0)})}/>{scene.unit}</Row>
    <Row label="Walls stop tokens and the party" hint="Hold Shift while dragging to go through one."><Switch label="Walls stop tokens and the party" on={scene.blocks} change={blocks=>set({blocks})}/></Row>
    <h3>Light and weather</h3>
    <Row label="Light"><select class="input" aria-label="Light" value={scene.light} onchange={e=>{setLight(scene,e.currentTarget.value as Light);save()}}>{#each Object.entries(lights) as [id,[name]]}<option value={id}>{name}</option>{/each}</select></Row>
    <Row label="Weather"><select class="input" aria-label="Weather" value={scene.weather} onchange={e=>{setWeather(scene,e.currentTarget.value as Weather);save()}}>{#each Object.entries(weathers) as [id,name]}<option value={id}>{name}</option>{/each}</select></Row>
    {#if scene.weather!=='none'}<Row label="Weather strength">{@render slide('Weather strength',scene.weatherStrength,[10,100,5],'%',n=>scene.weatherStrength=n,save)}</Row>{/if}
    <Row label="Background" hint="Blurred around the map, on your screen only."><select class="input" aria-label="Background" value={scene.scenery} onchange={e=>set({scenery:e.currentTarget.value as Scenery})}>{#each Object.entries(sceneries) as [id,[name]]}<option value={id}>{name}</option>{/each}{#if own}<option value="own">Your picture</option>{/if}<option value="map">Parchment</option></select></Row>
  </div>
  <footer>
    <button class="btn small ghost" title="New battlemaps start with this map’s grid style, sight, light and weather" onclick={start}>Use for new battlemaps</button>
    <button class="btn small ghost" onclick={()=>{onclose();app.settingsOpen={tab:'core:vtt'}}}>All battlemaps</button>
  </footer>
</div>
<style>
.card{position:absolute;z-index:6;top:12px;right:12px;width:min(420px,calc(100% - 24px));max-height:calc(100% - 24px);display:flex;flex-direction:column;background:var(--bg-note);border:1px solid var(--line-strong);border-radius:max(6px,var(--radius));overflow:hidden;box-shadow:0 14px 40px #0006;font:13px var(--font-ui);color:var(--ink)}
header,footer{flex:none;display:flex;align-items:center;justify-content:space-between;padding:12px 18px;border-bottom:1px solid var(--line)}
footer{padding-block:8px;border:0;border-top:1px solid var(--line)}
h2{font:600 20px var(--font-display);margin:0;color:var(--ink)}
.page{padding:2px 18px 14px;overflow:auto}
h3{font:600 17px var(--font-display);margin:18px 0 6px;color:var(--accent)}
.page>:global(.row:first-child),h3+:global(.row){border-top:0}
.shut{padding:6px;color:var(--ink-2)}
.shut:hover{color:var(--accent)}
button{font:inherit}
.seg{display:flex;border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden}
.seg button{padding:6px 11px;white-space:nowrap;color:var(--ink-2)}
.seg button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
.inks{display:flex;gap:7px}
.inks button{width:22px;height:22px;border-radius:50%;border:1px solid var(--line-strong)}
.inks .auto{background:linear-gradient(135deg,#fff 50%,#15110d 50%)}
.inks button[aria-pressed=true]{outline:2px solid var(--accent);outline-offset:2px}
output{min-width:46px;text-align:right;color:var(--ink-2);font-variant-numeric:tabular-nums}
input[type=range]{width:130px;accent-color:var(--accent)}
input[type=number]{width:70px;background:var(--bg-input);color:inherit;border:1px solid var(--line);padding:5px}
select.input{width:auto;min-width:140px;font-size:13px}
.card :global(.row){padding:9px 0;font-size:13px}
.card :global(.row .name){flex-basis:150px}
</style>
