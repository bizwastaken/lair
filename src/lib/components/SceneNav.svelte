<script lang="ts">
  import {app} from '../store.svelte';
  import {neighbours,type SceneMap} from '../sceneMap';
  import {showMenu} from '../contextmenu.svelte';
  import Icon from './Icon.svelte';
  let {map,id,home,open}:{map:SceneMap;id:string;home:string;open:(id:string)=>void}=$props();
  const routes=$derived(neighbours(map,id));
  const name=(key:string)=>key===map.start?'Last session':key===map.finish?'This session':app.pageById.get(key)?.title??'';
  function go(e:MouseEvent,choices:string[]){
    if(choices.length===1)open(choices[0]);
    else showMenu(e,[{head:choices===routes.before?'Previous scenes':'Next scenes',icon:'clapperboard'},...choices.map(key=>({label:name(key),icon:'file-text',run:()=>open(key)}))]);
  }
</script>
<nav aria-label="Scene navigation">
  <div>
    {#if routes.before.length}
      <button title="Previous scene" onclick={e=>go(e,routes.before)}><Icon name="arrow-left" size={15}/><span>{routes.before.length>1?'Previous scenes':name(routes.before[0])}</span></button>
    {/if}
  </div>
  <button class="map" onclick={()=>open(home)}><Icon name="clapperboard" size={15}/>Scene map</button>
  <div>
    {#if routes.after.length}
      <button title="Next scene" onclick={e=>go(e,routes.after)}><span>{routes.after.length>1?'Choose next scene':name(routes.after[0])}</span><Icon name="arrow-right" size={15}/></button>
    {/if}
  </div>
</nav>
<style>
  nav{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px;font:500 13px var(--font-ui);padding:10px 0;border-bottom:1px solid var(--line)}
  div:last-child{display:flex;justify-content:flex-end}
  button{display:flex;align-items:center;gap:8px;max-width:100%;padding:6px 8px;color:var(--ink-2);border-radius:var(--radius-sm)}
  button:hover{background:var(--bg-raised);color:var(--accent)}
  button.map{color:var(--accent)}
  span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  @container(max-width:410px){span{display:none}}
</style>
