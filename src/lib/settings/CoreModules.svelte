<script lang="ts">
  import {app} from '../store.svelte';
  import {CORE_MODULES} from '../modules/core';
  import {switchModule} from '../modules/switch';
  import Icon from '../components/Icon.svelte';
  import Switch from './Switch.svelte';
  let {open,query=''}:{open:(tab:string)=>void;query?:string}=$props();
  let filter=$state('');
  const wanted=$derived((query||filter).trim().toLowerCase());
  const shown=$derived(CORE_MODULES.filter(m=>(m.name+' '+m.text+' '+m.group).toLowerCase().includes(wanted)));
</script>
<h2>Built-in modules</h2>
<p class="lead">These tools come with Gamemaster. Switch off the ones this campaign doesn't use to clear them from menus, search and shortcuts. Nothing you made with them is deleted. The ones marked “Extra” are off until you want them. The ones marked “Always on” are core: other tools rely on them.</p>
{#if !query}<input class="input" type="search" placeholder="Filter modules…" aria-label="Filter built-in modules" bind:value={filter}/>{/if}
{#each ['Table','Preparation','World','Reference'] as group}
  {@const list=shown.filter(m=>m.group===group)}
  {#if list.length}
    <h3>{group==='Table'?'At the table':group}</h3>
    {#each list as m (m.id)}
      <div class="module" class:off={!app.moduleOn(m.id)}>
        <span class="icon"><Icon name={m.icon} size={17}/></span>
        <div class="name">{m.name}{#if m.extra}<i>Extra</i>{/if}<small>{m.text}</small></div>
        {#if m.options&&app.moduleOn(m.id)}<button class="btn small ghost icon" title={m.name+' options'} aria-label={m.name+' options'} onclick={()=>open('core:'+m.id)}><Icon name="settings" size={15}/></button>{/if}
        {#if m.core}<span class="core" title={m.core}><Icon name="lock" size={12}/>Always on</span>
        {:else}<Switch on={app.moduleOn(m.id)} label={m.name} change={on=>switchModule(m,on)}/>{/if}
      </div>
    {/each}
  {/if}
{/each}
<style>
  .module{display:flex;align-items:center;gap:13px;padding:11px 0;border-top:1px solid var(--line);font-size:14px}
  .icon{color:var(--accent)}
  .core{display:flex;align-items:center;gap:5px;font-size:12px;color:var(--ink-3)}
  .off .icon,.off .name{color:var(--ink-3)}
  .name{flex:1;font-weight:550}
  i{margin-left:8px;padding:1px 7px;border-radius:20px;font:500 10.5px/1.5 var(--font-ui);color:var(--ink-2);background:var(--accent-soft)}
  small{display:block;margin-top:2px;font:400 12.5px/1.45 var(--font-ui);color:var(--ink-2)}
</style>
