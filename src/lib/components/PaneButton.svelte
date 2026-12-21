<script lang="ts">
  import {detached,panes} from '../panes.svelte';
  import Icon from './Icon.svelte';
  let {id,label=id}:{id:string;label?:string}=$props();
  const title=$derived((detached[id]?'Dock ':'Pop out ')+label);
</script>
<button class="btn icon ghost" {title} aria-label={title} onclick={()=>panes.get(id)?.toggle()}>
  <Icon name={detached[id]?(id==='notes'?'panel-left':'panel-right'):'popout'} size={15}/>
</button>
