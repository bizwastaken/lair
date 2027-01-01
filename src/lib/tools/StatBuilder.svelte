<script lang="ts">
  import {toolkit} from '../toolkit.svelte';
  import {compendium,crOf,type Entry} from './compendium.svelte';
  import CreatureForm from './CreatureForm.svelte';
  import Icon from '../components/Icon.svelte';
  compendium.load();
  const original=compendium.bySlug(toolkit.editSlug??'');
  toolkit.editSlug=undefined;
  let base=$state.raw<Entry|undefined>(original),revision=$state(0);
  $effect(()=>{
    if(toolkit.editSlug===undefined)return;
    base=compendium.bySlug(toolkit.editSlug);
    revision=0;
    toolkit.editSlug=undefined;
  });
  let type=$state(''),cr=$state(''),search=$state('');
  const creatures=$derived(compendium.entries.filter(e=>e.kind==='monster'));
  const category=(e:Entry)=>String(e.data.type?.type??e.data.type??'');
  const choices=$derived(creatures.filter(e=>(!type||type===category(e))&&(!cr||cr===crOf(e))));
  function start(entry?:Entry){
    base=entry;revision++;search='';
  }
</script>
<div class="start">
  <button class="btn small" onclick={()=>start()}>Blank</button>
  <select class="input" aria-label="Creature type filter" bind:value={type}>
    <option value="">Any type</option>
    {#each [...new Set(creatures.map(category).filter(Boolean))].sort() as name}<option>{name}</option>{/each}
  </select>
  <select class="input" aria-label="Challenge filter" bind:value={cr}>
    <option value="">Any CR</option>
    {#each ['0','1/8','1/4','1/2',...Array.from({length:30},(_,i)=>String(i+1))] as value}<option>{value}</option>{/each}
  </select>
  <button class="btn small" disabled={!choices.length} onclick={()=>start(choices[Math.floor(Math.random()*choices.length)])}><Icon name="dices" size={15}/>Randomise</button>
  <div>
    <input class="input" type="search" placeholder="Start from a creature…" bind:value={search}/>
    {#if search.trim()}
      <section>
        {#each compendium.search(search,['monster'],15) as hit}
          <button onclick={()=>start(hit)}>{hit.name}<small>CR {crOf(hit)} · {hit.source}</small></button>
        {:else}No matching creature{/each}
      </section>
    {/if}
  </div>
</div>
{#key [revision,base]}<CreatureForm {base} editing={revision===0&&compendium.custom.some(e=>e.slug===base?.slug)}/>{/key}
<style>
 .start{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:15px}
 .start select{width:auto;min-width:125px}
 .input{height:32px;font-size:13px;padding:5px 9px}
 .start div{margin-left:auto;position:relative;min-width:240px}
 .start input{width:100%}
 section{position:absolute;z-index:5;background:var(--bg-raised);border:1px solid var(--line);width:100%;max-height:300px;overflow:auto;padding:5px;box-shadow:var(--shadow);font-size:13px}
 section button{width:100%;display:flex;justify-content:space-between;padding:6px;color:var(--ink)}
 section button:hover{background:var(--accent-soft)}
</style>