<script lang="ts">
  // The front of this book: its title, a style, its picture and its colour. Anything finer
  // comes from the style, and a cover made with the older settings keeps all it had.
  import {app} from '../store.svelte';
  import {pickImage} from '../image';
  import {coverOf,LEATHERS,leatherOf} from '../books';
  import {coverDesign,LIMITS,LOOKS,PLAIN_COVER,sameLook,wear,type CoverDesign} from '../coverDesign';
  import BookCover from '../components/BookCover.svelte';
  import Icon from '../components/Icon.svelte';

  const title=$derived(app.settings.name||'Gamemaster');
  const leather=$derived(leatherOf(app.settings,title));
  const picture=$derived(coverOf(app.settings,title,p=>app.asset(p)));
  // What is on screen while something is being moved. It is saved on letting go.
  let moving=$state.raw<CoverDesign|null>(null);
  const design=$derived(moving??coverDesign(app.settings.coverText));
  const look=$derived(LOOKS.find(l=>sameLook(wear(l.design,design),design)));
  // A cover that isn't one of the styles is offered beside them, so trying one loses nothing.
  let aside=$state.raw<CoverDesign|null>(null);
  const own=$derived(look?aside:design);
  const show=(part:Partial<CoverDesign>)=>{moving={...design,...part}};
  function save(){
    if(!moving)return;
    void app.setSetting('coverText',moving);
    moving=null;
  }
  const set=(part:Partial<CoverDesign>)=>{show(part);save()};
  function choose(d:CoverDesign){if(!look)aside=design;set(d)}
  async function setCover(){
    const world=app.worldPath;
    const url=await pickImage(1400);
    if(url&&world===app.worldPath){await app.setSetting('cover',url);set({px:50,py:50,zoom:100})}
  }
  const NAMES={oxblood:'Red',forest:'Green',navy:'Blue',umber:'Brown',plum:'Purple',slate:'Grey'};
</script>

{#snippet tile(name:string,d:CoverDesign,on:boolean)}
  <button class="look" aria-pressed={on} onclick={()=>choose(d)}><BookCover {title} kind={app.kind} {leather} {picture} design={d} scale={.5}/>{name}</button>
{/snippet}

<div class="editor">
  <div class="preview">
    <BookCover {title} kind={app.kind} {leather} {picture} {design} scale={1.3} change={show} done={save}/>
    <p>Drag the title or picture to move it.</p>
    <div class="row">
      <button class="btn" onclick={setCover}><Icon name="image" size={14}/> {app.settings.cover?'Change picture':'Choose picture'}</button>
      {#if app.settings.cover}<button class="btn ghost" onclick={()=>app.setSetting('cover','')}>Remove</button>{/if}
    </div>
    <div class="row" role="group" aria-label="Book colour">
      {#each LEATHERS as l}<button class="swatch" style:background={'var(--leather-'+l+')'} title={NAMES[l]} aria-label={NAMES[l]} aria-pressed={leather===l} onclick={()=>app.setSetting('leather',l)}></button>{/each}
    </div>
  </div>
  <div class="controls">
    <h3>Title</h3>
    <input class="input" aria-label="Title" maxlength="200" placeholder={title} value={design.text.replace(/\n/g,' ')} oninput={e=>show({text:e.currentTarget.value,showText:true})} onchange={save}/>
    <label class="size"><span>Smaller</span><input type="range" aria-label="Title size" min={LIMITS.size[0]} max={LIMITS.size[1]} value={design.size} oninput={e=>show({size:e.currentTarget.valueAsNumber})} onchange={save}/><span>Larger</span></label>

    <h3>Style</h3>
    <div class="looks">
      {#if own}{@render tile('Yours',wear(own,design),!look)}{/if}
      {#each LOOKS as l (l.id)}{@render tile(l.name,wear(l.design,design),look===l)}{/each}
    </div>
  </div>
</div>

<style>
  .editor{display:flex;flex-wrap:wrap;align-items:flex-start;gap:20px 34px;margin-top:4px}
  .preview{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:11px}
  .preview p{margin:0;font-size:12.5px;color:var(--ink-2)}
  .controls{flex:1 1 330px;min-width:0}
  h3{margin:20px 0 8px;font:600 18px/1.3 var(--font-display);color:var(--ink)}
  .controls > h3:first-child{margin-top:0}
  .input{width:100%}
  .size{display:flex;align-items:center;gap:10px;margin-top:10px;font-size:12.5px;color:var(--ink-2)}
  .size input{flex:1;min-width:0}
  .looks{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:8px}
  .look{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:7px;padding:9px 4px 7px;border:1px solid transparent;border-radius:var(--radius-sm);font-size:13px;color:var(--ink-2)}
  .look:hover{background:var(--accent-soft);color:var(--ink)}
  .look[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft);color:var(--ink)}
  .row{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:9px}
  .swatch{width:28px;height:28px;border:1px solid var(--line-strong);border-radius:var(--radius-sm)}
  .swatch[aria-pressed=true]{outline:2px solid var(--accent);outline-offset:2px}
</style>
