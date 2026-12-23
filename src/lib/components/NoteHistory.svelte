<script lang="ts">
  import {onMount,untrack} from 'svelte';
  import {app} from '../store.svelte';
  import {api,type NoteVersion} from '../api';
  import type {Page} from '../types';
  import Icon from './Icon.svelte';

  let {pageId}:{pageId?:string}=$props();
  let dialog:HTMLDialogElement;
  let tab=$state<string>(untrack(()=>pageId?'Recovery':app.prefs.historyTab));
  let scope=$state(untrack(()=>pageId));
  let versions=$state.raw<NoteVersion[]>([]);
  let selected=$state.raw<NoteVersion>();
  let preview=$state.raw<Page>();
  let loading=$state(false),saving=$state(false),error=$state(''),query=$state('');
  const match=(t:string)=>t.toLowerCase().includes(query.trim().toLowerCase());
  const notes=$derived((tab==='Recently edited'?[...app.pages].sort((a,b)=>b.updated-a.updated):app.visited)
    .filter(p=>match(p.title)).slice(0,40));
  const filtered=$derived(versions.filter(r=>(!scope||scope===r.page)&&match(r.title)));
  let limit=$state(40);
  const date=(stamp:number)=>new Date(stamp).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'medium'});
  const close=()=>{if(!saving)app.noteHistory=null};
  onMount(()=>dialog.showModal());
  $effect(()=>{
    if(tab!=='Recovery')return;
    let current=true;
    loading=true;
    api.noteVersions().then(rows=>{if(current)versions=rows}).catch(()=>{
      if(current)error='Could not read local history.';
    }).finally(()=>{if(current)loading=false});
    return ()=>{current=false};
  });

  async function inspect(row:NoteVersion){
    selected=row;preview=undefined;error='';
    try{
      const p=await api.noteVersion(row.seq);
      if(selected===row)preview=p;
    }catch{if(selected===row)error='This version is no longer available.'}
  }
  async function recover(){
    if(!preview||saving)return;
    saving=true;error='';
    try{
      const {title,type_id,summary,body,props,banner,icon,subtype,parent_id}=preview;
      const {obsidian_path:originalPath,...copyProps}=props;
      const base=title+' (recovered)';
      let name=base;
      for(let i=2;app.pageByTitle.has(name.toLowerCase());i++)name=base+' '+i;
      const copy=await app.savePage({title:name,type_id,summary,body,props:copyProps,banner,icon,subtype,
        parent_id:parent_id&&app.pageById.has(parent_id)?parent_id:null});
      app.noteHistory=null;
      app.openPage(copy.id);
      app.notify('Opened a recovered copy.');
    }catch{error='Could not save a copy. Check the campaign folder.'}
    finally{saving=false}
  }
</script>

<dialog bind:this={dialog} aria-label="Note history" oncancel={e=>{e.preventDefault();close()}}
  onclick={e=>{if(e.target===dialog)close()}} onkeydown={e=>e.stopPropagation()}>
  <div class="paper">
    <header>
      <h2>Note history</h2>
      <button title="Close history" disabled={saving} onclick={close}><Icon name="x"/></button>
    </header>
    {#if selected}
      <div class="bar">
        <button disabled={saving} onclick={()=>{selected=undefined;error=''}}><Icon name="arrow-left" size={15}/>All versions</button>
        <small>{selected.deleted?'Deleted':'Before edit'} · {date(selected.stamp)}</small>
      </div>
      {#if preview}
        <article>
          <h3>{preview.title}</h3>
          {#if preview.summary}<p>{preview.summary}</p>{/if}
          <pre>{preview.body||'No body text'}</pre>
          {#if Object.keys(preview.props).length}
            <details><summary>Properties</summary><pre>{JSON.stringify(preview.props,(_,v)=>typeof v==='string'&&v.startsWith('data:')?'[Embedded file]':v,2)}</pre></details>
          {/if}
        </article>
        <footer>
          <small>Creates a new note and leaves the current one intact.</small>
          <button class="btn primary" disabled={saving} onclick={recover}>Recover a copy</button>
        </footer>
      {:else if !error}<p>Reading version…</p>{/if}
    {:else}
      <nav>
        {#each ['Recently edited','Visited','Recovery'] as name}
          <button aria-pressed={name===tab} onclick={()=>{tab=name;query='';error='';limit=40}}>{name}</button>
        {/each}
      </nav>
      {#if tab==='Recovery'&&scope}
        <div class="bar"><strong>{app.pageById.get(scope)?.title}</strong><button onclick={()=>scope=undefined}>All notes</button></div>
      {:else}
        <input type="search" class="input" placeholder="Filter by title…" aria-label="Filter history" bind:value={query}/>
      {/if}
      <div class="list">
        {#if tab==='Recovery'}
          {#if loading}<p>Reading versions…</p>
          {:else}
            {#each filtered.slice(0,limit) as row (row.seq)}
              <button class="row" onclick={()=>inspect(row)}>
                <Icon name={row.deleted?'trash-2':'history'} size={16}/>
                <span>{row.title}</span><small>{row.deleted?'Deleted':'Before edit'} · {date(row.stamp)}</small>
              </button>
            {:else}<p>{query?'No matching versions.':'Earlier versions will appear after you edit or delete a note.'}</p>{/each}
            {#if filtered.length>limit}<button class="row" onclick={()=>limit+=40}>Show older versions</button>{/if}
          {/if}
        {:else}
          {#each notes as p (p.id)}
            {@const type=app.typeById.get(p.type_id)}
            <button class="row" onclick={e=>{close();app.openPage(p.id,e)}}>
              <Icon name={type?.icon??'file-text'} size={16}/>
              <span>{p.title}</span><small>{p.subtype||type?.name}{tab==='Recently edited'?' · '+date(p.updated):''}</small>
            </button>
          {:else}<p>{query?'No matching notes.':'No notes here yet.'}</p>{/each}
        {/if}
      </div>
      <footer><small>{tab==='Recovery'?'Preview a saved version before recovering a copy. Up to 24 versions per note.':'Hold Shift to open a note beside your work.'}</small></footer>
    {/if}
    {#if error}<p role="alert">{error}</p>{/if}
  </div>
</dialog>

<style>
  dialog{background:var(--bg-raised);color:var(--ink);border:1px solid var(--line-strong);margin:10dvh auto auto;padding:0;max-height:none;width:min(680px,94vw);box-shadow:var(--shadow);border-radius:var(--radius);font:14px/1.5 var(--font-ui)}
  dialog::backdrop{background:color-mix(in srgb,var(--binding) 54%,transparent)}
  .paper{display:flex;flex-direction:column;max-height:80dvh;overflow-wrap:anywhere}
  header,.bar,footer,nav,button{display:flex;align-items:center;gap:10px;color:var(--accent)}
  header,.bar,footer,nav{padding:14px 22px;justify-content:space-between;flex-wrap:wrap}
  header{padding-bottom:4px}
  nav{justify-content:start;gap:22px;padding-block:0;border-bottom:1px solid var(--line-strong)}
  nav button{padding:9px 0;color:var(--ink-2);border-bottom:2px solid transparent}
  nav [aria-pressed=true]{color:var(--accent);border-color:currentColor;font-weight:600}
  h2,h3{margin:0;font:600 27px var(--font-display);color:var(--ink)}
  .input{width:auto;margin:15px 22px 7px}
  .list,article{padding:4px 22px 16px;overflow:auto;overscroll-behavior:contain}
  .row{width:100%;text-align:left;padding:11px 5px;border-bottom:1px solid var(--line)}
  .row span{flex:1;font-weight:550;color:var(--ink)}
  small{font-size:12px;color:var(--ink-2)}
  .row small{max-width:48%;text-align:right}
  .row:hover,.bar,footer{background:var(--bg-note)}
  article{padding-top:22px}
  p{margin:14px 22px;color:var(--ink-2)}
  article p{margin-inline:0;font-style:italic}
  pre{white-space:pre-wrap;font:15px/1.6 var(--font-ui)}
  footer{border-top:1px solid var(--line-strong)}
  footer small{flex:1;min-width:145px}
</style>
