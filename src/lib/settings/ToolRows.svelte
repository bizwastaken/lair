<script lang="ts">
  // One tool's options, in Settings and in the panel its own button opens.
  import Group from './Group.svelte';
  import OptionRow from './OptionRow.svelte';
  import {optionsOn} from './options';
  let {id}:{id:string}=$props();
  const options=$derived(optionsOn('core:'+id));
  // The tool's own options come first, then those under a heading. The library is set up once, so it is last.
  const place=(section:string)=>section===''?0:section==='Library'?2:1;
  const sections=$derived([...new Set(options.map(o=>o.section??''))].sort((a,b)=>place(a)-place(b)));
</script>
{#each sections as section}
  <Group title={section}>{#each options.filter(o=>(o.section??'')===section) as o (o.key)}<OptionRow option={o}/>{/each}</Group>
{/each}
