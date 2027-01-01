<script lang="ts">
  import type {Snippet} from 'svelte';
  import Icon from './Icon.svelte';
  import type {sessionSections} from '../editor/sessionLayout';
  type Section=ReturnType<typeof sessionSections>[number];
  let {sections,current,select,move,side,listHidden,main,reference,add}:{listHidden:boolean;move?:(from:number,to:number)=>void;sections:Section[];current:number;select:(index:number)=>void;side:boolean;main:Snippet;reference?:Snippet;add?:(event:MouseEvent)=>void}=$props();
  let collapsed=$state(false),target=$state(-1);
  let nav:HTMLElement;
  $effect(()=>{
    void current;
    const active=nav?.querySelector<HTMLElement>('[aria-current]');
    if(side&&!listHidden&&active&&sections[current]){
      if(active.offsetTop<nav.scrollTop||active.offsetTop+active.offsetHeight>nav.scrollTop+nav.clientHeight)
        nav.scrollTop=active.offsetTop-nav.clientHeight/2;
    }
  });
  function drag(e:PointerEvent,index:number){
    if(!move||e.button!==0)return;
    const handle=e.currentTarget as HTMLElement;
    handle.setPointerCapture(e.pointerId);
    const start=e.clientY;
    handle.onpointermove=event=>{
      const y=event.clientY;
      if(Math.abs(start-y)<4)return;
      const item=handle.ownerDocument.elementFromPoint(event.clientX,y)?.closest<HTMLElement>('[data-scene]');
      target=item?Number(item.dataset.scene):-1;
    };
    handle.onpointerup=()=>{
      if(target>=0&&target!==index)move?.(index,target);
      target=-1;
    };
    handle.onlostpointercapture=()=>{target=-1};
  }
  const previous=$derived(sections[current-1]);
  const next=$derived(sections[current+1]);
  const scenes=$derived(sections.filter(section=>section.scene));
  const sceneNumber=$derived(scenes.indexOf(sections[current])+1);
</script>
<div class="session-view" class:side class:closed={side&&listHidden} class:has-reference={!!reference}>
  {#snippet addButton()}
    {#if add}<button class="btn small add-section" onclick={add}><Icon name="plus" size={14}/>Add section</button>{/if}
  {/snippet}
  <nav bind:this={nav} aria-label="Session sections">
    {#if side}
      {@render addButton()}
      {#each sections as section,index}
        {#if section.nested&&!sections[index-1]?.nested}
          <button class="group-label" aria-expanded={!collapsed} onclick={()=>collapsed=!collapsed}>{section.groupLabel??'Scenes'} <small>{sections.filter(s=>s.nested).length}</small><Icon name={collapsed?'chevron-right':'chevron-down'} size={14}/></button>
        {/if}
        {#if !section.nested||!collapsed||current===index}
          <button aria-label={section.title} data-scene={section.nested?index:undefined} class:drop={target===index} class:nested={section.nested} aria-current={current===index?'location':undefined} onclick={e=>{if(!(e.target as Element).closest('.grip'))select(index)}}>
            <span>{section.title}</span>
            {#if section.nested&&move}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <span class="grip" title="Drag to reorder scenes" onpointerdown={e=>drag(e,index)}>⠿</span>
            {/if}
          </button>
        {/if}
      {/each}
    {:else}
      <label class="section-select">
        <span>Go to section{#if sceneNumber}<small>Scene {sceneNumber} of {scenes.length}</small>{/if}</span>
        <select class="input" value={current} onchange={event=>select(Number(event.currentTarget.value))}>
          {#each sections as section,index}<option value={index}>{section.title}</option>{/each}
        </select>
      </label>
      {#if scenes.length}
        <div class="numbers">
          {#each scenes as scene,i}
            <button title={scene.title} aria-label={scene.title} aria-current={sceneNumber===i+1?'step':undefined} onclick={()=>select(sections.indexOf(scene))}>{i+1}</button>
          {/each}
        </div>
      {/if}
      <div class="steps">
        <button class="btn small" disabled={!previous} title={previous?.title} onclick={()=>select(current-1)}><Icon name="chevron-left" size={15}/>Previous</button>
        <button class="btn small" disabled={!next} title={next?.title} onclick={()=>select(current+1)}>Next<Icon name="chevron-right" size={15}/></button>
      </div>
      {@render addButton()}
    {/if}
  </nav>
  <div class="session-main">
    {@render main()}
    {#if side&&(previous||next)}
      <footer>
        {#if previous}<button onclick={()=>select(current-1)}><Icon name="chevron-left" size={14}/>{previous.title}</button>{/if}
        {#if next}<button onclick={()=>select(current+1)}>{next.title}<Icon name="chevron-right" size={14}/></button>{/if}
      </footer>
    {/if}
  </div>
  {#if reference}<aside aria-label="Session reference">{@render reference()}</aside>{/if}
</div>
<style>
  .session-view{display:grid;grid-template-columns:minmax(0,1fr);gap:0 26px;align-items:start}
  nav{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:8px 16px;padding-bottom:10px;border-bottom:1px solid var(--line)}
  .section-select{display:flex;flex-direction:column;gap:5px;flex:1;min-width:min(185px,100%);max-width:380px}
  .section-select span{font-size:12px;color:var(--ink-2);display:flex;justify-content:space-between;gap:6px}
  .section-select small{font:inherit}
  select{width:100%}
  .session-view:not(.side) nav{position:sticky;top:var(--bar-height);z-index:4;background:var(--bg-note);padding-top:6px}
  .numbers{display:flex;gap:4px;overflow:auto;max-width:100%}
  .numbers button{border:1px solid var(--line-strong);border-radius:50%;min-width:28px;height:28px}
  .numbers button[aria-current],.numbers button:hover{color:var(--accent);background:var(--accent-soft);border-color:var(--accent)}
  .group-label,.nested{display:flex;gap:7px;align-items:center}
  .group-label small{margin-left:auto}
  .grip{touch-action:none;cursor:grab;color:var(--ink-2);margin-left:auto;flex:none;padding:0 2px}
  @media(hover:hover){
    .nested:not(:hover,:focus-visible) .grip{opacity:0}
  }
  .drop{outline:1px solid var(--accent)}
  .steps{display:flex;gap:6px}
  .side nav .add-section{display:flex;gap:6px;align-items:center;color:var(--accent);margin-bottom:5px}
  .add-section{white-space:nowrap}
  .side{grid-template-columns:minmax(130px, min(22%,245px)) minmax(0,1fr)}
  .side nav{display:grid;grid-row:1;align-items:start;padding:5px 10px 5px 0;border:0;border-right:1px solid var(--line);gap:2px;position:sticky;top:calc(var(--bar-height) + 8px);max-height:70vh;overflow:auto;overscroll-behavior:contain}
  .side nav button{color:var(--ink-2);text-align:left;padding:8px 10px;border-left:2px solid transparent;overflow-wrap:anywhere}
  .group-label{font-weight:650;color:var(--ink-2);padding:8px 10px 3px;white-space:nowrap}
  .side nav button:hover,.side nav button[aria-current]{background:var(--accent-soft);color:var(--ink)}
  .side nav button.nested{padding-left:26px}
  .side nav button[aria-current]{border-color:var(--accent);font-weight:600}
  .has-reference{grid-template-columns:minmax(0,1fr) minmax(220px,29%)}
  .has-reference nav,.has-reference .session-main{grid-column:1}
  aside{grid-column:2;grid-row:1/span 2;border-left:1px solid var(--line);padding-left:18px;position:sticky;top:calc(var(--bar-height) + 8px);max-height:70vh;overflow:auto;overscroll-behavior:contain}
  .session-main{min-width:0}
  .side.closed{grid-template-columns:minmax(0,1fr)}
  .side.closed nav{display:none}
  footer{border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:12px;padding:10px 0}
  footer button{display:flex;align-items:center;gap:4px;text-align:left;color:var(--accent)}
  footer button:last-child{margin-left:auto}
  @container(max-width:700px){
    .has-reference{grid-template-columns:minmax(0,1fr)}
    aside{grid-column:1;grid-row:auto;position:static;border:0;border-top:1px solid var(--line);padding:12px 0 0;margin-top:8px;max-height:unset}
  }
  @container(max-width:480px){
    .side{grid-template-columns:minmax(0,1fr)}
    .side nav{position:static;border-right:0;border-bottom:1px solid var(--line);display:flex;flex-wrap:nowrap;overflow:auto}
    .side nav button,.side nav button.nested{white-space:nowrap;padding:7px 8px}
  }
</style>
