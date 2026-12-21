<script lang="ts">
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {cardTypeIds} from '../seed';
  import {extractLinks} from '../links';
  import {collectLinks,directoryCounts,directorySection,matchesDirectory,type NoteLink} from '../connections';
  import Icon from '../components/Icon.svelte';

  let {id,locate,pins,beside}:{id:string;beside:(id:string)=>void;locate:(id:string)=>void;pins:Set<string>}=$props();
  let links=$state.raw<NoteLink[]>([]);
  let group=$state(''),query=$state('');
  $effect(()=>{
    void app.relationVersion;
    const pageId=id,pages=app.pageById;
    const kinds=new Map([...cardTypeIds(app.types)].map(([kind,key])=>[key,kind]));
    let active=true;
    Promise.all([app.readNote(pageId),api.backlinks(pageId),api.listRelations(pageId)]).then(([p,refs,relations])=>{
      if(!p||!active)return;
      const outgoing=new Map<string,string[]>();
      for(const [key,value] of Object.entries(p.props)){
        if(key.startsWith('_'))continue;
        for(const title of extractLinks('',value)){
          const page=app.pageByTitle.get(title);
          if(page)outgoing.set(page.id,[...outgoing.get(page.id)??[],key]);
        }
      }
      links=collectLinks(p,pages,kinds,refs,relations,outgoing).filter(link=>!link.mention);
    }).catch(()=>{if(active)app.notify('Could not load the local directory.','error')});
    return ()=>{active=false};
  });
  const categories=$derived(directoryCounts(links));
  const filtered=$derived(links.filter(link=>(!group||directorySection(link)===group)&&matchesDirectory(link,query)));
  let limit=$state(10);
</script>

{#if links.length}
  <section aria-label="Local directory">
    <div class="groups">
      {#each categories as c}
        <button aria-pressed={group===c.key} onclick={()=>{group=group===c.key?'':c.key;limit=10;query=''}}>{c.key} <b>{c.count}</b></button>
      {/each}
    </div>
    {#if links.length>4}
      <input class="input" type="search" bind:value={query} oninput={()=>limit=10} placeholder="Find nearby notes" aria-label="Find nearby notes"/>
    {/if}
    {#if group||query||links.length<=4}
      <div class="directory">
        {#each filtered.slice(0,limit) as {page,reason} (page.id)}
          <div class="entry">
            <button title="Open beside map" data-preview={page.id} onclick={()=>beside(page.id)}>
              <Icon name={app.typeById.get(page.type_id)?.icon??'file-text'} size={13}/>
              <span>{page.title}<small>{page.subtype||reason}</small></span>
            </button>
            {#if pins.has(page.id)}<button title={'Locate '+page.title} onclick={()=>locate(page.id)}><Icon name="map-pin" size={15}/></button>{/if}
          </div>
        {:else}<small>No matching notes</small>{/each}
        {#if filtered.length>limit}<button onclick={()=>limit+=10}>More results</button>{/if}
      </div>
    {/if}
  </section>
{/if}

<style>
  section{padding-top:8px;border-top:1px solid var(--line);font:13px var(--font-ui)}
  .entry,.groups,button{display:flex;align-items:center;gap:6px}
  button{color:var(--accent);text-align:left;padding:5px 3px}
  button:hover{text-decoration:underline}
  .entry button:first-child{flex:1}
  .entry button span{flex:1;overflow-wrap:anywhere}
  .entry+.entry{border-top:1px solid var(--line)}
  .groups{flex-wrap:wrap}
  .groups button{padding:4px 6px;border:1px solid var(--line-strong);border-radius:3px}
  .groups [aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  .directory{max-height:170px;overflow:auto;margin-top:5px}
  small{display:block;color:var(--ink-2);margin-top:2px}
  input{margin-top:8px;width:100%}
</style>
