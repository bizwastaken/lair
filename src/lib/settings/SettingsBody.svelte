<script lang="ts">
  import {app} from '../store.svelte';
  import {availableIn,CORE_MODULES} from '../modules/core';
  import {community} from '../modules/community.svelte';
  import Icon from '../components/Icon.svelte';
  import CalendarEditor from '../calendar-ui/CalendarEditor.svelte';
  import Appearance from './Appearance.svelte';
  import Campaign from './Campaign.svelte';
  import CommunityModules from './CommunityModules.svelte';
  import CoreModules from './CoreModules.svelte';
  import General from './General.svelte';
  import Group from './Group.svelte';
  import Hotkeys from './Hotkeys.svelte';
  import ModuleOptions from './ModuleOptions.svelte';
  import NoteTypes from './NoteTypes.svelte';
  import ScreenSize from './ScreenSize.svelte';
  import OptionRow from './OptionRow.svelte';
  import {OPTIONS,optionsOn} from './options';
  import ToolPage from './ToolPage.svelte';
  import {SETTINGS_TABS} from './tabs';
  let search=$state('');
  let pane:HTMLElement;
  let navigation:HTMLElement;
  const coreTabs=$derived(CORE_MODULES.filter(m=>m.options&&app.moduleOn(m.id)));
  const communityTabs=$derived(community.installed.flatMap(m=>m.manifest?.settings.length&&community.isOn(m)&&community.enabled?[m.manifest]:[]));
  const tools=$derived([
    ...coreTabs.map(m=>({id:'core:'+m.id,label:m.name,icon:m.icon})),
    ...communityTabs.map(m=>({id:'community:'+m.id,label:m.name,icon:'puzzle'}))
  ].sort((a,b)=>a.label.localeCompare(b.label)));
  // Older links use the names these pages had before.
  const ALIAS:Record<string,string>={world:'campaign',device:'campaign',files:'editor',interface:'general'};
  const wanted=$derived(ALIAS[app.settingsOpen?.tab??'']??app.settingsOpen?.tab??'general');
  const known=$derived(SETTINGS_TABS.some(t=>t.id===wanted)||coreTabs.some(m=>'core:'+m.id===wanted)||communityTabs.some(m=>'community:'+m.id===wanted));
  const tab=$derived(known?wanted:wanted.startsWith('core:')?'core':wanted.startsWith('community:')?'community':'general');
  const listed=$derived(tab.split(':')[0]);
  const options=$derived(optionsOn(tab));
  const sections=$derived([...new Set(options.map(o=>o.section))]);
  const query=$derived(search.trim().toLowerCase());
  const matchingTools=$derived(query?tools.filter(t=>t.label.toLowerCase().includes(query)):[]);
  $effect(()=>{
    const current=tab;
    const searching=!!query;
    if(pane)pane.scrollTop=0;
    if(navigation&&!searching&&current)navigation.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest'});
  });
  const sizeFound=$derived(query.length>2&&'size on this computer zoom scale laptop screen bigger smaller larger interface'.includes(query));
  const found=$derived(query?OPTIONS.filter(o=>[o.tab,...o.also??[]].some(t=>!t.startsWith('core:')||app.moduleOn(t.slice(5)))&&[o.label,o.hint,o.section,label(o.tab)].join(' ').toLowerCase().includes(query)):[]);
  const PAGES:Record<string,string>={general:'version update startup github',campaign:'world name kind secrets folder switch assets library',
    look:'appearance style theme palette colour accent font text size spacing width heading infobox hints calm dice rolls coin values money highlights callouts pennants banner backdrop artwork corners',hotkeys:'hotkeys keyboard shortcuts keys',
    types:'properties fields template icons colours sidebar categories hide reorder rename',calendar:'months weekdays moons eras today date',core:'built-in modules plugins tools options switch off '+CORE_MODULES.filter(m=>availableIn(m.id,app.kind)).map(m=>m.name).join(' '),
    community:'plugins beta install permissions'};
  const pages=$derived(query?SETTINGS_TABS.filter(t=>(t.label+' '+(PAGES[t.id]??'')).toLowerCase().includes(query)):[]);
  // What is set on each battlemap, so searching here still leads to it.
  const onMap=$derived(query.length>2&&app.moduleOn('vtt')&&'battlemap settings grid lines squares hex hexes hexagon hex grid hexagonal grid feet metres diagonal snap party sight distance fog walls light night weather rain snow scenery background'.includes(query));
  const onWorldMap=$derived(query.length>2&&app.moduleOn('cartography')&&'world map settings grid squares hex hexes hexagon hex grid hexagonal grid opacity map scale'.includes(query));
  function label(id:string){return SETTINGS_TABS.find(t=>t.id===id)?.label??CORE_MODULES.find(m=>'core:'+m.id===id)?.name??''}
  function open(id:string){
    search='';
    app.settingsOpen={tab:id};
    pane.scrollTop=0;
  }
</script>

{#snippet item(id:string,name:string,icon:string)}
  <button class="tab" class:on={!query&&tab===id} aria-current={!query&&tab===id?'page':undefined} onclick={()=>open(id)}><Icon name={icon} size={16}/><span>{name}</span></button>
{/snippet}

<div class="settings">
  <nav bind:this={navigation} aria-label="Settings pages">
    <!-- svelte-ignore a11y_autofocus -->
    <label class="search"><Icon name="search" size={14}/><input type="search" autofocus placeholder="Search settings…" aria-label="Search settings" bind:value={search}/></label>
    <select class="input compact" aria-label="Settings page" value={tab} onchange={e=>open(e.currentTarget.value)}>
      {#each [...SETTINGS_TABS,...tools] as t}<option value={t.id}>{t.label}</option>{/each}
    </select>
    <div class="links">
    {#each ['Options','Modules'] as group}
      <h4>{group}</h4>
      {#each SETTINGS_TABS.filter(t=>t.group===group) as t (t.id)}{@render item(t.id,t.label,t.icon)}{/each}
    {/each}
    {#if tools.length}
      <h4>Tool settings</h4>
      {#each tools as t (t.id)}{@render item(t.id,t.label,t.icon)}{/each}
    {/if}
    </div>
  </nav>
  <div class="side">
    <section bind:this={pane}>
      {#if query}
        <h2>Search results</h2>
        {#if pages.length||matchingTools.length||onMap||onWorldMap}<Group title="Settings pages">
          {#each [...matchingTools,...pages] as t (t.id)}<button class="page" onclick={()=>open(t.id)}><Icon name={t.icon} size={16}/>{t.label}<Icon name="chevron-right" size={14}/></button>{/each}
          {#if onMap}<button class="page" onclick={()=>{app.settingsOpen=null;app.go({name:'table'})}}><Icon name="swords" size={16}/><span>Battlemap grid<small>Open a battlemap and select Settings, then Grid.</small></span><Icon name="chevron-right" size={14}/></button>{/if}
          {#if onWorldMap}<button class="page" onclick={()=>{app.settingsOpen=null;app.go({name:'maps'})}}><Icon name="map" size={16}/><span>World map grid<small>Open a map and select Settings to change the grid.</small></span><Icon name="chevron-right" size={14}/></button>{/if}
        </Group>{/if}
        {#if found.length||sizeFound}<Group>
          {#each found as o (o.key)}
            <div class="hit"><small>{label(o.tab)}</small><OptionRow option={o}/></div>
          {/each}
          {#if sizeFound}<div class="hit"><small>General</small><ScreenSize/></div>{/if}
        </Group>{/if}
        {#if !found.length&&!pages.length&&!matchingTools.length&&!sizeFound&&!onMap&&!onWorldMap}<p class="lead">No settings match “{search.trim()}”.</p>{/if}
      {:else}
        {#if tab!==listed}<button class="back" onclick={()=>open(listed)}><Icon name="arrow-left" size={14}/>{label(listed)}</button>{/if}
        {#if tab==='general'}<General/>
        {:else if tab==='campaign'}<Campaign/>
        {:else if tab==='look'}<Appearance/>
        {:else if tab==='hotkeys'}<Hotkeys/>
        {:else if tab==='types'}<NoteTypes/>
        {:else if tab==='calendar'}<CalendarEditor/>
        {:else if tab==='core'}<CoreModules {open}/>
        {:else if tab==='community'}<CommunityModules {open}/>
        {:else if tab.startsWith('community:')}
          {#each communityTabs.filter(m=>'community:'+m.id===tab) as m (m.id)}<ModuleOptions manifest={m}/>{/each}
        {:else if tab.startsWith('core:')}{#key tab}<ToolPage id={tab.slice(5)}/>{/key}
        {:else}<h2>{label(tab)}</h2>{/if}
        {#if !tab.startsWith('core:')}{#each sections as section}
          <Group title={section}>
            {#if tab==='general'&&section==='Display'}<ScreenSize/>{/if}
            {#each options.filter(o=>o.section===section) as o (o.key)}<OptionRow option={o}/>{/each}
          </Group>
        {/each}{/if}
      {/if}
    </section>
  </div>
</div>

<style>
  .settings{flex:1;min-width:0;min-height:0;display:grid;grid-template-columns:232px minmax(0,1fr);height:100%;color:var(--ink)}
  nav{min-height:0;min-width:0;display:flex;flex-direction:column;padding:14px 0 0;background:var(--bg-side);border-right:1px solid var(--line)}
  .compact{display:none}
  .links{overflow-y:auto;min-height:0;overscroll-behavior:contain;padding:0 8px 16px;scroll-padding:12px}
  .search{display:flex;flex:none;margin-inline:10px;align-items:center;gap:8px;padding:0 10px;margin-bottom:6px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-input);color:var(--ink-2)}
  .search:focus-within{border-color:var(--accent)}
  .search input{flex:1;min-width:0;height:32px;border:0;outline:0;background:none;font-size:13px;color:var(--ink)}
  h4{margin:14px 10px 6px;font:650 10.5px var(--font-ui);letter-spacing:.09em;text-transform:uppercase;color:var(--ink-2)}
  h4:not(:first-child){border-top:1px solid var(--line);padding-top:14px}
  .tab :global(svg){flex:none;color:var(--ink-2)}
  .tab.on :global(svg){color:var(--accent)}
  .tab{display:flex;align-items:center;gap:10px;width:100%;padding:7px 10px;border-radius:var(--radius-sm);font-size:13.5px;text-align:left;color:var(--ink-2)}
  .tab span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .tab:hover{background:color-mix(in srgb,var(--ink) 6%,transparent);color:var(--ink)}
  .tab.on{background:var(--accent-soft);box-shadow:inset 3px 0 var(--accent);color:var(--ink);font-weight:600}
  .tab:focus-visible,.page:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
  .side{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0}
  section{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;padding:26px max(28px,calc((100% - 880px)/2)) 40px;container-type:inline-size;background:var(--bg-note)}
  section :global(h2){margin:0 0 12px;font-size:27px;color:var(--h1)}
  section :global(h3){margin:26px 0 8px;font:600 18px var(--font-display);color:var(--h2)}
  section :global(.lead){max-width:68ch;margin:0 0 16px;font-size:13.5px;line-height:1.55;color:var(--ink-2)}
  section :global(input[type=search].input){margin-bottom:20px}
  section :global(.field){display:block;margin-bottom:18px}
  section :global(.field>span){display:block;margin-bottom:6px;font-size:13px;font-weight:550;color:var(--ink-2)}
  .hit{padding-top:11px;border-top:1px solid var(--line)}
  .hit small{font-size:12px;color:var(--accent)}
  .hit :global(.row){border-top:0;padding-top:2px}
  .back{display:flex;align-items:center;gap:6px;margin:-8px 0 10px;font-size:13px;color:var(--ink-2)}
  .back:hover{color:var(--accent)}
  .page{display:flex;align-items:center;gap:11px;width:100%;padding:11px 0;border-top:1px solid var(--line);font-size:14px;text-align:left}
  .page :global(svg:last-child){margin-left:auto}
  .page small{display:block;margin-top:2px;font-size:12.5px;color:var(--ink-2)}
  .page:hover{color:var(--accent)}
  @container float (max-width:810px){.settings{grid-template-columns:176px minmax(0,1fr)}section{padding:22px 18px}}
  @container float (max-width:650px){
    .settings{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
    nav{display:grid;grid-template-columns:1fr 1fr;gap:10px;border:0;border-bottom:1px solid var(--line);padding:10px 14px}
    .compact{display:block;min-width:0;width:100%}
    .search{margin:0;min-width:0}
    .links{display:none}
    section{padding:16px}
  }
</style>
