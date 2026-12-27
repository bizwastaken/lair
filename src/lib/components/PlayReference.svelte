<script lang="ts">
  import type { NoteCallout } from '../callouts';
  import type { Heading } from '../editor/sections';
  import Icon from './Icon.svelte';

  import { app } from '../store.svelte';
  import { handoutOf } from '../handout';
  import { tv } from '../../modules/vtt/tv.svelte';

  function show(callout:string){
    const handout=handoutOf(callout);
    if(handout)tv.push({kind:'handout',...handout});
  }

  let { blocks, outline, renderBlock, follow, jump }: {
    blocks: NoteCallout[];
    outline: Heading[];
    renderBlock: (md:string)=>string;
    follow: (e:MouseEvent)=>void;
    jump: (start:number)=>void;
  } = $props();

  let query=$state(''), kind=$state('');
  const kinds=$derived(new Map(blocks.map(b=>[b.kind,b.label])));
  const entries=$derived(blocks.map(b=>({...b,section:outline.findLast(h=>h.start<b.start)?.text??''})));
  const results=$derived(entries.filter(b=>(!kind||kind===b.kind)&&
    (b.section+' '+b.label+' '+b.body).toLowerCase().includes(query.trim().toLowerCase())));
</script>

<section class="reference" aria-label="Note callouts">
  {#if entries.length>3}
    <div class="filters">
      <input class="input" type="search" aria-label="Search callouts" placeholder="Search callouts or sections…" bind:value={query}/>
      {#if kinds.size>1}
        <select class="input" bind:value={kind} aria-label="Callout type">
          <option value="">All types</option>
          {#each [...kinds] as [key,label]}<option value={key}>{label}</option>{/each}
        </select>
      {/if}
    </div>
  {/if}
  {#each results as entry (entry.start)}
    <article>
      <header>
        <span>{entry.section}</span>
        {#if entry.kind==='handout'&&app.moduleOn('vtt')}<button class="btn small" onclick={()=>show(entry.body)}><Icon name="monitor" size={14}/>Show on player screen</button>{/if}
        <button class="btn ghost small" onclick={()=>jump(entry.start)}>
          <Icon name="corner-left-up" size={14}/>Show in page
        </button>
      </header>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="prose" onclick={follow}>{@html renderBlock(entry.body)}</div>
    </article>
  {:else}
    <p>No matching callouts. <button class="btn ghost small" onclick={()=>{query='';kind=''}}>Reset</button></p>
  {/each}
</section>

<style>
  .reference{padding:12px 0 36px;display:grid;grid-template-columns:minmax(0,1fr);gap:16px;color:var(--ink-2);font-size:14px}
  .filters,header{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .filters input{flex:1 1 180px;min-width:0}
  .filters select{flex:0 1 auto;width:auto;max-width:100%}
  header{justify-content:space-between;margin-bottom:4px}
  header span{font:600 16px var(--font-display);overflow-wrap:anywhere}
  header button{color:var(--accent);margin-left:auto}
  .prose :global(.callout){margin:0;overflow-wrap:anywhere}
</style>
