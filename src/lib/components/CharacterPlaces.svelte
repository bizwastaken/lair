<script lang="ts">
  import type {Snippet} from 'svelte';
  import {app} from '../store.svelte';
  import type {Person,PlaceFolder} from '../people';
  import Icon from './Icon.svelte';

  let {tree,query,children}:{tree:PlaceFolder[];query:string;children:Snippet<[Person[]]>}=$props();
  const total=$derived(tree.reduce((n,f)=>n+f.count,0));
  let overrides=$state<Record<string,boolean>>({});
  let expand=$state<boolean>();
  const open=(f:PlaceFolder,depth:number)=>overrides[f.path]??expand??(
    !!query.trim() || total<=24 || (f.folders.length>0 && f.people.length<=8 && (depth===0 || /^(world|continent|realm|kingdom|empire|region)$/i.test(f.page?.subtype??'')))
  );
  const anyOpen=$derived(tree.some(f=>open(f,0)));
  $effect(()=>{
    void query;
    overrides={};
    expand=undefined;
  });
  function toggleAll(){
    expand=!anyOpen;
    overrides={};
  }
</script>

{#snippet branch(f:PlaceFolder,depth:number)}
  {@const expanded=open(f,depth)}
  <section class:root={depth===0} class:town={depth===1}>
    <div class="line">
      <button class="heading" aria-expanded={expanded} onclick={()=>overrides[f.path]=!expanded}>
        <Icon name={expanded?'chevron-down':'chevron-right'} size={14}/>
        <span>{f.label}</span>
        <small>{f.count}</small>
      </button>
      {#if f.page}
        <button class="visit" title={'Open '+f.label} aria-label={'Open '+f.label} onclick={e=>app.openPage(f.page!.id,e)}>
          {f.page.subtype}<Icon name="map-pin" size={13}/>
        </button>
      {/if}
    </div>
    {#if expanded}
      <div class="inside">
        {#each f.folders as child (child.path)}{@render branch(child,depth+1)}{/each}
        {#if f.people.length}
          {#if f.folders.length}<div class="direct">{f.label} · No specific place listed</div>{/if}
          {@render children(f.people)}
        {/if}
      </div>
    {/if}
  </section>
{/snippet}

{#if total}
  <div class="status">
    <span aria-live="polite">{total} {total===1?'character':'characters'}</span>
    <button onclick={toggleAll}>{anyOpen?'Collapse all':'Expand all'}</button>
  </div>
  {#each tree as f (f.path)}{@render branch(f,0)}{/each}
{/if}

<style>
  .status,.line,.heading,.visit{display:flex;align-items:center;gap:9px}
  .status{justify-content:space-between;min-height:38px;font:13px var(--font-ui);color:var(--ink-2)}
  .status button,.visit:hover,.heading:hover,.root>.line .heading{color:var(--accent)}
  .line{border-top:1px solid var(--line)}
  .heading{flex:1;min-width:0;padding:10px 0;text-align:left;overflow-wrap:anywhere;font:600 17px/1.25 var(--font-display)}
  .heading :global(svg){flex:none;color:var(--accent)}
  .root>.line{border-color:var(--line-strong)}
  .root>.line .heading{font-size:22px}
  .town>.line .heading{font-size:19px}
  .visit,small,.direct{color:var(--ink-2);font:12px var(--font-ui)}
  .visit{padding:7px 2px;max-width:36%;overflow-wrap:anywhere}
  .inside{margin:0 0 8px 7px;padding-left:clamp(8px,1.25cqw,18px);border-left:1px solid var(--line)}
  .direct{padding:10px 0;border-top:1px solid var(--line)}
</style>
