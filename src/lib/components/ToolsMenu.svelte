<script lang="ts">
  import {slide} from 'svelte/transition';
  import {cubicOut} from 'svelte/easing';
  import {tick} from 'svelte';
  import {isOpen,availableTools,showTool,wideTool,type Tool} from '../toolkit.svelte';
  import {shortcut} from '../shortcuts.svelte';
  import {app} from '../store.svelte';
  import {drawer} from '../tools/reference.svelte';
  import {detached} from '../panes.svelte';
  import Icon from './Icon.svelte';

  // Only tools that open beside the page. Modules, at the foot of the notes sidebar, has these and the ones that open as a page.
  const sections=$derived([
    {title:'Beside your page',list:availableTools().filter(t=>!wideTool(t)&&!('module' in t))},
    {title:'Added by you',list:availableTools().filter(t=>!wideTool(t)&&'module' in t)}
  ].filter(s=>s.list.length));
  let root:HTMLElement, trigger:HTMLButtonElement;
  let open=$state(false);
  function select(t:Tool){
    open=false;
    drawer.close();
    trigger.focus();
    showTool(t.name);
  }
  async function keyboard(e:KeyboardEvent){
    if(e.altKey){ open=false;return; }
    if(e.key==='Escape'&&open){
      e.preventDefault();e.stopPropagation();open=false;trigger.focus();return;
    }
    if(!['ArrowDown','ArrowUp','End','Home'].includes(e.key))return;
    e.preventDefault();open=true;await tick();
    const all=Array.from(root.querySelectorAll<HTMLButtonElement>('.choice'));
    const i=all.indexOf(document.activeElement as HTMLButtonElement);
    const next=e.key==='Home'?0:e.key==='End'?all.length-1:e.key==='ArrowUp'?(i<=0?all.length-1:i-1):(i+1)%all.length;
    all[next]?.focus();
  }
</script>
<svelte:window onpointerdown={e=>{if(open&&!root.contains(e.target as Node))open=false}} onfocusin={e=>{if(open&&!root.contains(e.target as Node))open=false}}/>
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<nav bind:this={root} class="tools" aria-label="Play tools" onkeydown={keyboard}>
  <button class="trigger" bind:this={trigger} aria-expanded={open} aria-label="Tools" onclick={()=>open=!open}>
    <Icon name="layers" size={16}/>Tools <span class:up={open}><Icon name="chevron-down" size={13}/></span>
  </button>
  {#if open}
    <div class="menu" inert={!open} transition:slide={{duration:window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:185,easing:cubicOut}}>
      {#each sections as {title,list} (title)}
        <section>
          <h3>{title}</h3>
          {#each list as tool (tool.name)}
            {@const name=tool.name}
            <button class="choice" aria-label={name==='Creatures'?'Creature Pane':name} aria-current={isOpen(name)?'true':undefined} onclick={()=>select(tool)}>
              <Icon name={tool.icon} size={15}/>{name==='Creatures'?'Creature Pane':name}
              {#if detached[name]&&isOpen(name)}
                <span title="In another window"><Icon name="popout" size={13}/></span>
              {/if}
              {#if app.prefs.shortcutHints}<kbd>{shortcut('tool:'+name)}</kbd>{/if}
            </button>
          {/each}
        </section>
      {/each}
    </div>
  {/if}
</nav>
<style>
  @media(prefers-reduced-motion:reduce){.trigger span{transition:none}}
  span{display:flex;transition:transform .16s}
  .up{transform:rotate(180deg)}
  nav{margin-left:auto;color:var(--ink-2)}
  button{display:flex;align-items:center;gap:9px;color:inherit;font-size:13px;font-weight:500;border-radius:var(--radius-sm)}
  .trigger{padding:8px 11px}
  .menu{position:fixed;top:48px;right:17px;width:min(292px,calc(100vw - 34px));max-height:calc(100dvh - 56px);overflow:auto;z-index:80;background:var(--bg-raised);border:1px solid var(--line-strong);border-top:2px solid var(--accent);box-shadow:var(--shadow);border-radius:var(--radius)}
  section{padding:9px}
  section+section{border-top:1px solid var(--line)}
  h3{font:650 10px var(--font-ui);color:var(--accent);text-transform:uppercase;letter-spacing:.13em;margin:2px 10px 6px}
  @media(max-height:680px){.menu section{padding:5px 8px}.menu .choice{padding-block:5px}}
  .choice{width:100%;text-align:left;padding:8px 10px;color:var(--ink)}
  .choice :global(svg){color:var(--accent)}
  kbd{margin-left:auto;font:11px var(--font-ui);color:var(--ink-3);background:none;border:0}
  button:hover,button:focus-visible,button[aria-expanded=true],button[aria-current]{color:var(--accent);background:color-mix(in srgb,var(--brass) 19%,transparent)}
</style>
