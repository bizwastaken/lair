<script lang="ts">
  import { onDestroy } from 'svelte';
  import { app } from '../store.svelte';
  import {api} from '../api';
  import Icon from './Icon.svelte';

  let {standalone=false}:{standalone?:boolean}=$props();
  const world = app.worldPath;
  let draft = $state(String(app.settings.deskNotes ?? ''));
  const pads=$derived(app.pages.filter(p=>p.type_id==='notepad').sort((a,b)=>b.updated-a.updated));
  let destination=$state(''),kind=$state('Idea');
  let title = $state('');
  const duplicate=$derived(!destination&&!!title.trim()&&app.pageByTitle.has(title.trim().toLowerCase()));
  let editing = $state(false);
  let saving = $state(false);
  let status = $state('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  let version = 0;

  async function save() {
    clearTimeout(timer);
    timer = undefined;
    if (world !== app.worldPath) return;
    const revision = ++version;
    try {
      await app.setSetting('deskNotes', draft);
      if (revision === version) status = '';
    } catch {
      if (revision === version) status = 'Save failed';
      app.notify('Could not save your notes. Copy them before leaving.', 'error');
    }
  }

  function changed() {
    clearTimeout(timer);
    version++;
    timer = setTimeout(save,350);
  }
  onDestroy(() => { if (timer) void save(); });

  function prepare(){
    if(!draft.trim())return;
    editing=true;
    title=draft.trim().split('\n')[0].replace(/^#+\s*/, '').slice(0,68);
    destination='';
  }
  async function create(){
    if(!draft.trim()||saving||world!==app.worldPath||duplicate||!destination&&!title.trim())return;
    saving=true;
    try{
      await save();
      if(world!==app.worldPath)return;
      const open=app.splitPad?.id===destination?app.splitPad:null;
      const existing=destination&&!open?await api.getPage(destination):null;
      if(world!==app.worldPath)return;
      if(destination&&!open&&existing?.type_id!=='notepad')throw Error('Missing notepad');
      const text=draft.trim();
      const page=open?await open.append(text):await app.savePage(existing?{...existing,body:existing.body+(existing.body?'\n\n':'')+text}:
        {type_id:'notepad',title:title.trim(),body:text,subtype:kind});
      if(world!==app.worldPath)return;
      editing=false;destination='';draft='';
      await save();
      app.notify('Added to '+page.title);
    }catch{app.notify('Could not save this idea. Your draft is still here.','error')}
    finally{saving=false}
  }
</script>

<div class="heading">
  {#if !standalone}<Icon name="feather" size={17}/>{/if}<h2>{standalone?'Random':'Idea pad'}</h2>
  {#if status}<small role="alert">{status}</small>{/if}
</div>
<textarea aria-label="Idea pad" placeholder="A rumour, a name, a question for later…" bind:value={draft} disabled={saving} oninput={changed} onblur={()=>{if(timer)void save()}} onkeydown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();prepare()}}}></textarea>
{#if editing}
  <form onsubmit={e=>{e.preventDefault();void create()}}>
    <select class="input destination" aria-label="Save to" bind:value={destination}>
      <option value="">New notepad</option>
      {#each pads as pad}<option value={pad.id}>Append to {pad.title}</option>{/each}
    </select>
    {#if !destination}
      <input class="input" aria-label="Notepad title" placeholder="Notepad title" bind:value={title}/>
      <select class="input kind" aria-label="Notepad folder" bind:value={kind}>
        {#each app.typeById.get('notepad')?.subtypes??[] as s}<option>{s}</option>{/each}
      </select>
    {/if}
    <button type="button" class="btn small ghost" disabled={saving} onclick={()=>editing=false}>Cancel</button>
    <button class="btn small primary" disabled={saving||!draft.trim()||!destination&&!title.trim()||duplicate}>{destination?'Append idea':'Save idea'}</button>
  </form>
  {#if duplicate}<small>This name is in use. Choose an existing notepad above or change the title.</small>{/if}
{:else}
  <footer>
    {#if standalone}<small>Saved notepads · {pads.length}</small>{:else}<button class="light" onclick={()=>app.go({name:'notepad'})}><Icon name="book-open" size={14}/>Notepads · {pads.length}</button>{/if}
    <button class="btn small primary" title="Save to notepad (Ctrl + Enter)" disabled={!draft.trim()||saving} onclick={prepare}>Save to notepad</button>
  </footer>
{/if}
{#if app.view.name==='notepad'&&pads.length}
  <div class="list">
    {#each pads as pad (pad.id)}
      <button onclick={e=>app.openPage(pad.id,e)}><Icon name="feather" size={15}/><span>{pad.title}</span><small>{pad.subtype}</small><Icon name="chevron-right" size={14}/></button>
    {/each}
  </div>
{/if}
<style>
  .heading,form,footer,.light,.list button{display:flex;align-items:center;gap:8px}
  .heading{margin-bottom:12px;color:var(--accent)}
  .list{margin-top:22px;border-top:1px solid var(--line-strong)}
  .list button{width:100%;padding:12px 4px;color:var(--accent);text-align:left;border-bottom:1px solid var(--line)}
  .list button:hover{background:var(--bg-embed)}
  .list span{flex:1;overflow-wrap:anywhere;color:var(--ink);font:600 18px var(--font-display)}
  .kind{width:116px}
  .destination{width:100%}
  h2 { font:550 23px/1.15 var(--font-display); margin:3px 0 0; flex:1; color:var(--h1); }
  textarea { display:block; resize:vertical; min-height:90px; height:112px; width:100%; padding:14px; border:1px solid var(--line); background:var(--bg-note); color:var(--ink); border-radius:var(--radius-sm); font:15px/1.65 var(--font-ui); }
  :global(.manuscript) h2 { font-weight:600; font-size:22px; display:flex;align-items:center;gap:14px; }
  :global(.manuscript) h2::after{content:"";flex:1;border-top:1px solid var(--line-strong);margin-bottom:3px; }
  :global(.manuscript) textarea { background:var(--bg-input); border-color:var(--line-strong); }
  textarea:focus { outline:1px solid var(--accent); }
  textarea::placeholder { color:var(--ink-2); font:italic 17px/1.6 var(--font-display); }
  small, .light { color:var(--ink-2); font-size:12px; }
  footer, form { margin-top:12px; flex-wrap:wrap; justify-content:space-between; min-height:26px; }
  input { flex:1; min-width:110px; }
  .light { color:var(--accent); gap:5px; }
  .light:hover { color:var(--ink); }
  .light:disabled { color:var(--ink-2); opacity:.6; }
</style>
