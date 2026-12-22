<script lang="ts">
  import {app} from '../store.svelte';
  import {CORE_MODULES,type CoreModule} from '../modules/core';
  import {dismiss,findTool,isOpen,dock} from '../toolkit.svelte';
  import {moduleForView} from '../modules/core';
  import {sound} from '../tools/audio.svelte';
  import {detached,panes} from '../panes.svelte';
  import Icon from '../components/Icon.svelte';
  import Switch from './Switch.svelte';
  let {open,query=''}:{open:(tab:string)=>void;query?:string}=$props();
  let filter=$state('');
  const wanted=$derived((query||filter).trim().toLowerCase());
  const shown=$derived(CORE_MODULES.filter(m=>(m.name+' '+m.text+' '+m.group).toLowerCase().includes(wanted)));
  async function change(m:CoreModule,on:boolean){
    try{await app.setModule(m.id,on)}
    catch{return app.notify('Could not save that change.','error')}
    if(on)return;
    // Put away anything it has open. Its data stays in the campaign.
    for(const name of m.tools??[])if(isOpen(name)||dock.tabs.some(t=>t.name===name)||detached[name])if(findTool(name))dismiss(name);
    if(m.id==='vtt'&&detached.vtt)panes.get('vtt')?.reset();
    if(m.id==='soundbar')sound.stopAll();
    if(moduleForView(app.view.name)?.id===m.id)app.go({name:'home'});
  }
</script>
<h2>Core modules</h2>
<p class="lead">These tools come with Gamemaster. Switch off the ones this campaign doesn't use to clear them from menus, search and shortcuts. Nothing you made with them is deleted.</p>
{#if !query}<input class="input" type="search" placeholder="Filter core modules…" aria-label="Filter core modules" bind:value={filter}/>{/if}
{#each ['Table','Preparation','World','Reference'] as group}
  {@const list=shown.filter(m=>m.group===group)}
  {#if list.length}
    <h3>{group==='Table'?'At the table':group}</h3>
    {#each list as m (m.id)}
      <div class="module" class:off={!app.moduleOn(m.id)}>
        <span class="icon"><Icon name={m.icon} size={17}/></span>
        <div class="name">{m.name}<small>{m.text}</small></div>
        {#if m.options&&app.moduleOn(m.id)}<button class="btn small ghost icon" title={m.name+' options'} aria-label={m.name+' options'} onclick={()=>open('core:'+m.id)}><Icon name="settings" size={15}/></button>{/if}
        <Switch on={app.moduleOn(m.id)} label={m.name} change={on=>change(m,on)}/>
      </div>
    {/each}
  {/if}
{/each}
<style>
  .module{display:flex;align-items:center;gap:13px;padding:11px 0;border-top:1px solid var(--line);font-size:14px}
  .icon{color:var(--accent)}
  .off .icon,.off .name{color:var(--ink-3)}
  .name{flex:1;font-weight:550}
  small{display:block;margin-top:2px;font:400 12.5px/1.45 var(--font-ui);color:var(--ink-2)}
</style>
