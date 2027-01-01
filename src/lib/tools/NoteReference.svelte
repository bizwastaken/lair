<script lang="ts">
  import {homebrew} from './homebrew.svelte';
  import {tick} from 'svelte';
  import {app} from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import {compendium,crOf} from './compendium.svelte';
  import {sourceName} from './referenceFormat';
  import ReferenceCard from './ReferenceCard.svelte';
  let {id,kind,title,subtype,choose=false}:{id:string;kind:string;title:string;subtype?:string;choose?:boolean}=$props();
  compendium.load();
  const links=$derived((app.settings.referenceLinks as Record<string,string> | undefined)??{});
  const entry=$derived(compendium.bySlug(homebrew.resolve(links[id])));
  const creature=$derived(kind==='creature'||kind==='character');
  const spell=$derived(subtype?.toLowerCase()==='spell');
  let query=$state(''),search=$state(false),spells=$state(false);
  let input=$state<HTMLInputElement>()!;
  const kinds=$derived(creature?['monster']:spells?['spell']:['weapon','item','armor']);
  const hits=$derived(query.trim()?compendium.search(query,kinds,24):compendium.entries.filter(e=>kinds.includes(e.kind)).slice(0,12));
  async function open(){
    spells=entry?entry.kind==='spell':spell;
    query=compendium.search(title,kinds,1).length?title:'';
    search=true;
    await tick();
    input?.focus();input?.select();
  }
  function link(slug:string){
    const next={...links};
    if(slug)next[id]=slug;else delete next[id];
    app.setSetting('referenceLinks',next);search=false;
  }
</script>
{#if choose||entry}
  <section aria-label="Compendium card">
    {#if choose}
      <div class="actions">
        {#if search}
          {#if !creature}
            {#each ['Items','Spells'] as label,i}
              <button class="btn small" class:primary={spells===!!i} aria-pressed={spells===!!i} onclick={()=>{spells=!!i;query='';input.focus()}}>{label}</button>
            {/each}
          {:else}<strong>Choose a creature</strong>{/if}
          <button class="btn small ghost cancel" onclick={()=>search=false}>Cancel</button>
        {:else}
          <button class="btn small" onclick={open}><Icon name={links[id]?'pencil':'plus'} size={14}/>{links[id]?(creature?'Change statblock':'Change card'):creature?'Link statblock':spell?'Add spell card':'Add item card'}</button>
          {#if links[id]}<button class="btn small ghost" onclick={()=>link('')}>{creature?'Unlink':'Remove card'}</button>{/if}
        {/if}
      </div>
      {#if search}
        <input class="input" type="search" bind:this={input} placeholder={creature?'Search creatures':spells?'Search spells':'Search items, weapons and armour'} bind:value={query}
          onkeydown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();search=false}else if(e.key==='Enter'&&!e.isComposing&&hits[0]){e.preventDefault();link(hits[0].slug)}}}/>
        <div class="results">
          {#each hits as hit}
            <button class="match" onclick={()=>link(hit.slug)}>{hit.name}<small>{creature?'CR '+crOf(hit):hit.kind} · {hit.origin||sourceName(hit)}</small></button>
          {:else}
            <p class="muted">{compendium.status==='loading'?'Loading compendium…':compendium.status==='missing'?'Compendium unavailable.':'No matches found.'}</p>
          {/each}
        </div>
      {:else if links[id]&&!entry&&compendium.status!=='loading'}
        <small>The linked entry is unavailable in this compendium.</small>
      {/if}
    {/if}
    {#if entry&&(!choose||!search)}
      {#key entry.slug}
        {#if creature}
          <details><summary><Icon name="swords" size={15}/> {entry.name} · CR {crOf(entry)} <Icon name="chevron-down" size={14}/></summary>
            <ReferenceCard {entry} npc={kind==='character'?title:undefined}/></details>
        {:else}<ReferenceCard {entry}/>{/if}
      {/key}
    {/if}
  </section>
{/if}
<style>
 summary{display:flex;align-items:center;gap:8px;border:1px solid var(--line);padding:9px 12px;cursor:pointer;background:var(--bg-raised);font-weight:600}
 summary :global(svg:last-child){margin-left:auto}
 details[open] summary :global(svg:last-child){transform:rotate(180deg)}
 section{margin:8px 0 20px;max-width:550px;font:14px var(--font-ui)}
 .actions,.match{display:flex;gap:6px;align-items:center}
 .actions{margin-bottom:8px}
 .cancel{margin-left:auto}
 input,.match{width:100%}
 .results{max-height:245px;overflow:auto;overscroll-behavior:contain}
 .match{justify-content:space-between;text-align:left;color:var(--ink);padding:9px;font:13px var(--font-ui);border-bottom:1px solid var(--line)}
 small{color:var(--ink-2);text-align:right}
 .match:hover,.match:focus-visible{background:var(--accent-soft)}
</style>
