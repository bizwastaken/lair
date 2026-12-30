<script lang="ts">
  import {app} from '../store.svelte';
  import {availableIn,CORE_MODULES} from '../modules/core';
  import {switchModule} from '../modules/switch';
  import Icon from '../components/Icon.svelte';
  import Group from './Group.svelte';
  import Switch from './Switch.svelte';
  let {open,query=''}:{open:(tab:string)=>void;query?:string}=$props();
  let filter=$state('');
  const wanted=$derived((query||filter).trim().toLowerCase());
  const shown=$derived(CORE_MODULES.filter(m=>availableIn(m.id,app.kind)&&(m.name+' '+m.text+' '+m.group).toLowerCase().includes(wanted)));
</script>
<h2>Built-in modules</h2>
<p class="lead">Choose which tools appear in this campaign. Turning off a tool keeps its data and settings.</p>
{#if !query}<input class="input" type="search" placeholder="Find a module…" aria-label="Find a module" bind:value={filter}/>{/if}
{#each ['Table','Preparation','World','Reference'] as group}
  {@const list=shown.filter(m=>m.group===group)}
  {#if list.length}
    <Group title={group==='Table'?'At the table':group}>
    {#each list as m (m.id)}
      <div class="module" class:off={!app.moduleOn(m.id)}>
        <span class="icon"><Icon name={m.icon} size={17}/></span>
        <div class="name">{m.name}{#if m.extra}<i>Extra</i>{/if}<small>{m.text}</small></div>
        {#if m.options&&app.moduleOn(m.id)}<button class="btn small" aria-label={m.name+' options'} onclick={()=>open('core:'+m.id)}><Icon name="settings" size={13}/>Options</button>{/if}
        {#if m.core}<span class="core" title={m.core}><Icon name="lock" size={12}/>Always on</span>
        {:else}<Switch on={app.moduleOn(m.id)} label={m.name} change={on=>switchModule(m,on)}/>{/if}
      </div>
    {/each}
    </Group>
  {/if}
{/each}
{#if !shown.length}<p class="lead">No modules match your search.</p>{/if}
<style>
  .module{display:flex;align-items:center;gap:13px;padding:11px 0;border-top:1px solid var(--line);font-size:14px}
  @container(max-width:530px){
    .module{display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:8px}
    .module .name{grid-column:2}
    .module .btn{grid-row:2;grid-column:2;justify-self:start}
    .module :global([role=switch]),.module .core{grid-column:3;grid-row:1}
  }
  .icon{color:var(--accent)}
  .core{display:flex;align-items:center;gap:5px;font-size:12px;color:var(--ink-3)}
  .off .icon,.off .name{color:var(--ink-3)}
  .name{flex:1;font-weight:550}
  i{margin-left:8px;padding:1px 7px;border-radius:20px;font:500 10.5px/1.5 var(--font-ui);color:var(--ink-2);background:var(--accent-soft)}
  small{display:block;margin-top:2px;font:400 12.5px/1.45 var(--font-ui);color:var(--ink-2)}
</style>
