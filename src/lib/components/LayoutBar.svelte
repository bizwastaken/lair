<script lang="ts">
  import Icon from './Icon.svelte';
  import type {Snippet} from 'svelte';
  let {label,items,layouts,finish,cancel}:{
    label:string;items:Snippet;layouts?:Snippet;finish:()=>void;cancel:()=>void
  }=$props();
  let open=$state(''),bar:HTMLElement;
  function toggle(key:string){open=open===key?'':key}
  function key(e:KeyboardEvent){
    if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();open=''}
  }
</script>
<svelte:window onclick={e=>{if(e.target instanceof Element&&bar.contains(e.target)&&e.target.closest('.list button'))open=''}} onpointerdown={e=>{if(!bar.contains(e.target as Node))open=''}} onkeydowncapture={key}/>
<div class="tray" bind:this={bar} role="region" aria-label="Arrange layout">
  <button class="btn small" aria-expanded={open==='add'} onclick={()=>toggle('add')}><Icon name="plus" size={14}/>Add {label}</button>
  {#if layouts}<button class="btn small ghost" aria-expanded={open==='layout'} onclick={()=>toggle('layout')}>Layouts<Icon name="chevron-down" size={14}/></button>{/if}
  <span></span>
  <button class="btn small ghost" onclick={cancel}>Cancel</button>
  <button class="btn small primary" onclick={finish}>Done</button>
  {#if open}
    <div class="list">
      {#if open==='add'}{@render items()}{:else}{@render layouts?.()}{/if}
    </div>
  {/if}
</div>
<style>
  .tray{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:4px;flex-wrap:wrap;padding:6px;background:var(--bg-raised);border:1px solid var(--line);border-radius:var(--radius);margin-bottom:14px}
  span{flex:1}
  .list{position:absolute;left:0;top:calc(100% + 4px);width:min(280px,100%);padding:5px;background:var(--bg-raised);border:1px solid var(--line-strong);box-shadow:var(--shadow);border-radius:var(--radius);max-height:min(40vh,320px);overflow:auto}
  .list :global(button){display:flex;align-items:center;gap:10px;text-align:left;font:500 13px var(--font-ui);padding:8px 10px;width:100%;border-radius:var(--radius-sm);color:var(--ink)}
  .list :global(button:is(:hover,:focus-visible)){background:var(--accent-soft);color:var(--accent)}
  .list :global(svg){color:var(--accent);flex:none}
</style>
