<script lang="ts">
  import {onMount,untrack} from 'svelte';
  import {movable} from '../floating.svelte';
  import {design,emblems,frames,patterns,colours,palette,drawArms,type Arms} from '../heraldry';
  import Icon from './Icon.svelte';

  let {name,initial,replacing,save,close}:{name:string;initial:unknown;replacing:boolean;save:(arms:Arms,picture:string)=>void;close:()=>void}=$props();
  let draft=$state(untrack(()=>design(initial)));
  let canvas:HTMLCanvasElement,dialog:HTMLDialogElement;
  onMount(()=>dialog.showModal());
  $effect(()=>drawArms(canvas,draft));
  const random=<T,>(list:readonly T[])=>list[Math.floor(Math.random()*list.length)];
  function shuffle(){
    draft={...palette(Math.floor(Math.random()*colours.length)),emblem:random(Object.keys(emblems)),frame:random(frames),pattern:random(patterns)};
  }
</script>

<dialog use:movable bind:this={dialog} aria-label="Faction heraldry" oncancel={close} onkeydown={e=>e.stopPropagation()}>
  <header><Icon name="shield"/><h2>{name}</h2><button class="ib" aria-label="Close heraldry" onclick={close}><Icon name="x"/></button></header>
  <canvas width="1800" height="600" bind:this={canvas} aria-label="Heraldry preview"></canvas>
  <section class="picker">
    <h3>Emblem <span>{draft.emblem}</span></h3>
    <div class="symbols">
      {#each Object.entries(emblems) as [name,path]}
        <button title={name} aria-label={name} aria-pressed={name===draft.emblem} onclick={()=>draft.emblem=name}>
          <svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d={path}/></svg>
        </button>
      {/each}
    </div>
  </section>
  <section class="settings">
    <div class="row">
      <label>Background<select class="input" bind:value={draft.pattern}>{#each patterns as p}<option>{p}</option>{/each}</select></label>
      <label>Decoration<select class="input" bind:value={draft.frame}>{#each frames as f}<option>{f}</option>{/each}</select></label>
    </div>
    <h3>Colours</h3>
    <div class="row">
      {#each colours as trio,i}
        <button class="sample" aria-label={'Palette '+(i+1)} style:background={trio[0]} onclick={()=>Object.assign(draft,palette(i))}>
          <span style:background={trio[2]}></span>
        </button>
      {/each}
    </div>
    <div class="row">
      <label class="swatch"><input type="color" bind:value={draft.field}/>Background</label>
      {#if draft.pattern!=='Plain'}<label class="swatch"><input type="color" bind:value={draft.second}/>Second colour</label>{/if}
      <label class="swatch"><input type="color" bind:value={draft.ink}/>Emblem</label>
    </div>
    {#if replacing}<p>This replaces the faction picture. You can restore it from the picture menu.</p>{/if}
  </section>
  <footer><button class="btn ghost" onclick={shuffle}><Icon name="dices" size={16}/>Randomise</button><button class="btn" onclick={close}>Cancel</button>
    <button class="btn primary" onclick={()=>save($state.snapshot(draft),canvas.toDataURL())}>Apply heraldry</button></footer>
</dialog>

<style>
  dialog{width:min(610px,94vw);max-height:94vh;overflow:auto;margin:auto;padding:0;background:var(--bg-note);color:var(--ink);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  dialog::backdrop{background:color-mix(in srgb,black 52%,transparent)}
  header,footer,.row,.swatch{display:flex;align-items:center;gap:10px}
  header,footer{padding:12px 20px;background:var(--bg-raised)}
  footer{border-top:1px solid var(--line);flex-wrap:wrap}
  h2,footer button:first-child{margin:0 auto 0 0}
  h2{font:600 23px var(--font-display);overflow-wrap:anywhere}
  canvas{width:100%;display:block}
  section{padding:16px 20px}
  .picker{padding-bottom:0}
  .settings{padding-top:0}
  .settings .row:last-child{margin-bottom:0}
  @media (min-width:1040px){
    dialog[open]{width:min(1040px,94vw);display:grid;grid-template-columns:minmax(0,1fr) 594px;grid-template-rows:auto auto 1fr auto}
    header,footer{grid-column:1/-1}
    .picker{grid-column:2;grid-row:2/4;display:flex;flex-direction:column;border-left:1px solid var(--line);padding-bottom:16px}
    .symbols{flex:1;align-content:stretch}
    .symbols button{height:auto;min-height:42px}
  }
  h3{margin:0 0 10px;font:600 18px var(--font-display)}
  h3 span,p{font:13px var(--font-ui);color:var(--ink-2);margin:0}
  .symbols{display:grid;gap:5px;grid-template-columns:repeat(auto-fit,minmax(40px,1fr))}
  .symbols button,.sample{display:grid;place-items:center;height:42px;background:var(--bg-input);border:1px solid var(--line);border-radius:var(--radius)}
  .symbols button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  section button:hover{outline:1px solid var(--accent)}
  svg{width:28px}
  .row{gap:8px;flex-wrap:wrap}
  label,.sample{flex:1}
  select{display:block;margin-top:6px;width:100%}
  .sample{height:32px}
  .sample span{width:13px;height:13px;transform:rotate(45deg)}
  input{width:34px;height:30px;background:none;border:0;cursor:pointer;padding:0}
  .row:has(label){margin:14px 0}
  .swatch{white-space:nowrap;cursor:pointer}
</style>
