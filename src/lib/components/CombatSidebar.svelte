<script lang="ts">
  import Icon from './Icon.svelte';
  import {tick} from 'svelte';
  import WindowPane from './WindowPane.svelte';
  import ToolOptions from '../settings/ToolOptions.svelte';
  import {moduleForTool} from '../modules/core';
  import ToolPanel from './ToolPanel.svelte';
  import ResizeHandle from './ResizeHandle.svelte';
  import {detached,panes} from '../panes.svelte';
  import {optionsItem,showMenu,type MenuItem} from '../contextmenu.svelte';
  import {wideTool,workspace,active,dismiss,dock,pinTab,placeTool,sidebarOrder,sidebarTools,type Tool} from '../toolkit.svelte';
  import {grab,markerIn,tabDrag} from '../tabDrag.svelte';
  import {opposite,type Slot} from '../dockLayout';

  let {hosts=$bindable()}:{hosts:Record<string,HTMLElement|undefined>}=$props();
  let frame:HTMLElement;
  $effect(()=>{
    active('top');active('bottom');
    void tick().then(()=>{
      for(const tab of frame?.querySelectorAll<HTMLElement>('.tab[aria-pressed=true]')??[]){
        const nav=tab.parentElement!;
        if(tab.offsetLeft<nav.scrollLeft)nav.scrollLeft=tab.offsetLeft;
        else if(tab.offsetLeft+tab.offsetWidth>nav.scrollLeft+nav.clientWidth)nav.scrollLeft=tab.offsetLeft+tab.offsetWidth-nav.clientWidth;
      }
    });
  });
  let height=$state(0);
  let split=$state(Number(localStorage.getItem('gm-combat-divider'))||50);
  const paired=$derived(!!active('top')&&!!active('bottom'));
  const min=$derived(Math.min(45,Math.ceil(18000/Math.max(height,1))));
  const ratio=$derived(Math.min(100-min,Math.max(min,split)));
  const slots=['top','bottom'] as const;
  const label=(tool:Tool)=>tool.name==='Creatures'?'Creature Pane':tool.name;
  const opened=$derived(sidebarTools().filter(t=>dock.tabs.some(tab=>tab.name===t.name)));
  $effect(()=>{localStorage.setItem('gm-sidebar-hidden',String(dock.hidden))});
  /** The half a dragged tool would land in. */
  const landing=$derived(tabDrag.item&&!tabDrag.target.bar&&(tabDrag.target.to==='top'||tabDrag.target.to==='bottom')?tabDrag.target.to:null);
  function resize(value:number){
    split=value;
    localStorage.setItem('gm-combat-divider',String(value));
  }
  function choose(e:MouseEvent,slot:Slot){
    showMenu(e,sidebarTools().map(tool=>({
      label:label(tool),icon:tool.icon,disabled:!!detached[tool.name],
      hint:dock.tabs.find(t=>t.name===tool.name)?.slot,
      run:()=>placeTool(tool,slot)
    })));
  }
  /** Everything a tab can do except pinning, which stays on the bar. */
  function tabMenu(e:MouseEvent,tool:Tool,slot:Slot){
    const other=opposite(slot);
    const items:MenuItem[]=[
      {head:label(tool),icon:tool.icon},
      {label:'Move to '+other,icon:slot==='top'?'arrow-down':'arrow-up',run:()=>placeTool(tool,other)},
      {label:'Open in its own window',icon:'popout',run:()=>panes.get(tool.name)?.toggle()}
    ];
    if(wideTool(tool))items.push({label:'Open as a page',icon:'columns-2',run:()=>workspace(tool)});
    items.push(...optionsItem(tool.name));
    items.push({sep:true},{label:'Add a tool here',icon:'plus',run:()=>choose(e,slot)});
    if(!paired)items.push({label:'Add a tool '+(other==='top'?'above':'below'),icon:'rows-2',run:()=>choose(e,other)});
    items.push({sep:true},{label:'Close '+label(tool),icon:'x',run:()=>dismiss(tool.name)});
    showMenu(e,items);
  }
</script>
<aside bind:this={frame} aria-label="Right sidebar" bind:clientHeight={height} class:paired style:--split={ratio+'%'}>
  {#each slots as slot}
    {@const tab=active(slot)}
    {@const current=opened.find(t=>t.name===tab?.name)}
    {#if current&&tab}
      <section class:bottom={slot==='bottom'} class:landing={paired&&landing===slot} aria-label={slot+' tools'}>
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <header oncontextmenu={e=>tabMenu(e,current,slot)}>
          <nav aria-label={slot+' tabs'} data-tab-bar={slot} class:at-end={markerIn(slot)===''}>
            {#each sidebarOrder().filter(t=>!detached[t.name]&&dock.tabs.some(v=>v.slot===slot&&v.name===t.name)) as tool (tool.name)}
              {@const pinned=dock.tabs.find(v=>v.name===tool.name)?.pinned}
              <button class="tab" data-tab={tool.name} class:target={markerIn(slot)===tool.name} onpointerdown={e=>grab(e,{tool,title:label(tool),icon:tool.icon})} aria-label={label(tool)} title={label(tool)+(pinned?' · Pinned':'')+' · Drag to move, or right-click for more'} aria-pressed={current===tool}
                onclick={()=>placeTool(tool,slot)} oncontextmenu={e=>tabMenu(e,tool,slot)}>
                <Icon name={tool.icon} size={15}/>
                {#if current===tool}<span>{label(tool)}</span>{:else if pinned}<Icon name="pin" size={10}/>{/if}
              </button>
            {/each}
          </nav>
          <ToolOptions module={moduleForTool(current.name)} small/>
          <button title={(tab.pinned?'Unpin ':'Pin ')+label(current)} aria-pressed={tab.pinned} onclick={()=>pinTab(tab.name)}><Icon name="pin" size={14}/></button>
        </header>
        {#if slot==='top'&&paired}
          <ResizeHandle edge="bottom" label="Resize sidebar panes" value={ratio} {min} max={100-min}
            scale={100/Math.max(height,1)} change={resize} reset={()=>resize(50)}/>
        {/if}
      </section>
    {/if}
  {/each}
  {#if landing&&!paired}<div class="half" class:lower={landing==='bottom'}></div>{/if}
  <!-- Keep each tool mounted once so switching tabs, moving and detaching preserve draft input. -->
  {#each opened as tool (tool.name)}
    <div bind:this={hosts[tool.name]} class="content" class:bottom={active('bottom')?.name===tool.name}
      hidden={active('top')?.name!==tool.name&&active('bottom')?.name!==tool.name}>
      {#if !wideTool(tool)}
      <WindowPane id={tool.name} title={label(tool)} onreturn={()=>placeTool(tool)}>
        <ToolPanel {tool} close={()=>dismiss(tool.name)}/>
      </WindowPane>
      {/if}
    </div>
  {/each}
</aside>

<style>
  aside{position:relative;height:100%;overflow:hidden;container-type:inline-size;--bar:39px}
  section,.content{position:absolute;inset:0;min-height:0}
  section{pointer-events:none}
  section :global([role=separator]),header{pointer-events:auto}
  .paired section:not(.bottom),.paired .content:not(.bottom){bottom:calc(100% - var(--split))}
  .paired .bottom{top:var(--split)}
  .landing,.half{z-index:4}
  .landing::after,.half::after{content:'';position:absolute;inset:5px;border:2px solid var(--accent);border-radius:var(--radius);background:color-mix(in srgb,var(--accent) 13%,transparent);pointer-events:none}
  @media(prefers-reduced-motion:no-preference){
    .landing::after,.half::after{animation:arrive .13s ease-out}
    .half{transition:inset .13s ease-out}
    @keyframes arrive{from{opacity:0;transform:scale(.97)}}
  }
  .half{position:absolute;inset:0 0 50%;pointer-events:none}
  .half.lower{inset:50% 0 0}
  header button.tab.target{box-shadow:inset 3px 0 var(--accent);background:var(--accent-soft)}
  nav.at-end{box-shadow:inset -2px 0 var(--accent)}
  .content{margin-top:var(--bar)}
  header,nav,header button{display:flex;align-items:center}
  header{height:var(--bar);padding:0 8px;gap:2px;background:var(--bg-embed);border-block:1px solid var(--line)}
  nav{position:relative;flex:1;min-width:0;height:100%;overflow-x:auto;scrollbar-width:thin}
  header button{height:27px;min-width:26px;justify-content:center;gap:5px;color:var(--ink-2);border-radius:var(--radius-sm)}
  header button:hover,header button[aria-pressed=true]{color:var(--accent);background:var(--bg-raised)}
  header button.tab{flex-shrink:0;padding:0 9px;height:100%;border-radius:0;font:600 13px var(--font-ui)}
  .tab[aria-pressed=true]{box-shadow:inset 0 -2px var(--accent)}
  @container(max-width:385px){header{padding:0 3px;gap:0}header button{min-width:24px}.tab span{font-size:12px}}
</style>
