<script lang="ts">
  import PaneButton from "./PaneButton.svelte";
  import Icon from './Icon.svelte';
  import ResizeHandle from './ResizeHandle.svelte';
  import InitiativeWidget from '../widgets/InitiativeWidget.svelte';
  import ReferenceBrowser from '../tools/ReferenceBrowser.svelte';
  import {initiative} from '../tools/initiative.svelte';
  import {closePane,dock,inspectCreature,showTool,toolkit} from '../toolkit.svelte';

  let height=$state(0);
  let split=$state(Number(localStorage.getItem('gm-combat-divider'))||50);
  const paired=$derived(dock.tracker&&dock.browser);
  const min=$derived(Math.ceil(100*290/Math.max(height,500)));
  const max=$derived(Math.floor(100-100*176/Math.max(height,500)));
  const ratio=$derived(Math.min(max,Math.max(min,split)));
  function resize(value:number){
    split=value;
    localStorage.setItem('gm-combat-divider',String(value));
  }
  // During a hero's turn keep the upcoming creature handy, without exposing a character sheet.
  const following=$derived.by(()=>{
    const c=initiative.combat;
    if(!c.started)return;
    for(let offset=0;offset<c.list.length;offset++){
      const member=c.list[(c.turn+offset)%c.list.length];
      if(member.slug)return member;
    }
  });
</script>
<aside aria-label="Combat sidebar" bind:clientHeight={height} class:paired style:--split={ratio+'%'}>
  {#if dock.tracker}
    <section class="tracker" aria-label="Initiative">
      <header>
        <Icon name="swords" size={16}/><h2>Initiative</h2>
        {#if !paired}
          <button class="btn small ghost" onclick={()=>showTool('Creatures')}><Icon name="skull" size={14}/>Creatures</button>
        {/if}
        <PaneButton id="combat" label="combat sidebar"/>
        <button class="btn icon ghost" aria-label="Close initiative" title="Close initiative (Alt + I)" onclick={()=>closePane('Initiative')}><Icon name="x" size={15}/></button>
      </header>
      <div class="roster"><InitiativeWidget inspect={inspectCreature} {paired}/></div>
      {#if paired}
        <ResizeHandle edge="bottom" label="Resize initiative and creatures" value={ratio} {min} {max}
          scale={100/Math.max(height,500)} change={resize} reset={()=>resize(50)}/>
      {/if}
    </section>
  {/if}
  {#if dock.browser}
    <section class="creature-under" aria-label="Creatures">
      <header>
        <Icon name="skull" size={16}/><h2>Creatures</h2>
        {#if !paired}
          <button class="btn small ghost" onclick={()=>showTool('Initiative')}><Icon name="swords" size={14}/>Initiative</button>
        {/if}
        {#if toolkit.creature}
          <button class="btn small ghost" title="Release pinned creature" onclick={()=>{toolkit.creature=undefined;dock.query=''}}>
            <Icon name="pin" size={13}/>{following?'Follow turns':'Browse'}
          </button>
        {:else if following&&!dock.query}
          <span>{following.id===initiative.current?.id?'Current turn':'Next creature'}</span>
          <button class="btn icon ghost" aria-label="Pin creature" title="Keep this creature on screen" onclick={()=>inspectCreature(following!.slug!)}><Icon name="pin" size={14}/></button>
        {/if}
        {#if !paired}<PaneButton id="combat" label="combat sidebar"/>{/if}
        <button class="btn icon ghost close" aria-label="Close creatures" title="Close creatures (Alt + B)" onclick={()=>closePane('Creatures')}><Icon name="x" size={15}/></button>
      </header>
      <ReferenceBrowser creatures bind:q={dock.query} turn={following?.slug}/>
    </section>
  {/if}
</aside>
<style>
  aside{height:100%;display:grid;grid-template-rows:minmax(0,1fr);overflow:auto;container-type:inline-size}
  .paired{grid-template-rows:minmax(290px,var(--split)) minmax(176px,1fr)}
  section{min-width:0;min-height:0;position:relative;display:flex;flex-direction:column;padding:0 14px 10px}
  header{flex:none;display:flex;align-items:center;gap:6px;height:43px;color:var(--accent)}
  h2{margin:3px auto 0 1px;color:var(--h1);font:600 20px/1 var(--font-display)}
  header span{font:500 11px var(--font-ui);color:var(--ink-2)}
  .roster{overflow:auto;min-height:0;flex:1;overscroll-behavior:contain}
  .creature-under{padding-bottom:12px}
  .paired .creature-under{padding-top:3px}
  @container(max-width:410px){section{padding-inline:8px}header{gap:3px}h2{font-size:18px}}
</style>
