<script lang="ts">
  import {movable} from '../floating.svelte';
  import {onMount} from 'svelte';
  import {app} from '../store.svelte';
  import {matchingKinds} from '../noteFolders';
  import TemplateEditor from './TemplateEditor.svelte';
  import type {Template} from '../templates';
  import Icon from './Icon.svelte';

  let {request}:{request:Extract<typeof app.gallery,{quick:false}>}=$props();
  let dialog:HTMLDialogElement;
  let search=$state<HTMLInputElement>()!;
  let list=$state<HTMLDivElement>()!;
  let query=$state('');
  let folder=$state('');
  let busy=$state(false);
  let error=$state('');
  const explain=(kind:string)=>app.explain(request.type.id,kind);
  const choices=$derived(matchingKinds(request.folders.filter(f=>!folder||folder===f.label),query,explain));
  // One folder for everything on show says nothing new on each card.
  const several=$derived(new Set(choices.map(c=>c.label)).size>1);
  let editing=$state<Template>();
  const allowTemplates=$derived(!request.template&&!request.blank);
  const kinds=$derived(request.folders.filter(f=>!folder||f.label===folder).flatMap(f=>f.kinds));
  const own=$derived(allowTemplates?app.templatesFor(request.type.id).filter(t=>t.custom&&t.subtype&&kinds.includes(t.subtype)&&
    [t.name,t.description,t.subtype].join(' ').toLowerCase().includes(query.trim().toLowerCase())):[]);
  const presets=$derived(app.templatesFor(request.type.id).filter(t=>!t.custom));
  const preset=(kind:string)=>presets.find(t=>t.subtype?.toLowerCase()===kind.toLowerCase());
  const heading=$derived(request.title||request.template?.name||'New '+request.type.name.toLowerCase());

  onMount(()=>{
    dialog.showModal();
    // Keep the search box still when filtering leaves only a few choices.
    dialog.style.marginTop='max(7vh, calc(50vh - '+dialog.offsetHeight/2+'px))';
    search.focus();
  });
  function close(){if(editing)editing=undefined;else if(!busy)app.gallery=null}
  async function select(kind:string,custom?:Template){
    if(busy||!kind)return;
    busy=true;
    try{
      const template=custom??request.template??(!request.blank&&preset(kind));
      const made=template?await app.createFrom({...template,subtype:kind},request.title,{},request.inside)
        :await app.newPage(request.type.id,request.title,{subtype:kind,...(request.inside?{parent_id:request.inside}:{})});
      // Naming was cancelled, so another kind can be chosen.
      if(!made){busy=false;return}
      app.gallery=null;
    }catch{
      busy=false;
      error='Could not create the note. Please try again.';
    }
  }
</script>

<dialog class:editing={!!editing} use:movable bind:this={dialog} aria-label={editing?'New template':heading} oncancel={e=>{e.preventDefault();close()}}
  onclick={e=>{if(e.target===dialog)close()}}>
  <div class="paper">
    {#if editing}
      <TemplateEditor initial={editing} fixedKinds={kinds} cancel={()=>editing=undefined} saved={t=>{query=t.name;editing=undefined}}/>
    {:else}
    <header>
      <div class="row">
        <h2 id="picker-title">{heading}</h2>
        {#if allowTemplates}
          <button class="btn small" disabled={busy} onclick={()=>editing={typeId:request.type.id,id:'',subtype:choices[0]?.kind??kinds[0],name:'',body:'',description:''}}><Icon name="plus" size={14}/>New template</button>
        {/if}
        <button class="btn ghost icon" aria-label="Cancel" onclick={close}><Icon name="x"/></button>
      </div>
      <p>What kind of {request.type.name.toLowerCase()} are you creating?{request.folders.length===1?' It goes in the '+request.folders[0].label+' folder.':''}</p>
      <div class="row">
        <input class="input" type="search" bind:this={search} bind:value={query} placeholder={allowTemplates?'Find a kind, folder or template…':'Find a kind or folder…'} aria-label="Find a kind or folder"
          oninput={()=>list.scrollTop=0}
          onkeydown={e=>{if(e.key==='Enter'&&!e.isComposing&&query.trim()&&(own.length||choices.length)){e.preventDefault();select(own[0]?.subtype??choices[0].kind,own[0])}}}/>
        {#if request.folders.length>1}
          <select class="input" aria-label="Folder" bind:value={folder} onchange={()=>list.scrollTop=0}>
            <option value="">All folders</option>
            {#each request.folders as f}<option value={f.label}>{f.label}</option>{/each}
          </select>
        {/if}
      </div>
    </header>
    {#if error}<p role="alert">{error}</p>{/if}
    <div class="grid" bind:this={list}>
      {#each own as t}
        <button class="choice" disabled={busy} onclick={()=>select(t.subtype!,t)}>
          <Icon name="layers" size={19}/><span><strong>{t.name}</strong><small>Your template · {t.subtype}</small></span>
        </button>
      {/each}
      {#each choices as choice,i (choice.kind)}
        {@const about=explain(choice.kind)||preset(choice.kind)?.description}
        <button class="choice" disabled={busy} aria-label={choice.kind} aria-describedby={'about-'+i} onclick={()=>select(choice.kind)}>
          <Icon name={preset(choice.kind)?.icon??request.type.icon} size={19}/>
          <span id={'about-'+i}><strong>{choice.kind}</strong>
            {#if about}<span class="about">{about}</span>{/if}
            {#if several&&choice.label!==choice.kind}<small><Icon name="folder" size={12}/>{choice.label}</small>{/if}
          </span>
        </button>
      {/each}
      {#if !choices.length&&!own.length}
        <div class="empty">No matching kinds.
          <button class="btn small" onclick={()=>{folder='';query='';search.focus()}}>Clear filters</button>
        </div>
      {/if}
    </div>
    {/if}
  </div>
</dialog>

<style>
  dialog{padding:0;margin:auto;width:min(860px,94vw);max-height:none;color:var(--ink);background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  dialog.editing{margin-top:auto!important;width:min(680px,94vw)}
  dialog::backdrop{background:color-mix(in srgb,var(--binding,var(--ink)) 50%,transparent)}
  .paper{display:flex;flex-direction:column;max-height:min(86vh,800px)}
  header{padding:18px 22px;background:var(--bg-raised);border-bottom:1px solid var(--line-strong)}
  .row,.choice,small,.empty{display:flex;align-items:center;gap:10px}
  h2{margin:0 auto 0 0;font:600 28px/1.15 var(--font-display);overflow-wrap:anywhere}
  p{margin:4px 0 14px;font:13px/1.5 var(--font-ui);color:var(--ink-2)}
  p[role=alert]{margin:12px 22px 0;color:var(--accent)}
  input{flex:1;min-width:0}
  select{width:32%}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr));gap:8px;padding:18px 22px;overflow:auto;overscroll-behavior:contain}
  .choice{align-items:flex-start;padding:11px 13px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-raised);text-align:left;color:var(--accent)}
  .choice:hover,.choice:focus-visible,header:has(input:focus:not(:placeholder-shown))+.grid .choice:first-child{border-color:var(--accent);box-shadow:inset 3px 0 var(--accent)}
  span{min-width:0;overflow-wrap:anywhere}
  strong{font:600 14px/1.35 var(--font-ui);color:var(--ink)}
  .choice>:global(svg){flex:none;margin-top:1px}
  .about{display:block;margin-top:3px;font:12.5px/1.45 var(--font-ui);color:var(--ink-2)}
  small{gap:5px;margin-top:4px;font:12px/1.3 var(--font-ui);color:var(--ink-2)}
  .empty{grid-column:1/-1;justify-content:center;padding:18px 0;font:14px var(--font-ui)}
  @media(max-width:540px){header,.grid{padding:14px}.choice{padding:9px}.grid{grid-template-columns:minmax(0,1fr)}select{width:40%}}
</style>
