<script lang="ts">
  // Draws what a community module asked for with Gamemaster's own controls and colours.
  import {onMount} from 'svelte';
  import {app} from '../store.svelte';
  import {community} from './community.svelte';
  import type {Block} from './blocks';
  import Switch from '../settings/Switch.svelte';
  let {id}:{id:string}=$props();
  const run=$derived(community.running[id]);
  onMount(()=>community.post(id,{t:'render'}));
  const change=(key:string,value:unknown)=>community.post(id,{t:'change',key,value});
  const act=(action:string)=>community.post(id,{t:'action',id:action});
</script>
{#snippet draw(blocks:Block[])}
  {#each blocks as b,i (i+b.type+('key' in b?b.key:''))}
    {#if b.type==='heading'}<h3>{b.text}</h3>
    {:else if b.type==='text'}<p>{b.text}</p>
    {:else if b.type==='hint'}<p class="hint">{b.text}</p>
    {:else if b.type==='divider'}<hr/>
    {:else if b.type==='stat'}<div class="stat"><b>{b.value}</b><span>{b.label}</span></div>
    {:else if b.type==='button'}<button class="btn small" class:primary={b.primary} onclick={()=>act(b.action)}>{b.label}</button>
    {:else if b.type==='toggle'}<div class="toggle"><span>{b.label}</span><Switch on={b.value} label={b.label} change={on=>change(b.key,on)}/></div>
    {:else if b.type==='select'}
      <label>{b.label}<select class="input" value={b.value} onchange={e=>change(b.key,e.currentTarget.value)}>{#each b.options as o}<option>{o}</option>{/each}</select></label>
    {:else if b.type==='area'}<label>{b.label}<textarea class="input" rows="4" value={b.value} placeholder={b.placeholder} onchange={e=>change(b.key,e.currentTarget.value)}></textarea></label>
    {:else if b.type==='input'||b.type==='number'}
      <label>{b.label}<input class="input" type={b.type==='number'?'number':'text'} value={b.value} placeholder={b.placeholder} onchange={e=>change(b.key,b.type==='number'?e.currentTarget.valueAsNumber||0:e.currentTarget.value)}/></label>
    {:else if b.type==='list'}
      <ul>{#each b.items as it}<li>
        {#if it.note&&app.pageById.has(it.note)}<button class="link" data-preview={it.note} onclick={e=>app.openPage(it.note!,e)}>{it.text}</button>{:else}{it.text}{/if}
        {#if it.detail}<small>{it.detail}</small>{/if}
      </li>{/each}</ul>
    {:else if b.type==='table'}
      <div class="wide"><table><thead><tr>{#each b.columns as c}<th>{c}</th>{/each}</tr></thead><tbody>{#each b.rows as r}<tr>{#each r as c}<td>{c}</td>{/each}</tr>{/each}</tbody></table></div>
    {:else if b.type==='row'}<div class="line">{@render draw(b.blocks)}</div>{/if}
  {/each}
{/snippet}
<div class="module">
  {#if run?.error}<p class="problem" role="alert">{run.error}</p>{/if}
  {#if run}{@render draw(run.blocks)}{/if}
</div>
<style>
  .module{display:grid;gap:11px;max-width:900px;padding:2px 3px 14px;font-size:13.5px}
  h3{margin:6px 0 0;font:600 18px var(--font-display);color:var(--h2)}
  p{margin:0;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
  .hint{font-size:12.5px;color:var(--ink-2)}
  .problem{color:var(--danger)}
  hr{width:100%;margin:2px 0;border:0;border-top:1px solid var(--line)}
  label{display:grid;gap:4px;font-size:12.5px;color:var(--ink-2)}
  .toggle{display:flex;align-items:center;justify-content:space-between;gap:12px}
  .line{display:flex;flex-wrap:wrap;gap:9px;align-items:end}
  .line>label{flex:1 1 90px;min-width:0}
  .stat{flex:1 1 70px;padding:9px 11px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--bg-note)}
  .stat b{display:block;font:600 23px var(--font-display);color:var(--accent)}
  .stat span{font-size:12px;color:var(--ink-2)}
  ul{margin:0;padding:0;list-style:none}
  li{padding:7px 0;border-top:1px solid var(--line);overflow-wrap:anywhere}
  .link{color:var(--link);text-align:left}
  .link:hover{text-decoration:underline}
  small{display:block;color:var(--ink-2)}
  .wide{overflow-x:auto}
  table{width:100%;border-collapse:collapse}
  th,td{padding:6px 8px;text-align:left;border-bottom:1px solid var(--line)}
  th{font-size:12px;color:var(--ink-2)}
  .btn{justify-self:start}
</style>
