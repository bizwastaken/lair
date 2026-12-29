<script lang="ts">
  // Writing one scene: a box for each of its usual lines, any others it has, and a box for everything else.
  import {untrack} from 'svelte';
  import {scenes,readScene,writeScene,allFacts,setScene,isLeads,usual,SCENE,type Fact} from '../oneShot';
  import OneShotBox from './OneShotBox.svelte';
  let {body=$bindable(),at,change,renderBlock,onopen}:{
    body:string;at:number;change:()=>void;
    renderBlock:(md:string)=>string;onopen:(title:string,e:MouseEvent)=>void;
  }=$props();
  const now=()=>scenes(body)[at]?.text??'';
  const read=()=>{const {facts,rest}=readScene(now());return {facts:allFacts(facts),rest,had:facts.map(f=>f.label)}};
  let scene=$state(untrack(read)),seen=untrack(now);
  $effect(()=>{
    const text=now();
    if(text===seen)return;
    seen=text;scene=read();
  });
  function save(){
    // A usual line nobody has filled in isn't added to the note.
    body=setScene(body,at,writeScene($state.snapshot(scene.facts).filter(f=>f.text.trim()||scene.had.includes(f.label)),scene.rest));
    seen=now();
    change();
  }
  const hint=(f:Fact)=>SCENE.find(s=>s.was.test(f.label))?.hint??'';
</script>

{#each scene.facts as fact,i (fact.label+i)}
  {#if !isLeads(fact)}
    <span class="what">{usual(fact.label)}</span>
    <OneShotBox label={usual(fact.label)} placeholder={hint(fact)} get={()=>fact.text} set={v=>{fact.text=v;save()}} {renderBlock} {onopen}/>
  {/if}
{/each}
<span class="what">Anything else</span>
<OneShotBox label="Anything else" placeholder="Read-aloud text, rooms, traps, treasure. Type / for blocks." get={()=>scene.rest} set={v=>{scene.rest=v;save()}} {renderBlock} {onopen}/>

<style>
  .what{padding-top:8px;font-weight:600;color:var(--accent)}
</style>
