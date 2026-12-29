<script module lang="ts">
  // The part last looked at, so it opens there again.
  let last:'grid'|'party'|'scenery'='grid';
</script>
<script lang="ts">
  // This battlemap's settings, in three short parts. The map stays in sight, so each change shows as it is made.
  // The TV has its own card (TvControls), and lining the grid up belongs to the Grid tool.
  import type {Snippet} from 'svelte';
  import {app} from '../../lib/store.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import Row from '../../lib/settings/Row.svelte';
  import Switch from '../../lib/settings/Switch.svelte';
  import {lights,setLight,setWeather,weatherIcons,weathers,type Light,type Weather} from './light';
  import {changeUnit,type Scene} from './scene';
  import {sceneries,sceneryThumb,type Scenery} from './scenery';
  let {scene=$bindable(),own,save,align,start,basics,onclose}:{
    scene:Scene;/** This map's own background picture, if it has one. */ own?:string;save:()=>void;align:()=>void;
    /** Use this map's settings for new ones. */ start:()=>void;
    /** The map's own name and picture. */ basics?:Snippet;onclose:()=>void;
  }=$props();
  const uid=$props.id();
  const parts=[['grid','Grid','grid-3x3'],['party','Party','users'],['scenery','Scenery','cloud-sun']] as const;
  let part=$state(last);
  const open=(id:typeof last)=>{part=last=id};
  const set=(next:Partial<Scene>)=>{Object.assign(scene,next);save()};
  const inks:[string,string][]=[['Automatic',''],['White','#ffffff'],['Black','#15110d'],['Red','#a3342a'],['Blue','#2f5f94'],['Gold','#d9a441']];
  const hex=$derived(scene.gridKind==='hex');
  const far=$derived(scene.unit==='m'?18:60);
  const backgrounds=$derived<[string,string,string][]>([...Object.entries(sceneries).map(([id,[name]])=>[id,name,sceneryThumb(id)] as [string,string,string]),
    ...(own?[['own','Your picture',own] as [string,string,string]]:[]),['map','Parchment','']]);
  function arrows(e:KeyboardEvent){
    const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
    if(!step)return;
    e.preventDefault();e.stopPropagation();
    open(parts[(parts.findIndex(p=>p[0]===part)+step+parts.length)%parts.length][0]);
    (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`#${CSS.escape(uid+part)}`)?.focus();
  }
</script>
{#snippet slide(label:string,value:number,limits:readonly [number,number,number],ends:[string,string],move:(n:number)=>void)}
  <span class="slide"><small>{ends[0]}</small><input type="range" aria-label={label} min={limits[0]} max={limits[1]} step={limits[2]} {value} oninput={e=>move(e.currentTarget.valueAsNumber)} onchange={save}/><small>{ends[1]}</small></span>
{/snippet}
{#snippet pick(label:string,value:string,options:[string,string][],run:(v:string)=>void)}
  <div class="seg" role="group" aria-label={label}>{#each options as [id,name]}<button type="button" aria-pressed={value===id} onclick={()=>run(id)}>{name}</button>{/each}</div>
{/snippet}
<div class="card" role="dialog" aria-label="Battlemap settings">
  <header><h2>Battlemap settings</h2><button class="shut" title="Close" aria-label="Close settings" onclick={onclose}><Icon name="x" size={16}/></button></header>
  {#if basics}<div class="basics">{@render basics()}</div>{/if}
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div class="tabs" role="tablist" aria-label="Battlemap settings" onkeydown={arrows}>
    {#each parts as [id,name,icon]}<button type="button" role="tab" id={uid+id} aria-selected={part===id} aria-controls={uid+'page'} tabindex={part===id?0:-1} onclick={()=>open(id)}><Icon name={icon} size={16}/>{name}</button>{/each}
  </div>
  <div class="page" role="tabpanel" id={uid+'page'} aria-labelledby={uid+part}>
    {#if part==='grid'}
      <Row label="Grid type">{@render pick('Grid type',scene.gridKind,[['square','Square'],['hex','Hex']],v=>set({gridKind:v as Scene['gridKind'],show:true}))}</Row>
      <Row label="Grid alignment" hint={hex?'Adjust the number of hexes across the map and shift the grid to align it.':'Trace a row of printed squares to match the grid to the map.'}><button class="btn small" onclick={align}>{hex?'Adjust grid':'Match grid'}</button></Row>
      <Row label="Show grid lines"><Switch label="Show grid lines" on={scene.show} change={show=>set({show})}/></Row>
      {#if scene.show}
        <Row label="Line colour"><span class="inks">{#each inks as [name,ink]}<button type="button" title={name} aria-label={name} aria-pressed={scene.gridInk===ink} class:auto={!ink} style:background={ink||undefined} onclick={()=>set({gridInk:ink})}></button>{/each}</span></Row>
        <Row label="Line strength">{@render slide('Line strength',scene.opacity,[5,100,5],['Faint','Solid'],n=>scene.opacity=n)}</Row>
      {/if}
      <Row label="Snap to grid" hint="Centre tokens on the grid. Hold Alt while dragging to place them freely."><Switch label="Snap to grid" on={scene.snap} change={snap=>set({snap})}/></Row>
      <Row label={hex?"Distance per hex":"Distance per square"}><input type="number" aria-label={hex?"Size of one hex":"Size of one square"} min=".1" step="any" value={scene.feet} onchange={e=>{const n=e.currentTarget.valueAsNumber;if(n>=.1)set({feet:n});else e.currentTarget.value=String(scene.feet)}}/>
        {@render pick('Units',scene.unit,[['ft','Feet'],['m','Metres']],v=>set(changeUnit(scene,v as Scene['unit'])))}</Row>
      {#if !hex}<Row label="Moving diagonally" hint={scene.diagonal==='single'?'Every diagonal square costs the same as a straight one.':'Every second diagonal square costs double.'}>{@render pick('Moving diagonally',scene.diagonal,[['single',scene.feet+' '+scene.unit],['alternating',`${scene.feet}, then ${+(scene.feet*2).toFixed(2)} ${scene.unit}`]],v=>set({diagonal:v as Scene['diagonal']}))}</Row>{/if}
    {:else if part==='party'}
      <Row label="How far the party sees" hint="Fog clears up to this distance.">
        {#if scene.sight}<input type="number" aria-label="How far the party sees" min="1" step={scene.unit==='m'?1.5:5} value={scene.sight} onchange={e=>{const n=e.currentTarget.valueAsNumber;if(n>0)set({sight:n});else e.currentTarget.value=String(scene.sight)}}/><span class="unit">{scene.unit}</span>{/if}
        <button type="button" class="chip" class:on={!scene.sight} aria-pressed={!scene.sight} onclick={()=>set({sight:scene.sight?0:far})}>No limit</button>
      </Row>
      <Row label="Clear fog as the party moves" hint="When off, you clear the fog yourself with the Fog tool."><Switch label="Clear fog as the party moves" on={scene.clears} change={clears=>set({clears})}/></Row>
      <Row label="Walls block movement" hint="Tokens and the party stop at walls and closed doors. Hold Shift while dragging to go through."><Switch label="Walls block movement" on={scene.blocks} change={blocks=>set({blocks})}/></Row>
    {:else}
      <h3>Light</h3>
      <div class="tiles" role="group" aria-label="Light">
        {#each Object.entries(lights) as [id,[name,tint]]}<button type="button" aria-pressed={scene.light===id} onclick={()=>{setLight(scene,id as Light);save()}}><i style:background-image={`url("${sceneryThumb('lake')}")`}><b style:background={tint||undefined}></b></i>{name}</button>{/each}
      </div>
      <h3>Weather</h3>
      <div class="tiles words" role="group" aria-label="Weather">
        {#each Object.entries(weathers) as [id,name]}<button type="button" aria-pressed={scene.weather===id} onclick={()=>{setWeather(scene,id as Weather);save()}}><Icon name={weatherIcons[id as Weather]} size={16}/>{name}</button>{/each}
      </div>
      {#if scene.weather!=='none'}<Row label="Weather strength">{@render slide('Weather strength',scene.weatherStrength,[10,100,5],['Light','Heavy'],n=>scene.weatherStrength=n)}</Row>{/if}
      <h3>Background</h3>
      <p>Blurred around the map. Only you see it.</p>
      <div class="tiles" role="group" aria-label="Background">
        {#each backgrounds as [id,name,picture]}<button type="button" aria-pressed={scene.scenery===id} onclick={()=>set({scenery:id as Scenery})}><i class:plain={!picture}>{#if picture}<img src={picture} alt=""/>{/if}</i>{name}</button>{/each}
      </div>
    {/if}
  </div>
  <footer>
    <button class="btn small ghost" title="Toolbar, zoom, fog and player screen options" onclick={()=>{onclose();app.settingsOpen={tab:'core:vtt'}}}><Icon name="settings" size={13}/>VTT options</button>
    <button class="btn small" title="New battlemaps will start with this map’s grid, party and scenery settings" onclick={start}>Use for new battlemaps</button>
  </footer>
</div>
<style>
.card{position:absolute;z-index:6;top:12px;right:12px;width:min(420px,calc(100% - 24px));max-height:calc(100% - 24px);display:flex;flex-direction:column;background:var(--bg-note);border:1px solid var(--line-strong);border-radius:max(6px,var(--radius));overflow:hidden;box-shadow:0 14px 40px #0006;font:13px var(--font-ui);color:var(--ink)}
header,footer{flex:none;display:flex;align-items:center;justify-content:space-between;padding:12px 18px 10px}
footer{padding-block:9px;border-top:1px solid var(--line)}
h2{font:600 20px var(--font-display);margin:0;color:var(--ink)}
.basics{flex:none;padding:0 18px 14px}
.tabs{flex:none;display:grid;grid-template-columns:repeat(3,1fr);padding:0 18px;border-bottom:1px solid var(--line-strong)}
.tabs button{display:flex;align-items:center;justify-content:center;gap:7px;padding:9px 4px;margin-bottom:-1px;border-bottom:3px solid transparent;font-weight:550;color:var(--ink-2)}
.tabs button:hover{color:var(--accent)}
.tabs [aria-selected=true]{color:var(--accent);border-color:var(--accent)}
.page{flex:0 1 auto;min-height:0;padding:4px 18px 14px;overflow:auto;scrollbar-width:thin}
.page>:global(.row:first-child){border-top:0}
h3{font:600 16px var(--font-display);margin:14px 0 8px;color:var(--h2)}
.page p{margin:-5px 0 8px;font-size:12.5px;color:var(--ink-2)}
.shut{padding:6px;color:var(--ink-2)}
.shut:hover{color:var(--accent)}
button{font:inherit}
button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.seg{display:flex;border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden}
.seg button{padding:6px 11px;white-space:nowrap;color:var(--ink-2)}
.seg button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
.seg button[aria-pressed=false]:hover{background:var(--accent-soft)}
.inks{display:flex;gap:8px}
.inks button{width:24px;height:24px;border-radius:50%;border:1px solid var(--line-strong)}
.inks .auto{background:linear-gradient(135deg,#fff 50%,#15110d 50%)}
.inks button[aria-pressed=true]{outline:2px solid var(--accent);outline-offset:2px}
.tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.tiles button{display:grid;gap:5px;padding:4px 4px 6px;border:1px solid var(--line);border-radius:var(--radius-sm);background:color-mix(in srgb,var(--bg-raised) 62%,transparent);font-size:12.5px;text-align:center;color:var(--ink)}
.tiles button:hover{border-color:var(--accent)}
.tiles button[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent);background:var(--accent-soft);color:var(--accent);font-weight:600}
.tiles i{position:relative;display:block;height:38px;overflow:hidden;border-radius:max(2px,calc(var(--radius-sm) - 2px));background:center/cover}
.tiles img{display:block;width:100%;height:100%;object-fit:cover}
.tiles i.plain{background:var(--bg-input);border:1px solid var(--line)}
.tiles b{position:absolute;inset:0;opacity:.7;mix-blend-mode:multiply}
.tiles.words{gap:6px}
.words button{display:flex;align-items:center;gap:7px;padding:8px 7px;text-align:left;white-space:nowrap}
.words button :global(svg){flex:none}
.words+:global(.row){border-top:0}
.slide{display:flex;align-items:center;gap:8px}
.slide small,.unit{font-size:12px;color:var(--ink-2)}
input[type=range]{width:120px;accent-color:var(--accent)}
input[type=number]{width:64px;height:30px;padding:0 8px;background:var(--bg-input);color:inherit;border:1px solid var(--line-strong);border-radius:var(--radius-sm)}
.card :global(.row){padding:11px 0;font-size:13px;gap:8px 16px}
.card :global(.row .name){flex-basis:150px}
.card :global(.row .name small){font-size:12px}
</style>
