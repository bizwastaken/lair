<script lang="ts">
  import {untrack} from 'svelte';
  import {toolkit,dismiss} from '../toolkit.svelte';
  import {compendium,type Entry} from './compendium.svelte';
  import {sourceName} from './referenceFormat';
  import {drawer} from './reference.svelte';
  import LibraryForm from './LibraryForm.svelte';
  import Icon from '../components/Icon.svelte';

  let {spell}:{spell:boolean}=$props();
  const target=untrack(()=>spell?'spellDraft':'itemDraft');
  const kinds=untrack(()=>spell?['spell']:['item','armor','weapon']);
  compendium.load();
  let draft=$state.raw<{base?:Entry;copy?:boolean}>({});
  let query=$state('');
  function start(base?:Entry,copy=false){
    draft={base,copy};
    query='';
  }
  $effect(()=>{
    const slug=toolkit[target];
    if(slug===undefined)return;
    start(compendium.bySlug(slug));
    toolkit[target]=undefined;
  });
  function close(saved?:Entry){
    dismiss(spell?'Spell Builder':'Item Builder');
    if(saved)drawer.showEntry(saved);
  }
</script>
<div class="builder">
  <div class="bar">
    <button class="btn small" onclick={()=>start()}><Icon name="plus" size={14}/>Blank {spell?'spell':'item'}</button>
    <div class="search">
      <input class="input" type="search" placeholder={spell?'Copy an existing spell…':'Copy an existing item…'} bind:value={query}/>
      {#if query.trim()}
        <section>
          {#each compendium.search(query,kinds,20) as hit}
            <button onclick={()=>start(hit,true)}>{hit.name}<small>{hit.origin||sourceName(hit)}</small></button>
          {:else}No matches found.{/each}
        </section>
      {/if}
    </div>
  </div>
  {#key draft}
    <LibraryForm kind={spell?'Spells':'Items'} base={draft.base} copy={draft.copy} {close}/>
  {/key}
</div>
<style>
  .builder{max-width:1120px;margin:auto}
  .bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:4px 0 16px}
  .search{position:relative;flex:1;max-width:360px;min-width:min(220px,100%)}
  input{width:100%;font-size:13px}
  section{position:absolute;z-index:5;inset-inline:0;max-height:295px;overflow:auto;background:var(--bg-raised);border:1px solid var(--line);box-shadow:var(--shadow);padding:6px;font-size:13px}
  section button{display:flex;align-items:center;justify-content:space-between;width:100%;padding:8px;text-align:left;gap:8px}
  section button:hover{background:var(--accent-soft)}
  small{color:var(--ink-2)}
</style>
