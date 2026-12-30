<script lang="ts" module>
  export type RailItem={icon:string;label:string;on?:boolean;run:()=>void;/** A line above it. */ under?:string;/** One way to use the tool, so the bar at the bottom offers it too. */ pick?:boolean};
  export type RailGroup={id:string;icon:string;label:string;key?:string;on:boolean;run?:()=>void;items?:RailItem[]};
  import type {MenuItem} from '../../lib/contextmenu.svelte';
  /** Keep tool names, shortcuts, selection and submenus in sync with the rail. */
  export function toolActions(groups:RailGroup[]):(MenuItem & {id:string})[]{
    return groups.map(({id,label,icon,key,on,items,run})=>({
      id,label,icon,hint:key,on,run:items?undefined:run,
      sub:items?.flatMap<MenuItem>(({under,pick:_,...item})=>under?[{sep:true},item]:[item])
    }));
  }
</script>
<script lang="ts">
  // Tools down the left side. One with choices opens them in a second column, which stays while you work.
  import Icon from '../../lib/components/Icon.svelte';
  let {groups,open=$bindable()}:{groups:RailGroup[];open:string}=$props();
  const shown=$derived(groups.find(g=>g.id===open&&g.items));
  function choose(g:RailGroup){
    if(!g.items){open='';g.run?.();return}
    if(open===g.id){open='';return}
    g.run?.();open=g.id;
  }
</script>
<div class="rail">
  <div class="tools" role="toolbar" aria-label="Map tools" aria-orientation="vertical">
    {#each groups as g (g.id)}
      <button class:on={g.on} class:open={open===g.id} aria-pressed={g.on} aria-expanded={g.items?open===g.id:undefined} aria-label={g.label} onclick={()=>choose(g)}>
        <Icon name={g.icon} size={19}/>
        {#if !shown}<span class="tip">{g.label}{#if g.key}<kbd>{g.key}</kbd>{/if}</span>{/if}
        {#if g.items}<i></i>{/if}
      </button>
    {/each}
  </div>
  {#if shown}
    <div class="choices" role="group" aria-label={shown.label}>
      <strong>{shown.label}</strong>
      {#each shown.items! as item (item.label)}
        {#if item.under}<hr/>{/if}
        <button class:on={item.on} aria-pressed={item.on} onclick={item.run}><Icon name={item.icon} size={16}/>{item.label}</button>
      {/each}
    </div>
  {/if}
</div>
<style>
.rail{position:absolute;z-index:3;top:12px;left:12px;display:flex;align-items:flex-start;gap:6px;bottom:54px;font:13px var(--font-ui);color:var(--ink);pointer-events:none}
.tools,.choices{pointer-events:auto;display:flex;flex-direction:column;gap:2px;padding:4px;background:color-mix(in srgb,var(--bg-raised) 78%,transparent);backdrop-filter:blur(10px) saturate(1.3);border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);border-radius:10px;box-shadow:0 4px 16px #0003}
button{font:inherit;color:inherit;position:relative;display:flex;align-items:center;border-radius:7px}
.tools button{width:38px;height:36px;justify-content:center}
button:hover{background:color-mix(in srgb,var(--ink) 9%,transparent)}
.tools .open{background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent)}
.tools .on,.choices .on{background:var(--accent);color:var(--accent-ink)}
/* A notch in the corner marks a tool with more inside. */
i{position:absolute;right:3px;bottom:3px;border:3px solid;border-color:transparent currentColor currentColor transparent;opacity:.55}
.tip{position:absolute;left:calc(100% + 10px);display:none;align-items:center;gap:8px;padding:5px 10px;white-space:nowrap;color:var(--ink);background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:6px;box-shadow:0 3px 10px #0003;pointer-events:none}
button:hover>.tip,button:focus-visible>.tip{display:flex}
kbd{font:600 11px var(--font-ui);color:var(--ink-2)}
.choices{min-width:128px;max-height:100%;overflow:auto}
.choices strong{padding:4px 9px 5px;font:600 15px var(--font-display);color:var(--accent)}
.choices button{gap:9px;padding:7px 12px 7px 9px;text-align:left;white-space:nowrap}
hr{width:100%;margin:3px 0;border:0;border-top:1px solid var(--line)}
@media (max-height:680px){.tools button{width:38px;height:31px}.choices button{padding-block:4px}}
</style>
