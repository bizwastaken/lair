<script lang="ts">
  import {movable} from '../floating.svelte';
  import {onMount} from 'svelte';
  import {app} from '../store.svelte';
  import {matchingKinds} from '../noteFolders';
  import Icon from './Icon.svelte';

  let {request}:{request:Extract<typeof app.gallery,{quick:false}>}=$props();
  let dialog:HTMLDialogElement;
  let search:HTMLInputElement;
  let list:HTMLDivElement;
  let query=$state('');
  let folder=$state('');
  let busy=$state(false);
  let error=$state('');
  const explain=(kind:string)=>app.explain(request.type.id,kind);
  const choices=$derived(matchingKinds(request.folders.filter(f=>!folder||folder===f.label),query,explain));
  // One folder for everything on show says nothing new on each card.
  const several=$derived(new Set(choices.map(c=>c.label)).size>1);
  const presets=$derived(app.templatesFor(request.type.id).filter(t=>!t.custom));
  const preset=(kind:string)=>presets.find(t=>t.subtype?.toLowerCase()===kind.toLowerCase());
  const heading=$derived(request.title||request.template?.name||'New '+request.type.name.toLowerCase());

  onMount(()=>{
    dialog.showModal();
    // Keep the search box still when filtering leaves only a few choices.
    dialog.style.marginTop='max(7vh, calc(50vh - '+dialog.offsetHeight/2+'px))';
    search.focus();
  });
  function close(){if(!busy)app.gallery=null}
  async function select(kind:string){
    if(busy||!kind)return;
    busy=true;
    try{
      const template=request.template??(!request.blank&&preset(kind));
      const made=template?await app.createFrom({...template,subtype:kind},request.title)
        :await app.newPage(request.type.id,request.title,{subtype:kind});
      // Naming was cancelled, so another kind can be chosen.
      if(!made){busy=false;return}
      app.gallery=null;
    }catch{
      busy=false;
      error='Could not create the note. Please try again.';
    }
  }
</script>

<dialog use:movable bind:this={dialog} aria-labelledby="picker-title" oncancel={e=>{e.preventDefault();close()}}
  onclick={e=>{if(e.target===dialog)close()}}>
  <div class="paper">
    <header>
      <div class="row">
        <h2 id="picker-title">{heading}</h2>
        <button class="btn ghost icon" aria-label="Cancel" onclick={close}><Icon name="x"/></button>
      </div>
      <p>What kind of {request.type.name.toLowerCase()} are you creating?{several?'':` It goes in the ${choices[0]?.label??request.folders[0]?.label} folder.`}</p>
      <div class="row">
        <input class="input" type="search" bind:this={search} bind:value={query} placeholder="Find a kind or folder…" aria-label="Find a kind or folder"
          oninput={()=>list.scrollTop=0}
          onkeydown={e=>{if(e.key==='Enter'&&!e.isComposing&&query.trim()&&choices.length){e.preventDefault();select(choices[0].kind)}}}/>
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
      {#each choices as choice,i (choice.kind)}
        {@const about=explain(choice.kind)||preset(choice.kind)?.description}
        <button class="choice" disabled={busy} aria-label={choice.kind} aria-describedby={'about-'+i} onclick={()=>select(choice.kind)}>
          <Icon name={preset(choice.kind)?.icon??request.type.icon} size={19}/>
          <span id={'about-'+i}><strong>{choice.kind}</strong>
            {#if about}<span class="about">{about}</span>{/if}
            {#if several&&choice.label!==choice.kind}<small><Icon name="folder" size={12}/>{choice.label}</small>{/if}
          </span>
        </button>
      {:else}
        <div class="empty">No matching kinds.
          <button class="btn small" onclick={()=>{folder='';query='';search.focus()}}>Clear filters</button>
        </div>
      {/each}
    </div>
  </div>
</dialog>

<style>
  dialog{padding:0;margin:auto;width:min(860px,94vw);max-height:none;color:var(--ink);background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  dialog::backdrop{background:color-mix(in srgb,var(--binding,var(--ink)) 50%,transparent)}
  .paper{display:flex;flex-direction:column;max-height:min(86vh,720px)}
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
