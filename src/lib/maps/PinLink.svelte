<script lang="ts">
  import {app} from '../store.svelte';
  import {foldersFor} from '../noteFolders';
  import {cardTypeIds} from '../seed';
  import {templateProps} from '../templates';
  import type {MapPin,PageSummary} from '../types';
  import Icon from '../components/Icon.svelte';

  let {pin,page,attach}:{pin:MapPin;page?:PageSummary;attach:(page?:PageSummary)=>void}=$props();
  let query=$state(''),kind=$state('Settlement'),busy=$state(false),expanded=$state(false);
  const location=$derived(app.typeById.get(cardTypeIds(app.types).get('location')??'location'));
  const groups=$derived(location?foldersFor('location',location,[]).map(f=>({...f,kinds:f.kinds.filter(k=>k&&k.toLowerCase()!=='settlement')})).filter(f=>f.kinds.length):[]);
  const title=$derived(query.trim()||pin.label?.trim()||'');
  const existing=$derived(app.pageByTitle.get(title.toLowerCase()));
  const matches=$derived(app.pages.filter(p=>query.trim()?p.title.toLowerCase().includes(query.trim().toLowerCase()):p.type_id===location?.id)
    .sort((a,b)=>Number(b.id===existing?.id)-Number(a.id===existing?.id)||Number(b.type_id===location?.id)-Number(a.type_id===location?.id)||b.updated-a.updated).slice(0,6));

  async function create(){
    if(!title||busy)return;
    if(existing){attach(existing);return}
    if(!location)return;
    const t=app.templatesFor(location.id).find(t=>t.subtype?.toLowerCase()===kind.toLowerCase());
    const world=app.worldPath;
    busy=true;
    try{
      const p=await app.savePage({title,type_id:location.id,subtype:t?.subtype??kind,body:t?.body??location.body_template,props:t?templateProps(t):{}});
      if(world===app.worldPath)attach(p);
    }catch{app.notify('Could not create this place. Check the campaign folder.','error')}
    finally{busy=false}
  }
</script>

{#if page}
  <div class="linked"><Icon name="link" size={15}/><strong>{page.title}</strong>
    <button class="btn small ghost" onclick={()=>attach()}>Unlink</button>
  </div>
{:else}
  <form onsubmit={e=>{e.preventDefault();void create()}}>
    <label class="label" for={'link-'+pin.id}>Attach a note</label>
    <input class="input" id={'link-'+pin.id} placeholder="Find a note or name a place" bind:value={query} onfocus={()=>expanded=true} onkeydown={e=>{if(e.key==='Escape'){expanded=false;e.stopPropagation()}}}/>
    {#if expanded&&matches.length}
      <div class="choices">
        {#each matches as p (p.id)}
          <button type="button" disabled={busy} onclick={()=>attach(p)}>
            <Icon name={app.typeById.get(p.type_id)?.icon??'file-text'} size={14}/>
            <span>{p.title}</span><small>{p.subtype||app.typeById.get(p.type_id)?.name}</small>
          </button>
        {/each}
      </div>
    {/if}
    {#if existing}
      <button class="btn small primary" disabled={busy}><Icon name="link" size={14}/>Link {existing.title}</button>
    {:else if location}
      <div class="make">
        <select class="input" aria-label="Location kind" bind:value={kind}>
          <option value="Settlement">Settlement</option>
          {#each groups as group}
            <optgroup label={group.label}>{#each group.kinds as k}<option value={k}>{k}</option>{/each}</optgroup>
          {/each}
        </select>
        <button class="btn small primary" disabled={!title||busy}>{busy?'Creating…':'Create here'}</button>
      </div>
    {/if}
  </form>
{/if}
<style>
  form{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;padding-bottom:10px;border-bottom:1px solid var(--line)}
  .make,.linked,.choices button{display:flex;align-items:center;gap:7px}
  .linked{color:var(--accent);font:600 18px var(--font-display);overflow-wrap:anywhere}
  .linked strong,.choices span{flex:1}
  .make select{flex:1;min-width:0;font-size:13px}
  .make button{white-space:nowrap}
  .choices{max-height:132px;overflow:auto;background:var(--bg-input);border:1px solid var(--line)}
  .choices button{width:100%;text-align:left;color:var(--ink);font-size:13px;padding:7px;overflow-wrap:anywhere}
  .choices button:hover{background:var(--bg-raised);color:var(--accent)}
  small{color:var(--ink-3)}
</style>
