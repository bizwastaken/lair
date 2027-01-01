<script lang="ts">
  import Currency from '../tools/Currency.svelte';
  import ReferenceBrowser from '../tools/ReferenceBrowser.svelte';
  import SpellSearch from '../tools/SpellSearch.svelte';
  import ItemSearch from '../tools/ItemSearch.svelte';
  import PartyInventory from '../tools/PartyInventory.svelte';
  import LibraryBuilder from '../tools/LibraryBuilder.svelte';
  import StatBuilder from '../tools/StatBuilder.svelte';
  import EncounterBuilder from '../tools/EncounterBuilder.svelte';
  import ThreadsTool from '../tools/ThreadsTool.svelte';
  import Handouts from '../tools/Handouts.svelte';
  import Shops from '../tools/Shops.svelte';
  import ToolOptions from '../settings/ToolOptions.svelte';
  import {moduleForTool} from '../modules/core';
  import PaneButton from './PaneButton.svelte';
  import {detached} from '../panes.svelte';
  import InitiativeWidget from '../widgets/InitiativeWidget.svelte';
  import {initiative} from '../tools/initiative.svelte';
  import {sitsOut} from '../tools/turns';
  import {inDock,inspectCreature,wideTool,toolkit,dock,type Tool} from '../toolkit.svelte';
  import TemplateGallery from './TemplateGallery.svelte';
  import SidekickButtons from '../tools/SidekickButtons.svelte';
  import TableLibrary from '../tools/TableLibrary.svelte';
  import CalendarWidget from '../widgets/CalendarWidget.svelte';
  import TravelWidget from '../widgets/TravelWidget.svelte';
  import RollWidget from '../widgets/RollWidget.svelte';
  import { drawer } from '../tools/reference.svelte';
  import { app } from '../store.svelte';
  import Icon from './Icon.svelte';
  import ModulePanel from '../modules/ModulePanel.svelte';
  import DiceWidget from '../widgets/DiceWidget.svelte';
  import SoundWidget from '../widgets/SoundWidget.svelte';
  import RulesWidget from '../widgets/RulesWidget.svelte';
  let { tool, close }: {tool:Tool; close:()=>void} = $props();
  const wide=$derived(wideTool(tool)&&(!inDock(tool)||detached[tool.name]));
  const popped=$derived(detached[tool.name]);
  let browsing=$state(false);
  $effect(()=>{if(toolkit.creature)browsing=false});
  const following=$derived.by(()=>{
    if(tool.name!=='Creatures'||!app.prefs.creatureFollow)return;
    const c=initiative.combat;
    if(!c.started)return;
    for(let offset=0;offset<c.list.length;offset++){
      const member=c.list[(c.turn+offset)%c.list.length];
      if(member.slug&&!sitsOut(member,app.prefs.skipFallen))return member;
    }
  });
</script>

<aside hidden={wide&&!popped&&toolkit.current?.name!==tool.name} class:wide class:popped aria-label={(tool.name==='Creatures'?'Creature Pane':tool.name)+' panel'}>
  {#if wide||popped}
  <header>
    <Icon name={tool.icon} size={16}/><h2>{tool.name==='Creatures'?'Creature Pane':tool.name}</h2>
    <ToolOptions module={moduleForTool(tool.name)}/>
    <PaneButton id={tool.name} label={tool.name==='Creatures'?'Creature Pane':tool.name}/>
    <button class="btn icon ghost" title="Close tool" onclick={()=>{drawer.close();close()}}><Icon name="x" size={17}/></button>
  </header>
  {/if}
  <div class="body" class:compact={!wide&&!popped} class:creature-under={tool.name==='Creatures'}>
    {#if 'module' in tool}
      <ModulePanel id={tool.module}/>
    {:else if tool.name==='Initiative'}
      <InitiativeWidget inspect={inspectCreature} paired/>
    {:else if tool.name==='Creatures'}
      {#if toolkit.creature||following}
        <div class="follow">
          {#if toolkit.creature||!browsing}
            <button class="btn small ghost" onclick={()=>{browsing=true;toolkit.creature=undefined}}><Icon name="arrow-left" size={13}/>Browse creatures</button>
          {/if}
          {#if following}
            {#if toolkit.creature||browsing}
              <button class="btn small ghost" onclick={()=>{browsing=false;toolkit.creature=undefined;dock.query=''}}>Follow turns</button>
            {:else}
              <span>{following.id===initiative.current?.id?'Current turn':'Next creature'}</span>
              <button class="btn small ghost" onclick={()=>inspectCreature(following!.slug!)}><Icon name="pin" size={13}/>Hold creature</button>
            {/if}
          {/if}
        </div>
      {/if}
      <ReferenceBrowser creatures bind:q={dock.query} turn={browsing?undefined:following?.slug}/>
    {:else if tool.name==='Threads'}<ThreadsTool/>
    {:else if tool.name==='Dice'}<DiceWidget />
    {:else if tool.name==='Soundbar'}<SoundWidget />
    {:else if tool.name==='Templates'}<TemplateGallery/>
    {:else if tool.name==='Roll Tables'}<TableLibrary/>
    {:else if tool.name==='Customise Sidekick'}<SidekickButtons/>
    {:else if tool.name==='Travel'}
      <div class="journey">
        <TravelWidget/>
        <div class="checks"><RollWidget compact kind="weather"/><RollWidget compact kind="rest"/></div>
        {#if app.moduleOn('cartography')}<button class="btn small" onclick={()=>{app.go({name:'maps'});close()}}><Icon name="map"/>Cartography</button>{/if}
        <CalendarWidget/>
      </div>
    {:else if tool.name==='Currency'}<Currency/>
    {:else if tool.name==='Compendium'}<ReferenceBrowser creatures={false}/>
    {:else if tool.name==='Party Inventory'}<PartyInventory/>
    {:else if tool.name==='Spell Search'}<SpellSearch/>
    {:else if tool.name==='Item Search'}<ItemSearch/>
    {:else if tool.name==='Item Builder'||tool.name==='Spell Builder'}<LibraryBuilder spell={tool.name==='Spell Builder'}/>
    {:else if tool.name==='Statblock Builder'}<StatBuilder/>
    {:else if tool.name==='Encounter Builder'}<EncounterBuilder/>
    {:else if tool.name==='Handouts'}<Handouts/>
    {:else if tool.name==='Shops'}<Shops/>
    {:else}<RulesWidget />{/if}
  </div>
</aside>

<style>
  aside[hidden]{display:none}
  aside{display:flex;flex-direction:column;min-height:0;height:100%;min-width:0;padding:0 14px 12px;background:var(--bg-raised);container-type:inline-size}
  aside.wide{background:var(--bg-note);padding:9px 22px 16px}
  .wide:not(.popped){flex:1;height:auto}
  header{flex:none;display:flex;align-items:center;gap:6px;min-height:45px;color:var(--accent);border-bottom:1px solid var(--line);margin-bottom:12px}
  h2{flex:1;color:var(--h1);font:600 20px/1.1 var(--font-display);margin:3px 0 0 1px}
  .wide h2{font-size:24px}
  @container(max-width:380px){header{gap:2px}h2{font-size:18px}}
  .body{min-height:0;flex:1;overflow:auto;overscroll-behavior:contain}
  .compact{padding-top:10px}
  .creature-under{display:flex;flex-direction:column}
  .follow{display:flex;justify-content:space-between;align-items:center;color:var(--ink-2);font:12px var(--font-ui);margin-bottom:5px}
  .journey{display:grid;gap:18px;padding:4px}
  .checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:14px}
  .checks :global(button){font-size:12px}
  .journey :global(.cal){min-height:330px}
  .journey :global(.seg.on){background:var(--accent);color:var(--accent-ink)}
</style>
