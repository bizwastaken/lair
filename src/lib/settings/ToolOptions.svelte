<script lang="ts">
  // The options button on a tool: opens that tool's options beside it, so each change shows as it is made.
  import {app} from '../store.svelte';
  import type {CoreModule} from '../modules/core';
  import Icon from '../components/Icon.svelte';
  import ToolRows from './ToolRows.svelte';
  import {optionsOn} from './options';
  import {changed,saveOptions,usualOf} from './optionStore.svelte';
  let {module,small=false,glyph=false}:{module?:CoreModule;/** For the right sidebar's bar. */ small?:boolean;/** For the main tool bar. */ glyph?:boolean}=$props();
  const uid=$props.id();
  const options=$derived(module?optionsOn('core:'+module.id):[]);
  let trigger=$state<HTMLButtonElement>(),panel=$state<HTMLDivElement>();
  let open=$state(false);
  /** Beside the sidebar when there is room, so the tool stays in view. Otherwise under the button. Always inside the window it is in. */
  function place(){
    if(!trigger||!panel)return;
    const at=trigger.getBoundingClientRect(),view=trigger.ownerDocument.defaultView!;
    const width=Math.min(400,view.innerWidth-16);
    panel.style.width=width+'px';
    const beside=(trigger.closest('aside')?.getBoundingClientRect().left??0)-width-8;
    if(beside>=8){
      const top=Math.max(8,Math.min(at.top,view.innerHeight-480));
      panel.style.bottom='auto';panel.style.left=beside+'px';panel.style.top=top+'px';panel.style.maxHeight=view.innerHeight-top-12+'px';
      return;
    }
    panel.style.left=Math.max(8,Math.min(at.right-width,view.innerWidth-width-8))+'px';
    // Low on the page there is more room above the button.
    const below=view.innerHeight-at.bottom-18,above=at.top-14,up=below<360&&above>below;
    panel.style.top=up?'auto':at.bottom+6+'px';
    panel.style.bottom=up?view.innerHeight-at.top+6+'px':'auto';
    panel.style.maxHeight=(up?above:Math.max(200,below))+'px';
  }
  function settings(){panel?.hidePopover();app.go({name:'settings',tab:'core:'+module!.id})}
</script>
<!-- Escape closes only these options, and leaves the tool open. -->
<svelte:window onresize={()=>panel?.hidePopover()} onkeydowncapture={e=>{if(open&&e.key==='Escape'){e.preventDefault();e.stopPropagation();panel?.hidePopover()}}}/>
{#if module?.options}
  <button class={small?'small':glyph?'glyph':'btn icon ghost'} title={module.name+' options'} aria-label={module.name+' options'} aria-haspopup="dialog" aria-expanded={open} bind:this={trigger} popovertarget={uid}><Icon name="sliders-horizontal" size={glyph?16:14}/></button>
  <div class="options" id={uid} popover="auto" role="dialog" aria-label={module.name+' options'} bind:this={panel}
    onbeforetoggle={e=>{if(e.newState==='open'){open=true;place()}}} ontoggle={e=>open=e.newState==='open'}>
    {#if open}
      <header><h2><Icon name={module.icon} size={17}/>{module.name}</h2>
        <button class="btn icon small ghost" aria-label="Close options" onclick={()=>panel?.hidePopover()}><Icon name="x" size={15}/></button>
      </header>
      <div class="rows"><ToolRows id={module.id}/></div>
      <footer>
        <button class="btn small ghost" disabled={!options.some(changed)} onclick={()=>saveOptions(options.filter(changed).map(o=>[o,usualOf(o)]))}>Reset</button>
        <button class="btn small" onclick={settings}>All settings <Icon name="chevron-right" size={13}/></button>
      </footer>
    {/if}
  </div>
{/if}
<style>
  /* These sit in bars whose own button styles don't reach here. */
  .small,.glyph{display:flex;align-items:center;justify-content:center;flex:none;color:var(--ink-2);border-radius:var(--radius-sm)}
  .small{height:27px;min-width:26px}
  .glyph{height:32px;width:32px}
  .small:hover,.glyph:hover,[aria-expanded=true]{color:var(--accent);background:var(--accent-soft)}
  .options{position:fixed;inset:auto;margin:0;padding:0;overflow:hidden;color:var(--ink);background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow);font:13px var(--font-ui);text-align:left}
  .options:popover-open{display:flex;flex-direction:column}
  header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-bottom:1px solid var(--line)}
  h2{display:flex;align-items:center;gap:9px;margin:0;font:600 19px/1.1 var(--font-display);color:var(--h1)}
  .rows{flex:1;min-height:0;overflow-y:auto;padding:14px 16px 0;container-type:inline-size;overscroll-behavior:contain}
  .rows :global(.group){margin-bottom:14px}
  .rows :global(.group>h3){margin:0 0 6px;font:600 15px var(--font-display);color:var(--h2)}
  .rows :global(.plate){padding:0 12px}
  .rows :global(.row){padding:9px 0;font-size:13px;gap:6px 14px}
  .rows :global(.row .name){flex:1 1 150px}
  .rows :global(.row .name small){font-size:12px}
  .rows :global(input[type=range]){width:104px}
  .rows :global(.segments button){padding:5px 10px;font-size:12.5px}
  footer{flex:none;display:flex;justify-content:space-between;gap:8px;padding:10px 16px;border-top:1px solid var(--line)}
</style>
