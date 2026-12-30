<script lang="ts">
  import {community} from '../modules/community.svelte';
  import type {Manifest} from '../modules/manifest';
  import Group from './Group.svelte';
  import Row from './Row.svelte';
  import Switch from './Switch.svelte';
  let {manifest}:{manifest:Manifest}=$props();
  const values=$derived(community.options(manifest));
  const set=(key:string,value:unknown)=>void community.setOption(manifest,key,value);
</script>
<h2>{manifest.name}</h2>
{#if manifest.description}<p class="lead">{manifest.description}</p>{/if}
<Group>
{#each manifest.settings as o (o.key)}
  <Row label={o.label} hint={o.description}>
    {#if o.type==='toggle'}<Switch on={values[o.key] as boolean} label={o.label} change={on=>set(o.key,on)}/>
    {:else if o.type==='select'}
      <select class="input" aria-label={o.label} value={values[o.key]} onchange={e=>set(o.key,e.currentTarget.value)}>{#each o.options??[] as v}<option>{v}</option>{/each}</select>
    {:else if o.type==='number'}<input class="input" type="number" aria-label={o.label} value={values[o.key]} onchange={e=>{if(Number.isFinite(e.currentTarget.valueAsNumber))set(o.key,e.currentTarget.valueAsNumber)}}/>
    {:else}<input class="input" aria-label={o.label} value={values[o.key]} onchange={e=>set(o.key,e.currentTarget.value)}/>{/if}
  </Row>
{/each}
</Group>
<style>.input{width:200px}</style>
