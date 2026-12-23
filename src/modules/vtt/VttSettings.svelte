<script lang="ts">
  // Every VTT setting in one place. The map stays in sight, so each change shows as it is made.
  import {untrack,type Snippet} from 'svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import Row from '../../lib/settings/Row.svelte';
  import Switch from '../../lib/settings/Switch.svelte';
  import {lights,weathers,type Light,type Weather} from './light';
  import type {Scene} from './scene';
  import {sceneries,sceneryPicture,type Scenery} from './scenery';
  import {tableDefaults,tableLimits,type TablePrefs} from './tablePrefs';
  import TvSize from './TvSize.svelte';
  import {tv} from './tv.svelte';
  let {scene=$bindable(),at='',own,pickScenery,table,change,save,align,cover,start,basics,onclose}:{
    scene:Scene;/** The page to open on. */ at?:string;/** This map's own scenery. */ own?:string;pickScenery:()=>void;table:TablePrefs;change:(next:Partial<TablePrefs>)=>void;save:()=>void;align:()=>void;cover:(on:boolean)=>void;
    /** Use this map's settings for new ones. */ start:()=>void;
    /** The map's own name and picture. */ basics?:Snippet;onclose:()=>void;
  }=$props();
  const tabs=$derived([...(basics?[['map','This map','map']]:[]),['grid','Grid','grid-3x3'],['fog','Fog and sight','cloud-fog'],['mood','Scenery and light','sun'],['marks','Notes and tokens','sticky-note'],['tv','Player screen','monitor'],['tools','Tools','sliders-horizontal']] as [string,string,string][]);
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
  </nav>
  <button class="shut" title="Close" aria-label="Close settings" onclick={onclose}><Icon name="x" size={16}/></button>
  <div class="page">
    <h2>{tabs.find(t=>t[0]===tab)?.[1]}</h2>
    <p>{tab==='tools'?'For every battlemap in this campaign.':tab==='tv'?'Kept on this computer, for every battlemap.':'For this battlemap only.'}</p>
    {#if tab==='map'}
      {@render basics?.()}
    {:else if tab==='grid'}
      <Row label="Line the grid up" hint="Trace a few squares printed on the map."><button class="btn small" onclick={align}>Align grid</button></Row>
      <Row label="Columns">{@render slide('Columns',scene.grid,[2,200,1],'',n=>scene.grid=n,save)}</Row>
      <Row label="Shift sideways">{@render slide('Shift sideways',scene.dx,[-50,50,1],'%',n=>scene.dx=n,save)}</Row>
      <Row label="Shift up or down">{@render slide('Shift up or down',scene.dy,[-50,50,1],'%',n=>scene.dy=n,save)}</Row>
      <Row label="Show the grid"><Switch label="Show the grid" on={scene.show} change={show=>set({show})}/></Row>
      <Row label="Line colour"><span class="inks">{#each inks as [name,ink]}<button type="button" title={name} aria-label={name} aria-pressed={scene.gridInk===ink} class:auto={!ink} style:background={ink||undefined} onclick={()=>set({gridInk:ink})}></button>{/each}</span></Row>
      <Row label="Line strength">{@render slide('Line strength',scene.opacity,[5,100,5],'%',n=>scene.opacity=n,save)}</Row>
      <Row label="Line thickness">{@render slide('Line thickness',scene.gridWidth,[50,300,25],'%',n=>scene.gridWidth=n,save)}</Row>
      <Row label="Snap to the grid" hint="Hold Alt while drawing walls or placing notes to ignore it once."><Switch label="Snap to the grid" on={scene.snap} change={snap=>set({snap})}/></Row>
      <Row label="One square is"><input type="number" aria-label="Distance per square" min=".1" step="any" value={scene.feet} onchange={e=>{const n=e.currentTarget.valueAsNumber;if(n>=.1)set({feet:n});else e.currentTarget.value=String(scene.feet)}}/>
        {@render pick('Units',scene.unit,[['ft','Feet'],['m','Metres']],v=>set({unit:v as Scene['unit']}))}</Row>
      <Row label="Diagonal steps">{@render pick('Diagonal steps',scene.diagonal,[['single','1 square'],['alternating','1, then 2']],v=>set({diagonal:v as Scene['diagonal']}))}</Row>
    {:else if tab==='fog'}
      <Row label="All of the map" hint="Undo brings the old fog back."><button class="btn small" onclick={()=>cover(true)}>Hide it</button><button class="btn small" onclick={()=>cover(false)}>Reveal it</button></Row>
      <Row label="The party clears fog as they move"><Switch label="The party clears fog as they move" on={scene.clears} change={clears=>set({clears})}/></Row>
      <Row label="How far the party sees" hint="0 has no limit."><input type="number" aria-label="How far the party sees" min="0" step="5" value={scene.sight} onchange={e=>set({sight:Math.max(0,e.currentTarget.valueAsNumber||0)})}/>{scene.unit}</Row>
      <Row label="Walls stop the party marker" hint="Off lets you drag it straight through."><Switch label="Walls stop the party marker" on={scene.blocks} change={blocks=>set({blocks})}/></Row>
      <Row label="Fog on your map" hint="Every battlemap. The TV always shows solid black.">{@render slide('Fog on your map',table.shade,tableLimits.shade,'%',shade=>change({shade}))}</Row>
      <Row label="Stripes in the fog" hint="Every battlemap. They set fog apart from dark artwork."><Switch label="Stripes in the fog" on={table.stripes} change={stripes=>change({stripes})}/></Row>
    {:else if tab==='mood'}
      <div class="views" role="group" aria-label="Scenery behind the map">
        {#each [...Object.entries(sceneries).map(([id,[name]])=>[id,name]),...(own?[['own','Your picture']]:[]),['map','Parchment']] as [id,name] (id)}
          <button type="button" aria-pressed={scene.scenery===id} onclick={()=>set({scenery:id as Scenery})}><span style:background-image={id==='map'?undefined:'url("'+sceneryPicture(id,own)+'")'}></span>{name}</button>
        {/each}
      </div>
      <Row label="Your own picture" hint="Behind this battlemap. Only you see scenery."><button class="btn small" onclick={pickScenery}>{own?'Replace picture':'Choose picture'}</button></Row>
      {#if scene.scenery!=='map'}
        <Row label="Blur" hint="Every battlemap.">{@render slide('Blur',table.haze,tableLimits.haze,'',haze=>change({haze}))}</Row>
        <Row label="Dots over the scenery" hint="Every battlemap."><Switch label="Dots over the scenery" on={table.dots} change={dots=>change({dots})}/></Row>
      {/if}
      <Row label="Light" hint="Tints your map and the TV."><select class="input" aria-label="Light" value={scene.light} onchange={e=>set({light:e.currentTarget.value as Light})}>{#each Object.entries(lights) as [id,[name]]}<option value={id}>{name}</option>{/each}</select></Row>
      {#if scene.light!=='day'}<Row label="How strong">{@render slide('Light strength',scene.lightStrength,[10,100,5],'%',n=>scene.lightStrength=n,save)}</Row>{/if}
      <Row label="Weather" hint="Moves on the TV, under the fog."><select class="input" aria-label="Weather" {@attach el=>{if(untrack(()=>at)==='mood')el.scrollIntoView({block:'center'})}} value={scene.weather} onchange={e=>set({weather:e.currentTarget.value as Weather})}>{#each Object.entries(weathers) as [id,name]}<option value={id}>{name}</option>{/each}</select></Row>
      {#if scene.weather!=='none'}<Row label="How heavy">{@render slide('Weather strength',scene.weatherStrength,[10,100,5],'%',n=>scene.weatherStrength=n,save)}</Row>
        <Row label="Wind" hint="Left or right of the middle. Far out is harsh.">{@render slide('Wind',scene.wind,[-100,100,5],'%',n=>scene.wind=n,save)}</Row>{/if}
      <Row label="Weather on your map too" hint="Every battlemap. The TV always has it."><Switch label="Weather on your map too" on={table.skyHere} change={skyHere=>change({skyHere})}/></Row>
    {:else if tab==='marks'}
      <Row label="Names under creature tokens"><Switch label="Names under creature tokens" on={scene.labels} change={labels=>set({labels})}/></Row>
      <Row label="Health bars on creature tokens" hint="Only you see tokens."><Switch label="Health bars on creature tokens" on={scene.bars} change={bars=>set({bars})}/></Row>
      <Row label="Size of note markers" hint="Every battlemap.">{@render slide('Size of note markers',table.noteSize,tableLimits.noteSize,'%',noteSize=>change({noteSize}))}</Row>
      <Row label="Numbers on note markers" hint="Every battlemap. Handy for numbered rooms."><Switch label="Numbers on note markers" on={table.noteNumbers} change={noteNumbers=>change({noteNumbers})}/></Row>
      <Row label="Turn bar during a fight" hint="Every battlemap. Shows whose turn it is."><Switch label="Turn bar during a fight" on={table.turnBar} change={turnBar=>change({turnBar})}/></Row>
    {:else if tab==='tv'}
      <Row label="Map size on the TV">{@render pick('Map size on the TV',tv.setup.mode,[['full','Full map'],['real','Mini scale']],v=>tv.remember({mode:v as 'full'}))}</Row>
      <Row label="Turn the picture"><button class="btn small" onclick={()=>tv.remember({rotation:(tv.setup.rotation+90)%360})}>Turn</button><output>{tv.setup.rotation}°</output></Row>
      <Row label="Dim" hint="Cuts glare.">{@render slide('Dim',Math.round(tv.setup.dim*100),[0,80,5],'%',n=>tv.remember({dim:n/100}))}</Row>
      <Row label="Show the grid"><Switch label="Show the grid on the TV" on={tv.setup.grid} change={grid=>tv.remember({grid})}/></Row>
      <Row label="Show spell areas"><Switch label="Show spell areas on the TV" on={tv.setup.areas} change={areas=>tv.remember({areas})}/></Row>
      <Row label="Show what you measure"><Switch label="Show what you measure on the TV" on={tv.setup.measure} change={measure=>tv.remember({measure})}/></Row>
      <Row label="Show light and weather"><Switch label="Show light and weather on the TV" on={tv.setup.mood} change={mood=>tv.remember({mood})}/></Row>
      <h3>Screen size</h3><TvSize/>
    {:else}
      <Row label="Tool bar on the left" hint="Right-click or Q opens the wheel either way."><Switch label="Tool bar on the left" on={table.rail} change={rail=>change({rail})}/></Row>
      <Row label="Always show tool names"><Switch label="Always show tool names" on={table.names} change={names=>change({names})}/></Row>
      <Row label="Zoom speed">{@render slide('Zoom speed',table.zoomSpeed,tableLimits.zoomSpeed,'%',zoomSpeed=>change({zoomSpeed}))}</Row>
      <Row label="Measuring shows">{@render pick('Measuring shows',table.ruler,[['both','Squares and distance'],['distance','Distance']],v=>change({ruler:v as TablePrefs['ruler']}))}</Row>
      <Row label="New battlemaps" hint="They start with this map’s grid style, units, sight, light and weather."><button class="btn small" onclick={start}>Start like this one</button></Row>
      <Row label="These tools and every “every battlemap” setting"><button class="btn small" onclick={()=>change(tableDefaults)}>Reset</button></Row>
    {/if}
  </div>
</div>
<style>
.card{position:absolute;z-index:6;top:12px;right:12px;width:min(640px,calc(100% - 24px));height:min(600px,calc(100% - 24px));display:grid;grid-template-columns:172px minmax(0,1fr);background:var(--bg-note);border:1px solid var(--line-strong);border-radius:max(6px,var(--radius));overflow:hidden;box-shadow:0 14px 40px #0006;font:13px var(--font-ui);color:var(--ink)}
nav{display:flex;flex-direction:column;gap:2px;padding:14px 8px;background:var(--bg-raised);border-right:1px solid var(--line);overflow:auto}
nav strong{font:600 17px var(--font-display);padding:0 8px 8px}
nav button{display:flex;align-items:center;gap:9px;padding:8px;text-align:left;border-radius:var(--radius-sm);color:var(--ink-2)}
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
