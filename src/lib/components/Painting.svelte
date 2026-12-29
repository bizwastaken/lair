<script lang="ts" module>
  const paintings = {
    departure: ['Thomas Cole', 'The Departure', '1837', '38%'],
    return: ['Thomas Cole', 'The Return', '1837', '45%'],
    'architects-dream': ['Thomas Cole', 'The Architect’s Dream', '1840', '42%'],
    'empire-destruction': ['Thomas Cole', 'The Course of Empire: Destruction', '1836', '45%'],
    'empire-arcadia': ['Thomas Cole', 'The Arcadian State', '1836', '50%'],
    twilight: ['Frederic Edwin Church', 'Twilight in the Wilderness', '1860', '55%'],
    sierra: ['Albert Bierstadt', 'Among the Sierra Nevada', '1868', '50%'],
    'pine-forest': ['Ivan Shishkin', 'Morning in a Pine Forest', '1889', '50%']
  };
  export type PaintingKey = keyof typeof paintings;
  export const galleries:Record<string,PaintingKey> = {
    character:'departure',location:'sierra',lore:'architects-dream',session:'return',event:'empire-destruction',
    creature:'pine-forest',faction:'empire-arcadia',quest:'twilight',item:'architects-dream'
  };
</script>

<script lang="ts">
  import {app} from '../store.svelte';
  import {pickImage} from '../image';
  import Icon from './Icon.svelte';
  let {painting,custom='',scope='',change,locked=false}:{
    painting:PaintingKey;custom?:string;scope?:string;change?:(url:string|null)=>void;locked?:boolean
  }=$props();
  type Crop={height?:number;scale?:number;position?:number;image?:string};
  const key=$derived('bannerCrop.'+scope);
  const saved=$derived((app.settings[key]??{}) as Crop);
  let draft=$state<Crop>(),host=$state<HTMLDivElement>();
  const crop=$derived(draft??saved);
  // A note keeps its own height. Every other page shares one, so they always match.
  // Before that was shared, only the Dashboard's height counted: 360 was the full height.
  const own=$derived(scope.startsWith('note.'));
  const shared=$derived(Number(app.settings.bannerScaleV1)||((app.settings['bannerCrop.dashboard'] as Crop|undefined)?.height??360)/360);
  const scale=$derived(draft?.scale??shared);
  // A picture kept in the campaign folder is saved as a short path. One that is missing gives way to the painting.
  const image=$derived(app.asset(crop.image||custom));
  let broken=$state('');
  const shown=$derived(image===broken?'':image);
  $effect(()=>{
    if(!scope||!host)return;
    const parent=host.parentElement!;
    if(!own)parent.style.setProperty('--banner-scale',String(scale));
    else if(crop.height)parent.style.setProperty('--banner-height',crop.height+'px');
    return ()=>{parent.style.removeProperty('--banner-height');parent.style.removeProperty('--banner-scale')};
  });
  function store({scale:size,...next}:Crop){
    draft=undefined;
    if(!own&&size&&size!==shared)void app.setSetting('bannerScaleV1',size).catch(()=>app.notify('Could not save banner settings.','error'));
    void app.setSetting(key,next).catch(()=>app.notify('Could not save banner settings.','error'));
  }
  async function replace(){
    const target=key,url=await pickImage(2400);
    if(!url||target!==key||!host?.isConnected)return;
    if(change)change(url);
    else if(scope==='dashboard')await app.setSetting('banner',url);
    else store({...saved,image:url});
  }
  const work = $derived(paintings[painting]);
</script>

<div bind:this={host} class="painting" class:banner={!!scope} title={shown ? 'Campaign artwork' : work[0]+' · '+work[1]+', '+work[2]}>
  <div class="landscape" style:background-image={'url("'+(shown || '/art/'+painting+'.jpg')+'")'} style:background-position={'center '+(crop.position!=null?crop.position+'%':shown?'center':work[3])}></div>
  {#if image}<img hidden src={image} alt="" onerror={()=>broken=image}/>{/if}
</div>

{#if scope&&!locked}
  <!-- Behind the page's own buttons: only the far right of the banner shows the banner controls. -->
  <div class="edge"></div>
  <div class="adjust" class:open={draft}>
    {#if draft}
      {#if own}<label>Height<input type="range" min="100" max="460" step="5" value={draft.height??host?.parentElement?.offsetHeight} oninput={e=>draft={...draft,height:e.currentTarget.valueAsNumber}}/></label>
      {:else}<label title="Sets the height on every page except notes">Height<input type="range" min="0.65" max="1.3" step="0.01" value={scale} oninput={e=>draft={...draft,scale:e.currentTarget.valueAsNumber}}/></label>{/if}
      <label>Position<input type="range" min="0" max="100" value={draft.position??(shown?50:parseInt(work[3]))} oninput={e=>draft={...draft,position:e.currentTarget.valueAsNumber}}/></label>
      <button title="Reset framing" onclick={()=>draft={image:saved.image,...!own&&{scale:1}}}><Icon name="rotate-ccw" size={14}/></button>
      <button title="Cancel" onclick={()=>draft=undefined}><Icon name="x" size={14}/></button>
      <button onclick={()=>store({...draft})}>Done</button>
    {:else}
      <button title="Adjust banner" onclick={()=>draft={...saved}}><Icon name="sliders-horizontal" size={15}/></button>
      <button title="Change banner" onclick={replace}><Icon name="image" size={15}/></button>
      {#if image}<button title="Restore painting" onclick={()=>{if(change)change(null);else if(scope==='dashboard')void app.setSetting('banner','');else store({})}}><Icon name="rotate-ccw" size={14}/></button>{/if}
    {/if}
  </div>
{/if}

<style>
  .adjust{position:absolute;top:9px;right:10px;z-index:3;display:flex;max-width:calc(100% - 20px);flex-wrap:wrap;align-items:center;gap:3px;padding:3px;color:var(--ink);background:var(--bg-raised);border-radius:var(--radius);opacity:0;font:500 12px var(--font-ui)}
  .edge{position:absolute;inset:0 0 0 auto;width:min(150px,30%);z-index:-1}
  .edge:hover+.adjust,.adjust:hover,.adjust.open,.adjust:has(:focus-visible){opacity:1}
  .adjust button,.adjust label{display:flex;align-items:center;justify-content:center;gap:6px;min-height:27px;padding:0 7px;color:var(--ink)}
  .adjust button:hover{color:var(--accent);background:var(--accent-soft)}
  .adjust input{width:clamp(56px,10vw,110px);accent-color:var(--accent)}
  .painting.banner::after{background:linear-gradient(0deg,color-mix(in srgb,var(--binding) 92%,transparent),color-mix(in srgb,var(--binding) 27%,transparent) 50%,transparent);background-origin:border-box;outline:none;border-bottom:4px double var(--art-accent)}

  .painting { position:absolute; inset:0; overflow:hidden; background:var(--binding); z-index:-1; }
  .landscape { position:absolute; inset:0; background-size:cover; }
  .painting::after { content:""; position:absolute; inset:0; background:linear-gradient(90deg,#20120ad9,#25130b52 60%,#21100512),linear-gradient(0deg,#170b065e,transparent 65%); outline:1px solid #f8d2977a; outline-offset:-6px; }
</style>
