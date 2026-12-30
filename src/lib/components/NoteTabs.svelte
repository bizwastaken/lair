<script lang="ts">
  import {tick} from 'svelte';
  import {app} from '../store.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import type {Pane} from '../noteTabs';
  import {grab,markerIn} from '../tabDrag.svelte';
  import {panes} from '../panes.svelte';
  import {preparationTabs,toolkit,showTool,closeTool,placeTool,sidekickPage,type Tool} from '../toolkit.svelte';
  import Icon from './Icon.svelte';

  let {pane,includeSide=false}:{pane:Pane;includeSide?:boolean}=$props();
  const ids=$derived(includeSide?[...app.tabs.main,...app.tabs.side]:app.tabs[pane]);
  const workspaces=$derived(pane==='main'?preparationTabs():[]);
  const activeTool=$derived(pane==='main'?toolkit.current?.name:undefined);
  const current=$derived(pane==='main'?(activeTool?null:app.tabs.active):app.split);
  const destination=$derived(pane==='main'?'side':'main');
  let strip:HTMLDivElement;
  const marker=$derived(markerIn(pane));
  let stripWidth=$state(0);

  $effect(()=>{
    void current;
    void activeTool;
    void workspaces.length;
    void ids.length;
    void stripWidth;
    if(current)void app.pageById.get(current)?.title;
    void tick().then(()=>{
      const tab=strip?.querySelector<HTMLElement>('.active');
      if(!tab)return;
      const view=strip.getBoundingClientRect(),box=tab.getBoundingClientRect();
      if(box.left<view.left)strip.scrollLeft+=box.left-view.left;
      else if(box.right>view.right)strip.scrollLeft+=box.right-view.right;
    });
  });
  function focus(id:string){
    if(pane==='main')app.go({name:'page',id});
    else app.openSplit(id);
  }
  function toolOptions(e:MouseEvent,tool:Tool){
    showMenu(e,[
      {head:tool.name,icon:tool.icon},
      ...(tool===sidekickPage?[]:[{label:'Move to right sidebar',icon:'panel-right',run:()=>placeTool(tool,'top')}]),
      {label:'Open in its own window',icon:'popout',run:()=>panes.get(tool.name)?.toggle()},
      {sep:true},
      {label:'Close tab',icon:'x',run:()=>closeTool(tool)}
    ]);
  }
  function options(e:MouseEvent,id:string){
    const pinned=app.tabs.locked.includes(id),p=app.pageById.get(id);
    showMenu(e,[
      {head:p?.title,icon:app.typeById.get(p?.type_id??'')?.icon},
      {label:pinned?'Unpin tab':'Pin tab',icon:'pin',run:()=>app.pinTab(id)},
      {label:pane==='main'?'Move to right pane':'Move to main pane',icon:'columns-2',run:()=>app.moveTab(id,destination)},
      {label:'Open in its own window',icon:'popout',run:()=>app.popNote(id)},
      ...(app.lockedTabs.has(id)?[]:[{label:'Rename',icon:'pencil',run:()=>app.renameNote(id)}]),
      {sep:true},
      {label:'Close tab',icon:'x',disabled:pinned,run:()=>app.closeTab(id)},
      {label:'Close other tabs',icon:'layers',disabled:ids.length<2,run:()=>{
        for(const other of [...ids])if(other!==id&&!app.tabs.locked.includes(other))app.closeTab(other);
      }},
      {label:'Reopen closed tab',icon:'rotate-ccw',hint:'Ctrl Shift T',disabled:!app.tabs.closed.length,run:()=>app.reopenTab()}
    ]);
  }
</script>

<nav aria-label={pane==='main'?'Open notes':'Notes beside'} class="rail">
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="strip" bind:this={strip} bind:clientWidth={stripWidth} class:atEnd={marker===''} data-tab-bar={pane}
    onwheel={e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&strip.scrollWidth>strip.clientWidth){e.preventDefault();strip.scrollLeft+=e.deltaY}}}>
    {#if !ids.length&&!workspaces.length}<span class="empty">Drop a note tab here</span>{/if}
    {#each ids as id (id)}
      {@const p=app.pageById.get(id)}
      {@const pinned=app.tabs.locked.includes(id)}
      {#if p}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="note" data-tab={id} class:active={current===id} class:target={marker===id}
          oncontextmenu={e=>options(e,id)}
          onmousedown={e=>{if(e.button===1)e.preventDefault()}}
          onauxclick={e=>{if(e.button===1){e.preventDefault();app.closeTab(id)}}}>
          <button class="pick" aria-current={current===id?'page':undefined} title={p.title}
            onpointerdown={e=>grab(e,{note:id,title:p.title,icon:app.typeById.get(p.type_id)?.icon??'file-text'})}
            onclick={()=>focus(id)}>
            <Icon name={app.typeById.get(p.type_id)?.icon??'file-text'} size={14}/>
            <span>{p.title}</span>
          </button>
          <button class="end" aria-label={(pinned?'Unpin tab ':'Close tab ')+p.title}
            title={pinned?'Unpin tab':'Close tab'} onclick={()=>pinned?app.pinTab(id):app.closeTab(id)}>
            <Icon name={pinned?'pin':'x'} size={13}/>
          </button>
        </div>
      {/if}
    {/each}
    {#each workspaces as tool (tool.name)}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="note" data-tab={tool.name} class:active={activeTool===tool.name} class:target={marker===tool.name} oncontextmenu={e=>toolOptions(e,tool)}>
        <button class="pick" aria-current={activeTool===tool.name?'page':undefined}
          title={tool.name} onpointerdown={e=>grab(e,{tool,title:tool.name,icon:tool.icon})} onclick={()=>showTool(tool.name)}>
          <Icon name={tool.icon} size={14}/><span>{tool.name}</span>
        </button>
        <button class="end" aria-label={'Close tab '+tool.name} title="Close tab" onclick={()=>closeTool(tool)}>
          <Icon name="x" size={13}/>
        </button>
      </div>
    {/each}
  </div>
  {#if pane==='main'}
    <button class="add" title="Find or create a note (Ctrl + K)" onclick={()=>app.paletteOpen=true}><Icon name="plus" size={16}/></button>
  {/if}
  <button class="add" title="Tab list" onclick={e=>showMenu(e,[
    {label:'Reopen closed tab',icon:'rotate-ccw',disabled:!app.tabs.closed.length,run:()=>app.reopenTab()},
    {sep:true},
    ...workspaces.map(tool=>({label:tool.name,icon:tool.icon,on:activeTool===tool.name,run:()=>showTool(tool.name)})),
    ...ids.map(id=>({label:app.pageById.get(id)?.title,icon:app.typeById.get(app.pageById.get(id)?.type_id??'')?.icon,on:id===current,run:()=>focus(id)}))
  ])}><Icon name="chevron-down" size={15}/></button>
</nav>

<style>
  .rail,.strip,.note,.pick,.end,.add{display:flex;align-items:center;min-width:0}
  .rail{height:36px;background:var(--bg-embed);border-bottom:1px solid var(--line);color:var(--ink-2);font:500 12.5px var(--font-ui)}
  .empty{padding-inline:16px;font-size:12px;color:var(--ink-3)}
  .strip{height:100%;flex:1;overflow-x:auto;scrollbar-width:none}
  .note{height:100%;flex:none;border-right:1px solid var(--line);padding-right:5px}
  .note:hover,.add:hover,.end:hover{background:var(--bg-raised);color:var(--accent)}
  .note.active{background:var(--bg-note);box-shadow:inset 0 2px var(--accent);color:var(--accent)}
  .note.target{border-left:2px solid var(--accent)}
  .strip.atEnd{border-right:2px solid var(--accent)}
  .pick{height:100%;gap:7px;padding:0 8px 0 13px;max-width:195px}
  .pick span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .pick :global(svg){flex:none}
  .end,.add{width:23px;height:23px;flex:none;justify-content:center;border-radius:var(--radius-sm)}
  .add{margin:0 4px}
</style>
