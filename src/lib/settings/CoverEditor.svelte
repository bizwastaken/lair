<script lang="ts">
  // The front of this book: its picture, and how the title is lettered over it.
  import {app} from '../store.svelte';
  import {pickImage} from '../image';
  import {coverOf,LEATHERS,leatherOf} from '../books';
  import {ALIGNS,BEHINDS,BORDERS,COVER_FONTS,coverDesign,LIMITS,LOOKS,PLAIN_COVER,wear,type CoverDesign} from '../coverDesign';
  import BookCover from '../components/BookCover.svelte';
  import BookSpine from '../components/BookSpine.svelte';
  import Icon from '../components/Icon.svelte';

  const title=$derived(app.settings.name||'Gamemaster');
  const leather=$derived(leatherOf(app.settings,title));
  const picture=$derived(coverOf(app.settings,title,p=>app.asset(p)));
  // What is on screen while a slider or the picture is being moved. It is saved on letting go.
  let moving=$state.raw<CoverDesign|null>(null);
  const design=$derived(moving??coverDesign(app.settings.coverText));
  const touched=$derived((Object.keys(PLAIN_COVER) as (keyof CoverDesign)[]).some(k=>design[k]!==PLAIN_COVER[k]));
  const same=(d:CoverDesign)=>(Object.keys(d) as (keyof CoverDesign)[]).every(k=>d[k]===design[k]);
  const show=(part:Partial<CoverDesign>)=>{moving={...design,...part}};
  function save(){
    if(!moving)return;
    void app.setSetting('coverText',moving);
    moving=null;
  }
  const set=(part:Partial<CoverDesign>)=>{show(part);save()};
  async function setCover(){
    const world=app.worldPath;
    const url=await pickImage(1400);
    if(url&&world===app.worldPath){await app.setSetting('cover',url);set({px:50,py:50,zoom:100})}
  }
  const COLOURS=['#fff6e4','#ffffff','#e8b46e','#c9a227','#8a2f2b','#2f4a3a','#26344a','#1c1712'];
</script>

{#snippet slider(key:keyof typeof LIMITS,name:string,unit='%')}
  <label class="line"><span>{name}</span>
    <input type="range" min={LIMITS[key][0]} max={LIMITS[key][1]} value={design[key]} oninput={e=>show({[key]:e.currentTarget.valueAsNumber})} onchange={save}/>
    <output>{Math.round(design[key])}{unit}</output></label>
{/snippet}
{#snippet choices(name:string,key:'align'|'behind'|'border',list:readonly {id:string;name:string}[])}
  <div class="line"><span>{name}</span><div class="chips" role="group" aria-label={name}>
    {#each list as c}<button class="chip" class:on={design[key]===c.id} aria-pressed={design[key]===c.id} onclick={()=>set({[key]:c.id})}>{c.name}</button>{/each}
  </div></div>
{/snippet}
{#snippet colours(name:string,key:'color'|'behindColor'|'spineColor')}
  <div class="line"><span>{name}</span><div class="chips">
    {#if key!=='color'}<button class="chip" class:on={!design[key]} aria-pressed={!design[key]} onclick={()=>set({[key]:''})}>{key==='spineColor'?'Cream':'Leather'}</button>{/if}
    {#each COLOURS as c}<button class="swatch small" style:background={c} aria-label={name+' '+c} title={c} aria-pressed={design[key]===c} onclick={()=>set({[key]:c})}></button>{/each}
    <input type="color" aria-label={name+', any colour'} title="Any colour" value={design[key]||(key==='spineColor'?'#fff6e4':'#1c1712')} oninput={e=>show({[key]:e.currentTarget.value})} onchange={save}/>
  </div></div>
{/snippet}

<div class="editor">
  <div class="preview">
    <div class="both"><BookSpine {title} kind={app.kind} {leather} {design} scale={1.6}/>
    <BookCover {title} kind={app.kind} {leather} {picture} {design} scale={1.6} change={show} done={save}/></div>
    <p>Drag the title or the picture to move it.</p>
    {#if touched}<button class="btn" onclick={()=>set(PLAIN_COVER)}>Start over</button>{/if}
  </div>
  <div class="controls">
    <h3>Looks</h3>
    <div class="looks">
      {#each LOOKS as l (l.id)}
        {@const worn=wear(l.design,design)}
        <button class="look" aria-pressed={same(worn)} onclick={()=>set(worn)}>
          <BookCover {title} kind={app.kind} {leather} {picture} design={worn} scale={.5}/>{l.name}
        </button>
      {/each}
    </div>
    <h3>Title</h3>
    <label class="line top"><span>Words</span><textarea class="input" rows="2" maxlength="200" placeholder={title} value={design.text} oninput={e=>show({text:e.currentTarget.value})} onchange={save}></textarea></label>
    <label class="line"><span>Small line</span><input class="input" maxlength="200" placeholder="The kind of book" value={design.small} disabled={!design.showSmall} oninput={e=>show({small:e.currentTarget.value})} onchange={save}/></label>
    <div class="line"><span>Show</span><div class="chips">
      <button class="chip" class:on={design.showText} aria-pressed={design.showText} onclick={()=>set({showText:!design.showText})}>Title</button>
      <button class="chip" class:on={design.showSmall} aria-pressed={design.showSmall} onclick={()=>set({showSmall:!design.showSmall})}>Small line</button>
    </div></div>
    <div class="line top"><span>Font</span><div class="chips">
      {#each COVER_FONTS as f}<button class="chip font" class:on={design.font===f.id} aria-pressed={design.font===f.id} style:font-family={f.css} onclick={()=>set({font:f.id})}>{f.name}</button>{/each}
      <button class="chip" class:on={design.font==='own'} aria-pressed={design.font==='own'} onclick={()=>set({font:'own'})}>From this computer</button>
      {#if design.font==='own'}<input class="input own" aria-label="Font name" placeholder="Font name, such as Papyrus" value={design.ownFont} oninput={e=>show({ownFont:e.currentTarget.value})} onchange={save}/>{/if}
    </div></div>
    <div class="line"><span>Style</span><div class="chips">
      <button class="chip" class:on={design.bold} aria-pressed={design.bold} onclick={()=>set({bold:!design.bold})}><b>Bold</b></button>
      <button class="chip" class:on={design.italic} aria-pressed={design.italic} onclick={()=>set({italic:!design.italic})}><i>Italic</i></button>
      <button class="chip" class:on={design.caps} aria-pressed={design.caps} onclick={()=>set({caps:!design.caps})}>CAPITALS</button>
    </div></div>
    {@render slider('size','Size')}
    {@render slider('smallSize','Small line size')}
    {@render slider('spacing','Letter spacing','')}
    {@render slider('line','Line spacing')}
    {@render choices('Align','align',ALIGNS.map(id=>({id,name:{left:'Left',center:'Centre',right:'Right'}[id]})))}
    {@render colours('Colour','color')}
    {@render choices('Behind it','behind',BEHINDS)}
    {#if design.behind!=='none'}{@render colours('Behind colour','behindColor')}{/if}
    <h3>Picture</h3>
    <div class="line"><span>Picture</span><div class="chips">
      <button class="btn" onclick={setCover}><Icon name="image" size={14}/> Choose picture</button>
      {#if app.settings.cover}<button class="btn" onclick={()=>app.setSetting('cover','')}>Use the banner</button>{/if}
    </div></div>
    {@render slider('zoom','Zoom')}
    {@render slider('dim','Darken')}
    {@render choices('Border','border',BORDERS)}
    <h3>Spine</h3>
    <div class="line"><span>Leather</span><div class="chips">
      {#each LEATHERS as l}<button class="swatch" style:background={'var(--leather-'+l+')'} title={l[0].toUpperCase()+l.slice(1)} aria-label={l+' spine'} aria-pressed={leather===l} onclick={()=>app.setSetting('leather',l)}></button>{/each}
    </div></div>
    {@render colours('Name colour','spineColor')}
  </div>
</div>

<style>
  .editor{display:flex;flex-wrap:wrap;align-items:flex-start;gap:20px 32px}
  .preview{position:sticky;top:12px;flex:0 0 auto;width:392px;display:flex;flex-direction:column;align-items:flex-start;gap:10px}
  .both{display:flex;align-items:flex-end;gap:16px}
  .preview p{margin:0;font-size:12.5px;color:var(--ink-2)}
  .controls{flex:1 1 320px;min-width:0}
  h3{margin:0 0 6px;font:600 17px/1.3 var(--font-display);color:var(--ink)}
  .controls > h3:not(:first-child){margin-top:18px}
  .line{display:grid;grid-template-columns:104px minmax(0,1fr) auto;align-items:center;gap:4px 12px;min-height:36px;padding:3px 0;font-size:13px;color:var(--ink)}
  .line.top{align-items:start}
  .line.top > span{padding-top:7px}
  .line > .input,.line > .chips{grid-column:2/-1}
  .line input[type=range]{width:100%;min-width:0}
  output{width:44px;text-align:right;font-size:12px;color:var(--ink-2);font-variant-numeric:tabular-nums}
  textarea{resize:vertical;height:auto;min-height:52px;line-height:1.4}
  .looks{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:10px 6px;margin-bottom:18px}
  .look{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:6px;padding:7px 2px;border:1px solid transparent;font-size:12.5px;color:var(--ink-2)}
  .look:hover{background:var(--accent-soft);color:var(--ink)}
  .look[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--ink)}
  .chips{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
  .font{font-size:16px;line-height:1.2}
  .own{flex:1 1 200px}
  .swatch{width:30px;height:30px;border:1px solid var(--line-strong)}
  .swatch.small{width:24px;height:24px}
  .swatch[aria-pressed=true]{outline:2px solid var(--accent);outline-offset:2px}
  input[type=color]{width:38px;height:26px;padding:0;border:1px solid var(--line-strong);background:none;cursor:pointer}
</style>
