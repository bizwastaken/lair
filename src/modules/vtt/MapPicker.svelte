<script lang="ts">
  // The battlemaps in this campaign, with their pictures. Opening and removing happen here.
  import Icon from '../../lib/components/Icon.svelte';
  import type {BattleMap} from '../../lib/types';
  import {mapPicture} from './picture';
  let {maps,id,busy,choose,remove}:{maps:BattleMap[];id:string;busy:boolean;choose:(id:string)=>void;remove:(map:BattleMap)=>void}=$props();
  let open=$state(false),asking=$state(''),root:HTMLDivElement;
  const current=$derived(maps.find(m=>m.id===id));
  function shut(){open=false;asking=''}
  // The VTT can be in a window of its own, so listen where it is.
  function away(el:HTMLElement){
    const doc=el.ownerDocument;
    const press=(e:Event)=>{if(!root.contains(e.target as Node))shut()};
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(asking)asking='';else{shut();root.querySelector('button')?.focus()}}};
    doc.addEventListener('pointerdown',press,true);doc.addEventListener('keydown',key,true);
    return ()=>{doc.removeEventListener('pointerdown',press,true);doc.removeEventListener('keydown',key,true)};
  }
</script>
<div class="picker" bind:this={root}>
  <button class="input now" aria-label={'Battlemap: '+(current?.name??'Blank mat')} aria-expanded={open} disabled={busy} onclick={()=>open?shut():open=true}><span>{current?.name??'Blank mat'}</span><Icon name="chevron-down" size={15}/></button>
  {#if open}
    <ul {@attach away} aria-label="Battlemaps">
      <li class:on={!current}><button class="open" onclick={()=>{choose('');shut()}}><i></i><span>Blank mat</span></button></li>
      {#each maps as m (m.id)}
        <li class:on={m.id===id}>
          {#if asking===m.id}
            <p>Delete “{m.name}”? Its walls, fog, tokens and notes go too. This can’t be undone.</p>
            <button class="btn small" onclick={()=>asking=''}>Keep</button><button class="btn small danger" onclick={()=>{remove(m);asking=''}}>Delete</button>
          {:else}
            <button class="open" onclick={()=>{choose(m.id);shut()}}>{#if m.image}<img src={mapPicture(m.image)} alt="" loading="lazy" decoding="async"/>{:else}<i></i>{/if}<span>{m.name}</span></button>
            <button class="bin" title="Delete" aria-label={'Delete '+m.name} disabled={busy} onclick={()=>asking=m.id}><Icon name="trash-2" size={15}/></button>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>
<style>
  .picker{position:relative;width:clamp(150px,28%,320px);font:13px var(--font-ui)}
  button{font:inherit;color:inherit}
  .now{width:100%;color:var(--ink);display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left}
  span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  ul{position:absolute;top:calc(100% + 4px);left:0;width:max(100%,290px);max-height:min(440px,70vh);overflow:auto;margin:0;padding:5px;list-style:none;background:var(--bg-note);border:1px solid var(--line-strong);border-radius:max(6px,var(--radius));box-shadow:0 14px 40px #0006;color:var(--ink)}
  li{display:flex;align-items:center;flex-wrap:wrap;gap:6px;border-radius:var(--radius-sm)}
  li:hover{background:color-mix(in srgb,var(--ink) 6%,transparent)}
  li.on{background:color-mix(in srgb,var(--accent) 14%,transparent);font-weight:600}
  .open{flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:5px;text-align:left}
  img,i{flex:none;width:56px;height:38px;object-fit:cover;border-radius:4px;background:var(--bg-raised);border:1px solid var(--line)}
  .bin{padding:9px;color:var(--ink-3)}
  .bin:hover,.bin:focus-visible{color:var(--danger,#a3342a)}
  p{flex:1 0 100%;margin:0;padding:8px 8px 0;font-weight:400;line-height:1.4}
  li .btn{margin:0 0 8px 8px}
</style>
