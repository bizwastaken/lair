<script lang="ts">
  // Customise sidebar: rename, reorder, hide, add and group the note categories.
  import {onDestroy,tick,untrack} from 'svelte';
  import {app} from '../store.svelte';
  import {aboutCategory,hideGroup,isHidden,missingTypes,nameFixed,placeCategory,removeGroup,SETS,stepCategory,stepGroup,wearsSet,type Category} from '../categories';
  import {categoryEdits as edits} from '../categoryEdits.svelte';
  import {isPartyMember} from '../noteFolders';
  import Icon,{TYPE_ICONS} from './Icon.svelte';

  let {category}:{category?:string}=$props();
  let open=$state(untrack(()=>category??''));
  let asking=$state('');
  let dest=$state('');
  let drag=$state('');
  let over=$state('');
  let root:HTMLElement;

  const counts=$derived.by(()=>{
    const n=new Map<string,number>();
    for(const p of app.pages){
      const cat=app.categoryById.get(p.type_id);
      const id=cat?.key==='character'&&isPartyMember(p.subtype)&&app.categoryById.has('_party')?'_party':p.type_id;
      n.set(id,(n.get(id)??0)+1);
    }
    return n;
  });
  const notes=(cat:Category)=>counts.get(cat.id)??0;
  const say=(n:number)=>n+(n===1?' note':' notes');
  const hidden=(cat:Category)=>isHidden(cat,app.kind,notes(cat));
  const current=$derived(SETS.find(s=>wearsSet(s,app.types,app.settings.sidebarV1,app.kind,notes))?.id);
  const lost=$derived(missingTypes(app.types));
  const places=$derived([...app.categoryById.values()].filter(c=>!c.party));

  $effect(()=>{
    const id=category;
    if(id)untrack(()=>{open=id;void tick().then(()=>root?.querySelector('[data-category="'+CSS.escape(id)+'"]')?.scrollIntoView({block:'nearest'}))});
  });

  // A name is saved when its box is left. Closing the page counts as leaving it.
  let typing:null|{box:HTMLInputElement;save:(value:string)=>void;old:string}=null;
  function leave(){
    if(!typing)return;
    const {box,save,old}=typing,value=box.value.trim().slice(0,60);
    typing=null;
    if(!value)box.value=old;
    else if(value!==old)save(value);
  }
  const editing=(old:string,save:(value:string)=>void)=>({
    onfocus:(e:FocusEvent)=>{leave();typing={box:e.currentTarget as HTMLInputElement,save,old}},
    onblur:leave,
    onkeydown:(e:KeyboardEvent)=>{
      const box=e.currentTarget as HTMLInputElement;
      if(e.key==='Enter')box.blur();
      if(e.key==='Escape'){e.stopPropagation();box.value=old;box.blur()}
    },
  });
  onDestroy(leave);

  function toggle(id:string){open=open===id?'':id;asking=''}
  async function add(group:string){
    const id=await edits.add(group);
    if(!id)return;
    open=id;asking='';
    await tick();
    const box=root?.querySelector<HTMLInputElement>('[data-category="'+CSS.escape(id)+'"] .title');
    box?.focus();box?.select();
  }
  async function addGroup(){
    const id=crypto.randomUUID();
    await edits.layout(l=>({...l,groups:[...l.groups,{id,name:'New group',cats:[]}]}));
    await tick();
    const box=root?.querySelector<HTMLInputElement>('[data-group="'+id+'"] .group-name');
    box?.focus();box?.select();
  }
  function ask(cat:Category){
    if(!notes(cat))return void edits.remove(cat);
    dest=places.find(c=>c.id!==cat.id&&c.key==='lore')?.id??places.find(c=>c.id!==cat.id)?.id??'';
    asking=cat.id;
  }
  function drop(e:DragEvent,group:string,before?:string){
    if(!drag)return;
    e.preventDefault();e.stopPropagation();
    const id=drag;
    drag=over='';
    if(id!==before)void edits.layout(l=>placeCategory(l,id,group,before));
  }
</script>

<div class="screen fade-in" bind:this={root}>
  <header>
    <div><h1>Customise sidebar</h1><p>Changes show in the sidebar straight away. Your notes are never deleted from here.</p></div>
    <div class="actions">
      <button class="btn" disabled={!edits.canUndo} onclick={()=>edits.undo()}><Icon name="undo-2" size={14}/>Undo</button>
      <button class="btn primary" onclick={()=>app.history.length?app.back():app.go({name:'home'})}>Done</button>
    </div>
  </header>
  <div class="sets" role="group" aria-label="Ready-made sets">
    <b>Start from</b>
    {#each SETS as s (s.id)}<button class="btn" class:primary={current===s.id} aria-pressed={current===s.id} title={s.text} onclick={()=>{if(current!==s.id)void edits.wear(s)}}>{s.name}</button>{/each}
  </div>

  {#each app.categories as g,i (g.id)}
    <section aria-label={g.name} data-group={g.id} class:into={over===g.id} ondragover={e=>{if(drag){e.preventDefault();over=g.id}}} ondrop={e=>drop(e,g.id)}>
      <div class="group">
        {#key g.name}<input class="group-name" aria-label="Group name" value={g.name} maxlength="60" {...editing(g.name,name=>void edits.layout(l=>({...l,groups:l.groups.map(x=>x.id===g.id?{...x,name}:x)})))}/>{/key}
        <button class="btn icon ghost" disabled={!i} title="Move group up" aria-label={'Move '+g.name+' up'} onclick={()=>edits.layout(l=>stepGroup(l,g.id,-1))}><Icon name="arrow-up" size={15}/></button>
        <button class="btn icon ghost" disabled={i===app.categories.length-1} title="Move group down" aria-label={'Move '+g.name+' down'} onclick={()=>edits.layout(l=>stepGroup(l,g.id,1))}><Icon name="arrow-down" size={15}/></button>
        {#if g.cats.length}
          {@const none=g.cats.every(hidden)}
          <button class="btn ghost" aria-label={(none?'Show all of ':'Hide all of ')+g.name} onclick={()=>edits.layout(l=>hideGroup(l,g,!none))}>{none?'Show group':'Hide group'}</button>
        {/if}
        {#if app.categories.length>1}<button class="btn ghost" title="Its categories move to the next group" onclick={()=>edits.layout(l=>removeGroup(l,g.id))}>Remove group</button>{/if}
      </div>
      {#each g.cats as c (c.id)}
        {@const off=hidden(c)}
        {@const more=open===c.id}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="category" data-category={c.id} class:before={over===c.id&&drag!==c.id} class:lifted={drag===c.id}
          ondragover={e=>{if(drag){e.preventDefault();e.stopPropagation();over=c.id}}} ondrop={e=>drop(e,g.id,c.id)}>
          <div class="row">
            <span class="grip" title="Drag to move" draggable="true" ondragstart={e=>{drag=c.id;e.dataTransfer?.setData('text/plain',c.name);if(e.dataTransfer)e.dataTransfer.effectAllowed='move'}} ondragend={()=>drag=over=''}><Icon name="grip-vertical" size={15}/></span>
            <button class="btn icon" title="Change icon" aria-label={'Change icon for '+c.name} onclick={()=>toggle(c.id)}><Icon name={c.icon} size={16}/></button>
            {#key c.name}<input class="title" class:off aria-label="Category name" value={c.name} maxlength="60" {...editing(c.name,name=>void edits.rename(c,name))}/>{/key}
            <span class="count">{off?'Hidden, ':''}{say(notes(c))}</span>
            <button class="btn icon ghost" disabled={!i&&g.cats[0]===c} title="Move up" aria-label={'Move '+c.name+' up'} onclick={()=>edits.layout(l=>stepCategory(l,c.id,-1))}><Icon name="arrow-up" size={15}/></button>
            <button class="btn icon ghost" disabled={i===app.categories.length-1&&g.cats.at(-1)===c} title="Move down" aria-label={'Move '+c.name+' down'} onclick={()=>edits.layout(l=>stepCategory(l,c.id,1))}><Icon name="arrow-down" size={15}/></button>
            <button class="btn show" aria-label={(off?'Show ':'Hide ')+c.name} onclick={()=>edits.hide(c,!off)}>{off?'Show':'Hide'}</button>
            <button class="btn" class:primary={more} aria-expanded={more} aria-label={'Options for '+c.name} onclick={()=>toggle(c.id)}>Options</button>
          </div>
          {#if more}
            <div class="more">
              <div class="icons" role="group" aria-label="Icon">
                {#each TYPE_ICONS as name}<button class="btn icon" class:primary={c.icon===name} aria-pressed={c.icon===name} aria-label={name.replaceAll('-',' ')} onclick={()=>{if(c.icon!==name)void edits.icon(c,name)}}><Icon {name} size={16}/></button>{/each}
              </div>
              {#if !nameFixed(c)}
                <label>One of these is called {#key c.one}<input class="input" value={c.one} maxlength="60" {...editing(c.one,one=>void edits.renameOne(c,one))}/>{/key}</label>
              {/if}
              <p>{aboutCategory(c)}</p>
              {#if !c.party}<button class="link" onclick={()=>app.go({name:'settings',tab:'types'})}>Change its properties and page template in Settings</button>{/if}
              {#if !c.builtIn}
                {#if asking===c.id&&notes(c)}
                  <div class="ask">
                    <label><b>Move its {say(notes(c))} to</b>
                      <select class="input" bind:value={dest}>{#each places.filter(p=>p.id!==c.id) as p (p.id)}<option value={p.id}>{p.name}</option>{/each}</select></label>
                    <div><button class="btn primary" disabled={!dest||edits.busy} onclick={()=>edits.remove(c,dest)}>Move notes and remove</button>
                      <button class="btn" onclick={()=>asking=''}>Keep category</button></div>
                  </div>
                {:else}<button class="btn danger" onclick={()=>ask(c)}><Icon name="trash-2" size={14}/>Remove category</button>{/if}
              {/if}
            </div>
          {/if}
        </div>
      {/each}
      <button class="add" onclick={()=>add(g.id)}><Icon name="plus" size={14}/>Add category</button>
    </section>
  {/each}
  <div class="foot">
    <button class="btn" onclick={addGroup}><Icon name="plus" size={14}/>Add group</button>
    {#each lost as t (t.id)}<button class="btn" onclick={()=>edits.bringBack(t.id)}><Icon name={t.icon} size={14}/>Bring back {t.plural}</button>{/each}
  </div>
</div>

<style>
  .screen{max-width:940px;margin:0 auto;padding:44px 40px 60px;display:flex;flex-direction:column;gap:20px;container-type:inline-size}
  header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:12px}
  h1{margin:0;font:600 34px/1.1 var(--font-display);color:var(--h1)}
  p{margin:0;font-size:13px;line-height:1.5;color:var(--ink-2);max-width:68ch}
  header p{margin-top:7px;font-size:14px}
  .actions,.sets,.foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
  .sets b{margin-right:4px;font-size:14px}
  section{border:1px solid var(--line-strong);border-radius:var(--radius);background:var(--bg-raised)}
  section.into{border-color:var(--accent)}
  .group{display:flex;align-items:center;gap:4px;padding:8px 10px}
  .group-name,.title{flex:1;min-width:0;height:34px;padding:0 9px;border:1px solid transparent;border-radius:var(--radius-sm);background:none;color:var(--ink);text-overflow:ellipsis}
  .group-name{font:600 20px var(--font-display);color:var(--h2)}
  .title{font-size:14px;font-weight:550}
  .title.off{color:var(--ink-2)}
  .group-name:hover,.title:hover{border-color:var(--line-strong)}
  .group-name:focus,.title:focus{border-color:var(--accent);background:var(--bg-input);outline:0}
  .category{border-top:1px solid var(--line)}
  .category.before{box-shadow:inset 0 2px var(--accent)}
  .lifted{opacity:.45}
  .row{display:flex;align-items:center;gap:7px;padding:6px 10px}
  .row :global(.btn.icon:not(.ghost) svg){color:var(--accent)}
  .grip{display:grid;place-items:center;width:20px;height:32px;cursor:grab;color:var(--ink-3)}
  .count{flex:none;font-size:12.5px;color:var(--ink-2)}
  .show{width:64px;padding:0}
  .more{display:flex;flex-direction:column;align-items:flex-start;gap:13px;padding:8px 14px 16px 37px}
  .icons{display:flex;flex-wrap:wrap;gap:5px}
  label{display:flex;flex-wrap:wrap;align-items:center;gap:10px;font-size:14px}
  label .input{width:190px}
  .link{padding:0;font-size:13px;color:var(--link);text-decoration:underline;text-underline-offset:3px}
  .ask{display:flex;flex-direction:column;gap:11px;padding:12px 14px;border:1px solid var(--accent);border-radius:var(--radius);background:var(--bg-note)}
  .ask div{display:flex;flex-wrap:wrap;gap:8px}
  .add{display:flex;align-items:center;gap:7px;width:100%;padding:11px 14px;border-top:1px solid var(--line);font-size:13.5px;font-weight:600;color:var(--accent)}
  .add:hover{background:color-mix(in srgb,var(--ink) 4%,transparent)}
  @container(max-width:520px){.row{flex-wrap:wrap}.title{flex:1 1 60%}}
</style>
