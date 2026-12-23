<script lang="ts">
  import {onMount} from 'svelte';
  import {app} from '../store.svelte';
  import {QUICK_TYPES,cardTypeIds} from '../seed';
  import {foldersFor,noteKinds} from '../noteFolders';
  import {api} from '../api';
  import Icon from './Icon.svelte';
  import type {PageType} from '../types';

  let dialog:HTMLDialogElement;
  let search:HTMLInputElement;
  let query=$state('');
  let busy=$state(false);
  let error=$state('');
  const ids=$derived(cardTypeIds(app.types));
  const order=$derived(Object.keys(QUICK_TYPES).map(k=>ids.get(k)??k));
  const presets=$derived(app.templatesFor(null).filter(t=>!t.custom));
  function choices(t:PageType){
    const key=Object.keys(QUICK_TYPES).find(k=>ids.get(k)===t.id);
    const priority=key?QUICK_TYPES[key].map(sub=>sub.toLowerCase()):[];
    const rankSub=(s:string)=>priority.includes(s.toLowerCase())?priority.indexOf(s.toLowerCase()):priority.length;
    if(t.id===ids.get('session'))return presets.filter(p=>p.typeId===t.id&&p.id!=='scene').map(p=>p.name);
    return noteKinds(t,key).sort((a,b)=>rankSub(a)-rankSub(b));
  }
  const rank=(id:string)=>order.includes(id)?order.indexOf(id):order.length;
  // A category hidden from the sidebar is still found by searching.
  const types=$derived(app.types.filter(t=>query.trim()||!app.categoryById.get(t.id)?.hidden).sort((a,b)=>rank(a.id)-rank(b.id)));
  const terms=$derived(query.trim().toLowerCase().split(/\s+/));
  const matches=(value:string)=>terms.every(term=>value.toLowerCase().includes(term==='oneshot'?'one-shot':term));
  let selected=$state('');
  let scroll:HTMLDivElement;
  const people=$derived(app.types.find(t=>t.id===ids.get('character')));
  const current=$derived(types.find(t=>t.id===selected)??types[0]);
  function sections(t:PageType){
    const prefix=t.name+' '+t.plural+' ';
    if(t.id===ids.get('location'))return foldersFor('location',t,[]).map(f=>({label:f.label,options:f.kinds.filter(k=>k&&matches(prefix+'Atlas '+f.label+' '+k))})).filter(f=>f.options.length);
    if(t===people){
      const list=foldersFor('character',t,[]).map(f=>({label:f.label,options:f.kinds.filter(k=>k&&matches(prefix+f.label+' '+k))})).filter(f=>f.options.length);
      return query.trim()&&matches('party member')?[...list,{label:'Party',options:['Party member']}]:list;
    }
    const options=choices(t).filter(sub=>matches(prefix+sub));
    return options.length?[{label:'',options}]:[];
  }
  const groups=$derived((query.trim()?types:current?[current]:[]).map(t=>({
    t,blank:matches(t.name+' '+t.plural), sections:sections(t),
  })).filter(g=>g.blank||g.sections.length));
  function choose(t:PageType){selected=t.id;query='';scroll.scrollTop=0}
  function preset(type:PageType,sub:string){
    if(type.id===ids.get('session'))return presets.find(p=>p.typeId===type.id&&p.name===sub);
    return presets.find(t=>t.typeId===type.id && t.subtype?.toLowerCase()===sub.toLowerCase());
  }
  onMount(()=>{dialog.showModal();search.focus()});
  function close(){if(!busy)app.gallery=null;}
  async function create(action:()=>Promise<unknown>){
    if(busy)return;
    busy=true;
    try{
      await action();
      if(app.gallery?.quick)app.gallery=null;
    }catch{
      error='Could not create this entry. Check your campaign folder.';
    }finally{busy=false}
  }
  function canvas(){
    return create(async()=>{
      const boards=await api.listBoards();
      const next=await api.saveBoard({name:'Canvas '+(boards.length+1)});
      app.go({name:'board',id:next.id});
    });
  }
  function note(t:PageType,sub=''){
    if(!sub)return create(async()=>{await app.chooseNote(t.id,{blank:true})});
    const guide=sub?preset(t,sub):undefined;
    if(guide&&t.id===ids.get('session'))return create(()=>app.createFrom(guide));
    return create(()=>guide?app.createFrom({...guide,subtype:sub}):app.newPage(t.id,'',{subtype:sub}));
  }
</script>

<dialog bind:this={dialog} aria-label="Create" oncancel={e=>{e.preventDefault();close()}}
  onclick={e=>{if(e.target===dialog)close()}}>
  <div class="paper">
    <header>
      <h2>Create</h2>
      <input class="input" type="search" aria-label="Find a card type" placeholder="Find a card type…" bind:value={query} oninput={()=>scroll.scrollTop=0} bind:this={search}/>
      <button class="btn icon ghost" title="Close" onclick={close}><Icon name="x"/></button>
    </header>
    <nav aria-label="Create and explore">
      <button onclick={canvas} disabled={busy} title="New blank canvas"><Icon name="shapes"/>Canvas</button>
      <button onclick={()=>app.openGallery()} disabled={busy} title="Open the template gallery"><Icon name="layers"/>Card</button>
      <button onclick={()=>{close();app.go({name:'graph',tab:'relations'})}} disabled={busy}><Icon name="git-fork"/>Relation tree</button>
      <button onclick={()=>{close();app.go({name:'timeline'})}} disabled={busy}><Icon name="chart-gantt"/>Timeline</button>
      {#if people && !query.trim()}
        <button class="party" disabled={busy} onclick={()=>note(people!, 'Party member')}><Icon name="users" size={15}/>Party member<Icon name="plus" size={13}/></button>
      {/if}
    </nav>
    {#if error}<p role="alert">{error}</p>{/if}
    <div class="catalogue">
      <aside>
        <h3>Card types</h3>
        {#each types as t (t.id)}
          <button aria-pressed={current===t&&!query.trim()} onclick={()=>choose(t)}>
            <Icon name={t.icon} size={15}/>{t.id==='quest'&&t.name==='Quest'?'Quest log':t.name}
            <Icon name="chevron-right" size={13}/>
          </button>
        {/each}
      </aside>
      <div class="scroll" bind:this={scroll}>
        {#each groups as g (g.t.id)}
          <section>
            <div class="section-heading">
              <h4>{g.t.name}</h4>
              {#if g.blank}<button class="btn small" disabled={busy} onclick={()=>note(g.t)}><Icon name="plus" size={14}/>Blank {g.t.name.toLowerCase()}</button>{/if}
            </div>
            {#each g.sections as group}
            {#if group.label}<h5>{group.label}</h5>{/if}
            <div class="options">
              {#each group.options as sub}
                {@const guide=preset(g.t,sub)}
                <button class="choice" aria-label={sub} disabled={busy} onclick={()=>note(g.t,sub)}>
                  <Icon name={guide?.icon??g.t.icon} size={18}/>
                  <span><strong>{sub}</strong>{#if app.explain(g.t.id,sub)||guide?.description}<small>{app.explain(g.t.id,sub)||guide?.description}</small>{/if}</span>
                </button>
              {/each}
            </div>
            {/each}
          </section>
        {:else}<p>No matching cards. Try a place, character or item.</p>{/each}
      </div>
    </div>
    <footer>
      <span>Choose a template or start blank.</span>
      <button class="btn small" disabled={busy} onclick={()=>app.openGallery()}>All templates <Icon name="chevron-right" size={14}/></button>
    </footer>
  </div>
</dialog>

<style>
  dialog {color:var(--ink);background:var(--bg-note);width:min(830px,94vw);max-height:none;padding:0;margin:auto;border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  dialog::backdrop{background:rgb(14 9 7 / .54)}
  .paper{max-height:90vh;display:flex;flex-direction:column}
  header,nav,footer,nav button,aside button,.section-heading,.choice{display:flex;align-items:center;gap:9px}
  header,footer{padding:16px 22px;background:var(--bg-raised)}
  h2{font:600 30px/1 var(--font-display);margin:4px auto 0 0}
  header input{max-width:49%;font-size:14px}
  nav{padding:0 22px 12px;background:var(--bg-raised);border-bottom:1px solid var(--line-strong);flex-wrap:wrap;gap:16px}
  nav button{font-size:13px;font-weight:550;padding:4px 0;color:var(--ink-2)}
  nav .party{margin-left:auto;color:var(--accent)}
  nav button:hover, .choice :global(svg),aside button :global(svg),nav button :global(svg){color:var(--accent)}
  .catalogue{display:grid;grid-template-columns:184px minmax(0,1fr);min-height:0;height:clamp(300px,58vh,530px)}
  aside,.scroll{overflow:auto;min-height:0}
  aside{padding:12px 8px;border-right:1px solid var(--line-strong);background:var(--bg-embed)}
  aside button{width:100%;text-align:left;padding:9px 10px;border-radius:var(--radius-sm);font:500 13px var(--font-ui);color:var(--ink)}
  aside button :global(svg:last-child){margin-left:auto;opacity:0}
  aside button:hover,aside button[aria-pressed=true]{background:var(--bg-raised);box-shadow:inset 3px 0 var(--accent)}
  aside button[aria-pressed=true] :global(svg:last-child){opacity:1}
  h3{font:650 10px var(--font-ui);text-transform:uppercase;letter-spacing:.13em;color:var(--ink-2);margin:6px 10px 12px}
  .scroll{padding:19px 22px}
  .section-heading,footer{justify-content:space-between}
  .section-heading{margin-bottom:13px}
  section+section{margin-top:22px}
  h4{font:600 25px var(--font-display);margin:0;color:var(--h1)}
  h5{color:var(--accent);font:600 18px var(--font-display);margin:18px 0 8px}
  .options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
  .choice{padding:14px 12px;text-align:left;background:var(--bg-raised);color:var(--ink);border:1px solid var(--line);border-radius:var(--radius-sm);align-items:flex-start;gap:11px}
  .choice :global(svg){flex:none}
  .choice:hover,.choice:focus-visible{border-color:var(--accent);background:var(--bg-input)}
  strong{font:600 18px var(--font-display)}
  small{display:block;margin-top:4px;font:12px/1.4 var(--font-ui);color:var(--ink-2)}
  footer{border-top:1px solid var(--line-strong);color:var(--ink-2);font-size:13px;padding-block:10px}
  @media(max-width:710px){.catalogue{grid-template-columns:150px minmax(0,1fr)}.options{grid-template-columns:1fr}}
</style>
