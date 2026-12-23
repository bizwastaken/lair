<script lang="ts">
  // Every VTT setting in one place. The map stays in sight, so each change shows as it is made.
  import {untrack,type Snippet} from 'svelte';
  import {app} from '../../lib/store.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import Row from '../../lib/settings/Row.svelte';
  import Switch from '../../lib/settings/Switch.svelte';
  import {lights,weathers,type Light,type Weather} from './light';
  import type {Scene} from './scene';
  import {sceneries,sceneryPicture,type Scenery} from './scenery';
  import TvSize from './TvSize.svelte';
  import {tv} from './tv.svelte';
  let {scene=$bindable(),at='',own,pickScenery,save,align,cover,start,basics,onclose}:{
    scene:Scene;/** The page to open on. */ at?:string;/** This map's own scenery. */ own?:string;pickScenery:()=>void;save:()=>void;align:()=>void;cover:(on:boolean)=>void;
    /** Use this map's settings for new ones. */ start:()=>void;
    /** The map's own name and picture. */ basics?:Snippet;onclose:()=>void;
  }=$props();
  const tabs=$derived([...(basics?[['map','This map','map']]:[]),['grid','Grid','grid-3x3'],['fog','Fog and sight','cloud-fog'],['mood','Weather and light','cloud-sun'],['marks','Tokens','users'],['tv','Player screen','monitor']] as [string,string,string][]);
  let tab=$state(untrack(()=>at)||'grid');
  const set=(next:Partial<Scene>)=>{Object.assign(scene,next);save()};
  const inks:[string,string][]=[['Auto',''],['White','#ffffff'],['Black','#15110d'],['Red','#a3342a'],['Blue','#2f5f94'],['Gold','#d9a441']];
</script>
{#snippet slide(label:string,value:number,limits:readonly [number,number,number],unit:string,move:(n:number)=>void,done?:()=>void)}
  <input type="range" aria-label={label} min={limits[0]} max={limits[1]} step={limits[2]} {value} oninput={e=>move(e.currentTarget.valueAsNumber)} onchange={()=>done?.()}/><output>{+value.toFixed(1)}{unit}</output>
{/snippet}
{#snippet pick(label:string,value:string,options:[string,string][],run:(v:string)=>void)}
  <div class="seg" role="group" aria-label={label}>{#each options as [id,name]}<button type="button" aria-pressed={value===id} onclick={()=>run(id)}>{name}</button>{/each}</div>
{/snippet}
<div class="card" role="dialog" aria-label="VTT settings">
  <nav aria-label="Settings groups">
    <strong>VTT settings</strong>
    {#each tabs as [id,label,icon]}<button aria-current={tab===id?'page':undefined} onclick={()=>tab=id}><Icon name={icon} size={15}/>{label}</button>{/each}
    <button class="all" onclick={()=>{onclose();app.settingsOpen={tab:'core:vtt'}}}><Icon name="settings" size={15}/>All battlemaps</button>
  </nav>
  <button class="shut" title="Close" aria-label="Close settings" onclick={onclose}><Icon name="x" size={16}/></button>
  <div class="page">
    <h2>{tabs.find(t=>t[0]===tab)?.[1]}</h2>
    <p>{tab==='tv'?'Applies to every battlemap on this computer.':'Applies to this battlemap only.'}</p>
    {#if tab==='map'}
      {@render basics?.()}
      <Row label="New battlemaps" hint="Use this map’s grid style, units, light and weather for new battlemaps."><button class="btn small" onclick={start}>Use as default</button></Row>
    {:else if tab==='grid'}
      <Row label="Match the map’s squares" hint="Drag along a few squares already drawn on the map."><button class="btn small" onclick={align}>Match grid</button></Row>
      <Row label="Squares across">{@render slide('Squares across',scene.grid,[2,200,1],'',n=>scene.grid=n,save)}</Row>
      <Row label="Show the grid"><Switch label="Show the grid" on={scene.show} change={show=>set({show})}/></Row>
      <Row label="Line colour"><span class="inks">{#each inks as [name,ink]}<button type="button" title={name} aria-label={name} aria-pressed={scene.gridInk===ink} class:auto={!ink} style:background={ink||undefined} onclick={()=>set({gridInk:ink})}></button>{/each}</span></Row>
      <Row label="Line opacity">{@render slide('Line opacity',scene.opacity,[5,100,5],'%',n=>scene.opacity=n,save)}</Row>
      <Row label="Snap to the grid" hint="Hold Alt to ignore the grid once."><Switch label="Snap to the grid" on={scene.snap} change={snap=>set({snap})}/></Row>
      <Row label="Size of one square"><input type="number" aria-label="Size of one square" min=".1" step="any" value={scene.feet} onchange={e=>{const n=e.currentTarget.valueAsNumber;if(n>=.1)set({feet:n});else e.currentTarget.value=String(scene.feet)}}/>
        {@render pick('Units',scene.unit,[['ft','Feet'],['m','Metres']],v=>set({unit:v as Scene['unit']}))}</Row>
      <Row label="Diagonal movement" hint="How many squares a diagonal step counts as.">{@render pick('Diagonal movement',scene.diagonal,[['single','1 square'],['alternating','1, then 2']],v=>set({diagonal:v as Scene['diagonal']}))}</Row>
    {:else if tab==='fog'}
      <Row label="Whole map" hint="Fog hides the map from players."><button class="btn small" onclick={()=>cover(true)}>Hide</button><button class="btn small" onclick={()=>cover(false)}>Reveal</button></Row>
      <Row label="Reveal the map as the party moves"><Switch label="Reveal the map as the party moves" on={scene.clears} change={clears=>set({clears})}/></Row>
      <Row label="Sight distance" hint="How far the party can see. Enter 0 for no limit."><input type="number" aria-label="Sight distance" min="0" step="5" value={scene.sight} onchange={e=>set({sight:Math.max(0,e.currentTarget.valueAsNumber||0)})}/>{scene.unit}</Row>
      <Row label="Walls block the party marker"><Switch label="Walls block the party marker" on={scene.blocks} change={blocks=>set({blocks})}/></Row>
    {:else if tab==='mood'}
      <div class="views" role="group" aria-label="Background">
        {#each [...Object.entries(sceneries).map(([id,[name]])=>[id,name]),...(own?[['own','Your picture']]:[]),['map','Parchment']] as [id,name] (id)}
          <button type="button" aria-pressed={scene.scenery===id} onclick={()=>set({scenery:id as Scenery})}><span style:background-image={id==='map'?undefined:'url("'+sceneryPicture(id,own)+'")'}></span>{name}</button>
        {/each}
      </div>
      <Row label="Background" hint="Shown around the map on your screen only."><button class="btn small" onclick={pickScenery}>{own?'Replace picture':'Choose picture'}</button></Row>
      <Row label="Light" hint="Changes the colour of the map for you and the players."><select class="input" aria-label="Light" value={scene.light} onchange={e=>set({light:e.currentTarget.value as Light})}>{#each Object.entries(lights) as [id,[name]]}<option value={id}>{name}</option>{/each}</select></Row>
      {#if scene.light!=='day'}<Row label="Light strength">{@render slide('Light strength',scene.lightStrength,[10,100,5],'%',n=>scene.lightStrength=n,save)}</Row>{/if}
      <Row label="Weather"><select class="input" aria-label="Weather" {@attach el=>{if(untrack(()=>at)==='mood')el.scrollIntoView({block:'center'})}} value={scene.weather} onchange={e=>set({weather:e.currentTarget.value as Weather})}>{#each Object.entries(weathers) as [id,name]}<option value={id}>{name}</option>{/each}</select></Row>
      {#if scene.weather!=='none'}<Row label="Weather strength">{@render slide('Weather strength',scene.weatherStrength,[10,100,5],'%',n=>scene.weatherStrength=n,save)}</Row>
        <Row label="Wind" hint="Left or right sets the direction. Further from the middle is stronger.">{@render slide('Wind',scene.wind,[-100,100,5],'%',n=>scene.wind=n,save)}</Row>{/if}
    {:else if tab==='marks'}
      <Row label="Show creature names"><Switch label="Show creature names" on={scene.labels} change={labels=>set({labels})}/></Row>
      <Row label="Show health bars" hint="Players never see tokens or health."><Switch label="Show health bars" on={scene.bars} change={bars=>set({bars})}/></Row>
    {:else if tab==='tv'}
      <Row label="Scale" hint="Miniature scale makes one square match a miniature’s base.">{@render pick('Scale',tv.setup.mode,[['full','Whole map'],['real','Miniature scale']],v=>tv.remember({mode:v as 'full'}))}</Row>
      <Row label="Rotate"><button class="btn small" onclick={()=>tv.remember({rotation:(tv.setup.rotation+90)%360})}>Rotate</button><output>{tv.setup.rotation}°</output></Row>
      <Row label="Dim the screen">{@render slide('Dim the screen',Math.round(tv.setup.dim*100),[0,80,5],'%',n=>tv.remember({dim:n/100}))}</Row>
      <Row label="Show the grid"><Switch label="Show the grid on the TV" on={tv.setup.grid} change={grid=>tv.remember({grid})}/></Row>
      <Row label="Show spell areas"><Switch label="Show spell areas on the TV" on={tv.setup.areas} change={areas=>tv.remember({areas})}/></Row>
      <Row label="Show measurements"><Switch label="Show measurements on the TV" on={tv.setup.measure} change={measure=>tv.remember({measure})}/></Row>
      <Row label="Show light and weather"><Switch label="Show light and weather on the TV" on={tv.setup.mood} change={mood=>tv.remember({mood})}/></Row>
      <h3>Screen size</h3><TvSize/>
    {/if}
  </div>
</div>
<style>
.card{position:absolute;z-index:6;top:12px;right:12px;width:min(640px,calc(100% - 24px));height:min(600px,calc(100% - 24px));display:grid;grid-template-columns:172px minmax(0,1fr);background:var(--bg-note);border:1px solid var(--line-strong);border-radius:max(6px,var(--radius));overflow:hidden;box-shadow:0 14px 40px #0006;font:13px var(--font-ui);color:var(--ink)}
nav{display:flex;flex-direction:column;gap:2px;padding:14px 8px;background:var(--bg-raised);border-right:1px solid var(--line);overflow:auto}
nav strong{font:600 17px var(--font-display);padding:0 8px 8px}
nav button{display:flex;align-items:center;gap:9px;padding:8px;text-align:left;border-radius:var(--radius-sm);color:var(--ink-2)}
nav .all{margin-top:auto}
nav button:hover{color:var(--ink);background:color-mix(in srgb,var(--ink) 6%,transparent)}
nav button[aria-current]{color:var(--accent);font-weight:600;background:color-mix(in srgb,var(--accent) 13%,transparent)}
.page{padding:14px 20px 20px;overflow:auto}
h2{font:600 22px var(--font-display);margin:0;color:var(--ink)}
h3{font:600 16px var(--font-display);margin:14px 0 8px}
p{margin:2px 0 12px;color:var(--ink-2)}
.shut{position:absolute;top:10px;right:10px;z-index:1;padding:6px;color:var(--ink-2)}
.shut:hover{color:var(--accent)}
button{font:inherit}
.seg{display:flex;border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden}
.seg button{padding:6px 11px;white-space:nowrap;color:var(--ink-2)}
.seg button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
.views{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px;padding-bottom:12px}
.views button{display:grid;gap:4px;font-size:12px;color:var(--ink-2);text-align:left}
.views span{height:52px;border-radius:var(--radius-sm);border:1px solid var(--line-strong);background:var(--bg-app) center/cover}
.views button[aria-pressed=true]{color:var(--accent);font-weight:600}
.views button[aria-pressed=true] span{outline:2px solid var(--accent);outline-offset:1px}
.inks{display:flex;gap:7px}
.inks button{width:22px;height:22px;border-radius:50%;border:1px solid var(--line-strong)}
.inks .auto{background:linear-gradient(135deg,#fff 50%,#15110d 50%)}
.inks button[aria-pressed=true]{outline:2px solid var(--accent);outline-offset:2px}
output{min-width:46px;text-align:right;color:var(--ink-2);font-variant-numeric:tabular-nums}
input[type=range]{width:130px;accent-color:var(--accent)}
input[type=number]{width:70px;background:var(--bg-input);color:inherit;border:1px solid var(--line);padding:5px}
select.input{width:auto;min-width:140px;font-size:13px}
.card :global(.row){padding:9px 0;font-size:13px}
.card :global(.row .name){flex-basis:170px}
@container stage (max-width:560px){.card{grid-template-columns:44px minmax(0,1fr)}nav strong{display:none}nav button{font-size:0;gap:0;justify-content:center}}
</style>
