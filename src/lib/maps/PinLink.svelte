<script lang="ts">
  import {app} from '../store.svelte';
  import {foldersFor} from '../noteFolders';
  import {cardTypeIds} from '../seed';
  import {templateProps} from '../templates';
  import type {MapPin,PageSummary} from '../types';
  import Icon from '../components/Icon.svelte';

  let {pin,page,attach,rename,finish}:{pin:MapPin;page?:PageSummary;rename:(value:string)=>void;finish:()=>void;attach:(page?:PageSummary)=>void}=$props();
  let active=$state(-1),kind=$state('Settlement'),busy=$state(false),expanded=$state(false);
  const location=$derived(app.typeById.get(cardTypeIds(app.types).get('location')??'location'));
  const groups=$derived(location?foldersFor('location',location,[]).map(f=>({...f,kinds:f.kinds.filter(k=>k&&k.toLowerCase()!=='settlement')})).filter(f=>f.kinds.length):[]);
  const title=$derived(pin.label?.trim()||'');
  const existing=$derived(app.pageByTitle.get(title.toLowerCase()));
  const matches=$derived(app.pages.filter(p=>title?p.title.toLowerCase().includes(title.toLowerCase()):p.type_id===location?.id)
    .sort((a,b)=>Number(b.id===existing?.id)-Number(a.id===existing?.id)||Number(b.type_id===location?.id)-Number(a.type_id===location?.id)||b.updated-a.updated).slice(0,6));

  async function create(){
    if(!title||busy)return;
    if(existing){attach(existing);return}
    if(!location)return;
    const t=app.templatesFor(location.id).find(t=>!t.custom&&t.subtype?.toLowerCase()===kind.toLowerCase());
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
  <div class="identity">
    <span class="cap">Name</span>
    <div class="search">
      <input class="input" aria-label="Place name or existing note" placeholder="Type a name or find a note" value={pin.label??''} autocomplete="off"
        oninput={e=>{rename(e.currentTarget.value);active=-1;expanded=!!e.currentTarget.value.trim()}}
        onkeydown={e=>{
          if(e.isComposing)return;
          if(e.key==='Escape'&&expanded){e.stopPropagation();expanded=false;active=-1}
          if(e.key==='ArrowDown'||e.key==='ArrowUp'){
            e.preventDefault();e.stopPropagation();expanded=true;
            if(matches.length){
              active=e.key==='ArrowDown'?(active+1)%matches.length:active<=0?matches.length-1:active-1;
              e.currentTarget.closest('.identity')?.querySelectorAll('.choices button')[active]?.scrollIntoView({block:'nearest'});
            }
          }
          if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(expanded&&matches[active])attach(matches[active]);else finish()}
        }}/>
      <button title="Browse existing notes" aria-label="Browse existing notes" aria-expanded={expanded} onclick={()=>{expanded=!expanded;active=-1}}><Icon name="search" size={16}/></button>
    </div>
    {#if expanded&&matches.length}
      <div class="choices">
        <small>Link existing note</small>
        {#each matches as p,i (p.id)}
          <button class:active={i===active} disabled={busy} onclick={()=>attach(p)}>
            <Icon name={app.typeById.get(p.type_id)?.icon??'file-text'} size={14}/>
            <span>{p.title}</span><small>{p.subtype||app.typeById.get(p.type_id)?.name}</small>
          </button>
        {/each}
      </div>
    {:else if expanded&&!title}
      <small>No locations yet. Type a name to search all notes.</small>
    {/if}
    {#if existing}
      {#if !expanded}<button class="btn small" onclick={()=>attach(existing)}><Icon name="link" size={14}/>Link existing note</button>{/if}
    {:else if location}
      <span class="cap">Type of place</span>
      <div class="make">
        <select class="input" aria-label="Type of place" bind:value={kind}>
          <option value="Settlement">Settlement</option>
          {#each groups as group}
            <optgroup label={group.label}>{#each group.kinds as k}<option value={k}>{k}</option>{/each}</optgroup>
          {/each}
        </select>
        <button class="btn small" title={title?'Make a note to write about this place':'Type a name first'} disabled={!title||busy} onclick={create}><Icon name="plus" size={14}/>{busy?'Creating…':'Create note'}</button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .cap{margin-bottom:-2px;font:600 12.5px var(--font-ui);color:var(--ink-2)}
  .identity{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;padding-bottom:3px}
  .search{position:relative}
  .search input{width:100%;padding-right:34px;font-size:14px}
  .search button{position:absolute;right:0;top:0;bottom:0;width:34px;display:grid;place-items:center;color:var(--accent)}
  .make,.linked,.choices button{display:flex;align-items:center;gap:7px}
  .linked{color:var(--accent);font:600 18px var(--font-display);overflow-wrap:anywhere}
  .linked strong,.choices span{flex:1}
  .make select{flex:1;min-width:0;font-size:13px;height:31px}
  .make button{height:31px;white-space:nowrap}
  .choices{max-height:158px;overflow:auto;border:1px solid var(--line);background:var(--bg-input)}
  .choices>small{display:block;padding:6px 8px 2px;font-weight:600}
  .choices button{width:100%;text-align:left;color:var(--ink);font-size:13px;padding:7px 8px;overflow-wrap:anywhere}
  .choices button:is(:hover,:focus-visible,.active){background:var(--accent-soft);color:var(--accent)}
  small{font-size:12px;color:var(--ink-2)}
</style>
