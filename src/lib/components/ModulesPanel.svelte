<script lang="ts">
  // The Modules button at the foot of the notes sidebar, and the glass panel that slides out of it.
  // It opens modules as cards, and turns over to a list that switches them on and off.
  // Built to hold many more than the few that come with Gamemaster: search, pins and headings.
  import {app} from '../store.svelte';
  import {isOpen,moduleTools,toolOn,tools,wideTool,type Tool} from '../toolkit.svelte';
  import {CORE_MODULES,moduleForTool,type CoreModule} from '../modules/core';
  import {switchModule} from '../modules/switch';
  import Switch from '../settings/Switch.svelte';
  import {community} from '../modules/community.svelte';
  import {hinted,shortcut} from '../shortcuts.svelte';
  import {showMenu,toolMenu} from '../contextmenu.svelte';
  import Icon from './Icon.svelte';
  let {pick}:{pick:(name:Tool['name'])=>void}=$props();
  interface Entry {tool:Tool;name:string;text:string;group:string}
  const names:Partial<Record<Tool['name'],string>>={'Encounter Builder':'Encounters','Statblock Builder':'Statblocks',Creatures:'Creature Pane',Rules:'Rules Glossary'};
  const GROUPS=['Core','At the table','Preparation','World','Reference','Added by you'];
  /** The two ways a module can work, the same for built-in and added ones. */
  const kindOf=(m:CoreModule)=>m.views||tools.some(t=>m.tools?.includes(t.name)&&wideTool(t))?'Page':m.tools?'Tool':'';
  const groupOf=(m:CoreModule)=>m.core?'Core':m.group==='Table'?'At the table':m.group;
  const PINS='modulePinsV1';
  const all=$derived<Entry[]>([
    ...tools.filter(t=>toolOn(t.name)).map(tool=>{const m=moduleForTool(tool.name)!;return {tool,name:names[tool.name]??tool.name,text:m.text,group:groupOf(m)}}),
    ...moduleTools.map(tool=>({tool,name:tool.name,text:community.installed.find(m=>m.manifest?.id===tool.module)?.manifest?.description??'',group:'Added by you'}))
  ]);
  const pins=$derived((app.settings[PINS] as string[]|undefined)??[]);
  let find=$state(''),open=$state(false);
  let trigger:HTMLButtonElement,panel:HTMLDivElement;
  let search=$state<HTMLInputElement>();
  const wanted=$derived(find.trim().toLowerCase());
  const found=$derived(all.filter(e=>(e.name+' '+e.tool.name+' '+e.text).toLowerCase().includes(wanted)));
  const sections=$derived([
    {title:'Pinned',list:found.filter(e=>pins.includes(e.tool.name))},
    ...GROUPS.map(title=>({title,list:found.filter(e=>e.group===title&&!pins.includes(e.tool.name))}))
  ].filter(s=>s.list.length));

  // The list, after Foundry's Manage Modules: everything there is, with tags and a filter for what is on.
  let managing=$state(false),show=$state<'all'|'on'|'off'>('all');
  const rows=$derived([
    ...CORE_MODULES.map(m=>({id:m.id,name:m.name,icon:m.icon,text:m.text,on:app.moduleOn(m.id),locked:!!m.core,options:m.options?'core:'+m.id:'',
      tags:[kindOf(m),m.core??'',m.usedBy?'Used by '+m.usedBy:''].filter(Boolean),group:groupOf(m),
      change:(on:boolean)=>void switchModule(m,on)})),
    ...community.installed.flatMap(m=>m.manifest?[{id:'added:'+m.folder,name:m.manifest.name,icon:m.manifest.icon,text:m.manifest.description,on:community.enabled&&community.isOn(m),locked:false,
      options:m.manifest.settings.length?'community:'+m.manifest.id:'',tags:[m.manifest.opens==='page'?'Page':'Tool','v'+m.manifest.version,m.manifest.author].filter(Boolean),group:'Added by you',
      // Switching one on lists what it may see first, and that is asked in Settings.
      change:(on:boolean)=>on?settings('community'):community.setOn(m,false)}]:[])
  ]);
  const matching=$derived(rows.filter(r=>(r.name+' '+r.text+' '+r.group+' '+r.tags.join(' ')).toLowerCase().includes(wanted)));
  const listed=$derived(matching.filter(r=>show==='all'||r.on===(show==='on')));
  const groups=$derived(GROUPS.map(title=>({title,list:listed.filter(r=>r.group===title)})).filter(g=>g.list.length));
  function turn(to:boolean){managing=to;find='';show='all';search?.focus({preventScroll:true})}
  const using=$derived(all.some(e=>wideTool(e.tool)&&isOpen(e.tool.name)));

  /** Sit against the sidebar's edge, or over it when the window has no room beside it. */
  function place(){
    const view=panel.ownerDocument.defaultView!,edge=trigger.closest('.sidebar')!.getBoundingClientRect().right+8;
    const beside=view.innerWidth-edge-8>=330;
    panel.style.left=(beside?edge:8)+'px';
    panel.style.maxWidth=view.innerWidth-(beside?edge:8)-8+'px';
  }
  function toggled(e:ToggleEvent){
    open=e.newState==='open';
    if(open)search?.focus({preventScroll:true});
  }
  const close=()=>panel.hidePopover();
  function choose(e:Entry){close();pick(e.tool.name)}
  function settings(tab:string){close();app.go({name:'settings',tab})}
  async function pin(e:Entry){
    const name=e.tool.name;
    try{await app.setSetting(PINS,pins.includes(name)?pins.filter(p=>p!==name):[...pins,name])}
    catch{app.notify('Could not save that pin.','error')}
  }
  function options(ev:MouseEvent,e:Entry){
    const pinned=pins.includes(e.tool.name);
    showMenu(ev,[...(e.tool.name==='Sidekick'?[{label:'Customise Sidekick',icon:'sliders-horizontal',run:()=>{close();pick('Customise Sidekick')}},{sep:true}]:[...toolMenu(e.tool,e.name),{sep:true}]),{label:pinned?'Unpin':'Pin to the top',icon:'pin',run:()=>pin(e)}]);
  }
  /** Arrow keys walk the grid as it is laid out. Enter in the search box opens the first match. */
  function keys(e:KeyboardEvent){
    const cards=[...panel.querySelectorAll<HTMLButtonElement>('.open')],here=panel.ownerDocument.activeElement;
    if(e.key==='Enter'&&here===search&&!managing&&wanted&&sections.length){e.preventDefault();choose(sections[0].list[0]);return}
    if(managing||!e.key.startsWith('Arrow')||here===search&&e.key!=='ArrowDown'||!cards.length)return;
    e.preventDefault();
    const i=cards.indexOf(here as HTMLButtonElement);
    if(i<0)return cards[0].focus();
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')return cards[i+(e.key==='ArrowLeft'?-1:1)]?.focus();
    const from=cards[i].getBoundingClientRect(),down=e.key==='ArrowDown';
    const far=(c:HTMLElement)=>{const r=c.getBoundingClientRect();return Math.abs(r.top-from.top)*4+Math.abs(r.left-from.left)};
    const next=cards.filter(c=>{const t=c.getBoundingClientRect().top;return down?t>from.top+4:t<from.top-4}).sort((a,b)=>far(a)-far(b))[0];
    if(next)next.focus();else if(!down)search?.focus();
  }
</script>
<svelte:window onresize={()=>open&&place()}/>
<div class="foot">
  <button class="trigger" class:chosen={using} class:open bind:this={trigger} popovertarget="modules-panel" aria-haspopup="dialog" aria-expanded={open}>
    <Icon name="puzzle" size={17}/>Modules<span class="turn"><Icon name="chevron-right" size={14}/></span>
  </button>
</div>
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="panel" id="modules-panel" popover="auto" role="dialog" tabindex="-1" aria-label="Modules" bind:this={panel}
  onbeforetoggle={e=>{if(e.newState==='open'){find='';managing=false;show='all';place()}}} ontoggle={toggled} onkeydown={keys}>
  <header>
    {#if managing}<button class="back" title="Back to your modules" aria-label="Back to your modules" onclick={()=>turn(false)}><Icon name="chevron-left" size={17}/></button>{/if}
    <h2>{managing?'Manage modules':'Modules'}</h2>
    <label><Icon name="search" size={14}/><input type="search" placeholder="Find a module" aria-label="Find a module" bind:value={find} bind:this={search}/></label>
  </header>
  {#if managing}
  <div class="show" role="group" aria-label="Show modules that are">
    {#each [['all','All',matching.length],['on','On',matching.filter(r=>r.on).length],['off','Off',matching.filter(r=>!r.on).length]] as const as [id,label,n] (id)}
      <button aria-pressed={show===id} onclick={()=>show=id}>{label}<span>{n}</span></button>
    {/each}
  </div>
  <div class="list rows">
    {#each groups as g (g.title)}
      <h3>{g.title}</h3>
      {#each g.list as r (r.id)}
        <div class="row" class:off={!r.on}>
          <span class="seal"><Icon name={r.icon} size={16}/></span>
          <div class="about"><b>{r.name}</b>{#each r.tags as t (t)}<i class:kind={t==='Tool'||t==='Page'} title={t==='Tool'?'Opens beside your page':t==='Page'?'Opens as a page of its own':undefined}>{t}</i>{/each}<small>{r.text}</small></div>
          {#if r.options&&r.on}<button class="cog" title={r.name+' options'} aria-label={r.name+' options'} onclick={()=>settings(r.options)}><Icon name="settings" size={15}/></button>{/if}
          {#if r.locked}<span class="locked"><Icon name="lock" size={12}/>Always on</span>
          {:else}<Switch on={r.on} label={r.name} change={r.change}/>{/if}
        </div>
      {/each}
    {:else}<p>{matching.length?'None are '+show+'.':'No module matches that.'}</p>{/each}
  </div>
  {:else}
  <div class="list">
    {#each sections as s (s.title)}
      {#if sections.length>1}<h3>{s.title}</h3>{/if}
      <div class="grid">
        {#each s.list as e (e.tool.name)}
          {@const pinned=pins.includes(e.tool.name)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="card" oncontextmenu={ev=>options(ev,e)} class:current={isOpen(e.tool.name)} style:--i={Math.min(all.indexOf(e),14)}>
            <button class="open" title={hinted(e.tool.name,'tool:'+e.tool.name)} aria-label={e.name} aria-current={isOpen(e.tool.name)?'true':undefined} onclick={()=>choose(e)}>
              <span class="seal"><Icon name={e.tool.icon} size={19}/></span>
              <b>{e.name}</b>
              <small>{e.text}</small>
              <span class="how">{#if app.prefs.shortcutHints&&e.tool.key}<kbd>{shortcut('tool:'+e.tool.name)}</kbd>{/if}
                {#if !wideTool(e.tool)&&e.tool.name!=='Sidekick'}<span title="Opens beside your page"><Icon name="panel-right" size={13}/></span>{/if}</span>
            </button>
            <button class="pin" class:on={pinned} aria-pressed={pinned} title={pinned?'Unpin':'Pin to the top'} aria-label={(pinned?'Unpin ':'Pin ')+e.name} onclick={()=>pin(e)}><Icon name="pin" size={13}/></button>
          </div>
        {/each}
      </div>
    {:else}
      <p>No module matches that.</p>
    {/each}
  </div>
  {/if}
  <footer>
    {#if managing}<button onclick={()=>turn(false)}><Icon name="chevron-left" size={14}/>Back to your modules</button>
    {:else}<button onclick={()=>turn(true)}><Icon name="toolbox" size={14}/>Switch on or off</button>{/if}
    <button onclick={()=>settings('community')}><Icon name="plus" size={14}/>Add a module</button>
  </footer>
</div>
<style>
  .foot{border-top:1px solid var(--line);padding:6px 0}
  .trigger{display:flex;align-items:center;gap:9px;width:100%;padding:9px;font-size:13.5px;font-weight:500;color:var(--ink-2);border-radius:var(--radius-sm);transition:background .15s}
  .trigger :global(svg){color:var(--nav-accent)}
  .trigger:hover,.trigger.open,.trigger.chosen{background:color-mix(in srgb,var(--nav-ink) 10%,transparent);color:var(--nav-ink)}
  .trigger.chosen{box-shadow:inset 2px 0 var(--nav-accent)}
  .turn{display:flex;margin-left:auto;transition:translate .2s cubic-bezier(.2,.8,.3,1)}
  .trigger:hover .turn{translate:2px 0}
  .open .turn{translate:4px 0}

  /* The same frosted glass as the right-click wheel, in the sidebar's colours, so it reads as the sidebar sliding out. */
  .panel{
    position:fixed;inset:auto auto 8px 8px;margin:0;padding:0;width:760px;max-height:min(780px,calc(100dvh - 72px));overflow:hidden;color:var(--ink);
    background:color-mix(in srgb,var(--nav-bg) 84%,transparent);backdrop-filter:blur(9px) saturate(1.3);
    border:1px solid color-mix(in srgb,var(--nav-ink) 16%,transparent);border-radius:calc(var(--radius) + 6px);box-shadow:var(--shadow);
    opacity:0;translate:-26px 0;scale:.97;transform-origin:left bottom;
    transition:opacity .16s ease-out,translate .22s cubic-bezier(.2,.8,.3,1),scale .22s cubic-bezier(.2,.8,.3,1),overlay .22s allow-discrete,display .22s allow-discrete;
  }
  .panel:popover-open{display:flex;flex-direction:column;opacity:1;translate:0;scale:1}
  @starting-style{.panel:popover-open{opacity:0;translate:-26px 0;scale:.97}}
  header{display:flex;align-items:center;gap:14px;padding:14px 16px 10px}
  h2{margin:0;font:650 21px/1 var(--font-display);color:var(--nav-ink)}
  label{display:flex;align-items:center;gap:7px;flex:1;max-width:260px;min-width:0;margin-left:auto;height:32px;padding:0 11px;border:1px solid var(--line);border-radius:20px;background:var(--bg-input);color:var(--ink-3)}
  label:focus-within{border-color:var(--nav-accent)}
  input{flex:1;min-width:0;background:none;border:0;outline:0;font-size:13px;color:var(--ink)}
  input::placeholder{color:var(--ink-3)}
  .list{flex:1;min-height:0;overflow-y:auto;padding:2px 14px 14px}
  h3{margin:12px 2px 7px;font:600 10px var(--font-ui);letter-spacing:.12em;text-transform:uppercase;color:var(--nav-accent)}
  h3:first-child{margin-top:4px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:9px}
  .card{position:relative;display:flex}
  .panel:popover-open .card{animation:rise .26s cubic-bezier(.2,.8,.3,1) backwards;animation-delay:calc(var(--i)*22ms + 30ms)}
  @keyframes rise{from{opacity:0;translate:-10px 8px}}
  .card .open{display:grid;grid-template-columns:auto 1fr;align-content:start;align-items:center;gap:8px 10px;width:100%;min-height:92px;padding:11px;text-align:left;border:1px solid color-mix(in srgb,var(--nav-ink) 13%,transparent);border-radius:var(--radius);background:color-mix(in srgb,var(--nav-ink) 6%,transparent);transition:background .14s,border-color .14s,translate .14s}
  .card .open:hover,.card .open:focus-visible{background:color-mix(in srgb,var(--nav-accent) 17%,transparent);border-color:color-mix(in srgb,var(--nav-accent) 60%,transparent);translate:0 -2px}
  .current .open{border-color:var(--nav-accent);box-shadow:inset 0 2px var(--nav-accent)}
  .seal{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;color:var(--nav-accent);background:color-mix(in srgb,var(--nav-accent) 15%,transparent);transition:background .14s,color .14s}
  .open:hover .seal,.open:focus-visible .seal{background:var(--nav-accent);color:var(--nav-bg)}
  b{font:600 15px/1.2 var(--font-display);color:var(--nav-ink);padding-right:18px;overflow-wrap:anywhere}
  small{grid-column:1/-1;font:12px/1.4 var(--font-ui);color:var(--ink-2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden}
  .how{grid-column:1/-1;align-self:end;display:flex;align-items:center;justify-content:space-between;color:var(--ink-3)}
  .how span{display:flex}
  kbd{font:11px var(--font-ui);color:var(--ink-3);background:none;border:0;padding:0}
  .pin{position:absolute;top:5px;right:5px;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;color:var(--ink-3);opacity:0;transition:opacity .14s}
  .card:hover .pin,.card:focus-within .pin,.pin.on{opacity:1}
  .pin.on,.pin:hover{color:var(--nav-accent)}
  .pin:hover{background:color-mix(in srgb,var(--nav-ink) 12%,transparent)}
  .back{display:grid;place-items:center;width:28px;height:28px;margin:-4px -8px -4px -6px;border-radius:50%;color:var(--nav-accent)}
  .back:hover,.cog:hover{background:color-mix(in srgb,var(--nav-ink) 12%,transparent)}
  .show{display:flex;gap:6px;padding:0 16px 8px}
  .show button{display:flex;align-items:center;gap:6px;padding:4px 11px;border:1px solid var(--line);border-radius:20px;font-size:12px;color:var(--ink-2)}
  .show button span{color:var(--ink-3);font-size:11px}
  .show button:hover{border-color:var(--nav-accent)}
  .show button[aria-pressed=true]{background:color-mix(in srgb,var(--nav-accent) 20%,transparent);border-color:var(--nav-accent);color:var(--nav-ink)}
  /* A fixed height, so the panel doesn't jump while filtering. */
  .rows{height:460px;flex:0 1 auto}
  .row{display:flex;align-items:center;gap:11px;padding:8px 6px;border-top:1px solid color-mix(in srgb,var(--nav-ink) 10%,transparent)}
  .row .seal{flex:none;width:30px;height:30px}
  .row:hover{background:color-mix(in srgb,var(--nav-ink) 5%,transparent)}
  .about{flex:1;min-width:0;line-height:1.5}
  .about b{padding:0;margin-right:8px}
  .about small{color:var(--ink-3)}
  .off .seal,.off b{opacity:.6}
  i{display:inline-block;margin-right:5px;padding:1px 7px;border-radius:20px;font:500 10.5px/1.5 var(--font-ui);color:var(--ink-2);background:color-mix(in srgb,var(--nav-ink) 11%,transparent)}
  i.kind{color:var(--nav-accent);background:color-mix(in srgb,var(--nav-accent) 16%,transparent)}
  .cog{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;color:var(--ink-3)}
  .locked{flex:none;display:flex;align-items:center;gap:5px;font-size:11.5px;color:var(--ink-3)}
  p{margin:0;padding:26px;text-align:center;font-size:13px;color:var(--ink-2)}
  footer{display:flex;gap:4px;padding:7px 10px;border-top:1px solid var(--line)}
  footer button{display:flex;align-items:center;gap:7px;padding:6px 9px;font-size:12.5px;color:var(--ink-2);border-radius:var(--radius-sm)}
  footer button :global(svg){color:var(--nav-accent)}
  footer button:hover{background:color-mix(in srgb,var(--nav-ink) 10%,transparent);color:var(--nav-ink)}
  @media(prefers-reduced-motion:reduce){.panel,.turn,.card .open{transition:none}.panel:popover-open .card{animation:none}}
</style>
