<script lang="ts">
  // A picture on the Dashboard. The file is kept in a setting of its own, so moving widgets around never rewrites it.
  import {app} from '../store.svelte';
  import {pickImage} from '../image';
  import {showMenu} from '../contextmenu.svelte';
  import {PICTURE} from '../deskLayout';
  import type {Placed} from '../deskLayout';
  import Icon from '../components/Icon.svelte';
  let {item,change}:{item:Placed;change:(c:Partial<Placed>)=>void}=$props();
  const src=$derived(item.src&&typeof app.settings[item.src]==='string'?String(app.settings[item.src]):'');
  let whole=$state<HTMLDialogElement>();
  async function choose(){
    const world=app.worldPath,url=await pickImage(1800);
    if(!url||world!==app.worldPath)return;
    const key=PICTURE+Date.now().toString(36);
    try{await app.setSetting(key,url);change({src:key})}
    catch{app.notify('Could not save this picture.','error')}
  }
  function menu(e:MouseEvent){
    showMenu(e,[
      {head:'Picture',icon:'image'},
      ...(src?[{label:'See it full size',icon:'maximize',run:()=>whole?.showModal()}]:[]),
      {label:src?'Choose another picture':'Choose a picture',icon:'image-plus',run:choose},
    ]);
  }
</script>
{#if src}<button class="picture" aria-label="See the picture full size" title="Click to see all of it. Right-click to change it." style:background-image={'url("'+app.asset(src)+'")'} onclick={()=>whole?.showModal()} oncontextmenu={menu}></button>
{:else}<button class="picture empty" onclick={choose} oncontextmenu={menu}><Icon name="image-plus" size={22}/>Choose a picture<small>A map, a portrait or a handout</small></button>{/if}
{#if src}<dialog bind:this={whole} aria-label="Picture"><button aria-label="Close the picture" onclick={()=>whole?.close()}><img src={app.asset(src)} alt=""/></button></dialog>{/if}
<style>
  .picture{display:block;width:100%;height:100%;border:1px solid var(--line-strong);border-radius:var(--radius);background:var(--bg-raised) center/cover}
  .picture:hover,.picture:focus-visible{border-color:var(--accent)}
  .empty{display:grid;place-content:center;justify-items:center;gap:5px;font-size:13.5px;color:var(--ink-2)}
  .empty :global(svg){color:var(--accent)}
  small{font-size:12px}
  dialog{padding:0;border:0;background:none;max-width:none;max-height:none}
  dialog::backdrop{background:color-mix(in srgb,var(--bg-app) 88%,transparent)}
  dialog button{display:block;cursor:zoom-out}
  img{display:block;max-width:94vw;max-height:94vh;object-fit:contain}
</style>
