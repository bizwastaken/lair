<script lang="ts">
  import {app} from '../store.svelte';
  import {compendium,crOf} from './compendium.svelte';
  import ReferenceCard from './ReferenceCard.svelte';
  let {id,kind,title,choose=false}:{id:string;kind:string;title:string;choose?:boolean}=$props();
  compendium.load();
  const links=$derived((app.settings.referenceLinks as Record<string,string> | undefined)??{});
  const entry=$derived(compendium.bySlug(links[id]));
  let query=$state(''),search=$state(false);
  const hits=$derived(compendium.search(query,kind==='creature'?['monster']:['weapon','item','armor','spell'],15));
  function link(slug:string){
    const next={...links};
    if(slug)next[id]=slug;else delete next[id];
    app.setSetting('referenceLinks',next);search=false;
  }
</script>
{#if choose||entry}
  <section>
    {#if entry}<ReferenceCard {entry}/>{/if}
    {#if choose}
      <div>
        <button class="btn small" onclick={()=>{search=!search;query=title.startsWith('New ')?'':title}}>{search?'Cancel':entry?'Change reference':'Link compendium entry'}</button>
        {#if links[id]}<button class="btn small ghost" onclick={()=>link('')}>Unlink</button>{/if}
      </div>
      {#if search}
        <input class="input" type="search" placeholder="Search the compendium" bind:value={query}/>
        {#each hits as hit}
          <button class="match" onclick={()=>link(hit.slug)}>{hit.name}<small>{hit.kind==='monster'?'CR '+crOf(hit):hit.kind} · {hit.source}</small></button>
        {/each}
      {/if}
    {/if}
  </section>
{/if}
<style>
 section{margin:8px 0 20px;max-width:550px}
 section>div{display:flex;gap:6px;margin:8px 0}
 input,.match{width:100%}
 .match{display:flex;justify-content:space-between;color:var(--ink);padding:7px;font:13px var(--font-ui);border-bottom:1px solid var(--line)}
 .match:hover{background:var(--accent-soft)}
</style>
