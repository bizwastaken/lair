<script lang="ts">
  // The tool in hand: what it is, one short line on how to use it, and its few choices.
  import type {Snippet} from 'svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import type {RailItem} from './ToolRail.svelte';
  let {icon,name,hint,picks=[],beside,card,children,done}:{icon:string;name:string;hint:string;/** Its variants, as icons. */ picks?:RailItem[];/** The tool bar's choices are open. */ beside:boolean;/** A card stands on the right. */ card:boolean;children?:Snippet;done:()=>void}=$props();
</script>
<div class="pill" class:beside class:card role="group" aria-label="Tool options">
  <span class="icon"><Icon name={icon} size={18}/></span>
  <div class="words"><strong>{name}</strong><span class="hint">{hint}</span></div>
  {#if picks.length}
    <div class="picks" role="group" aria-label="Choose how">
      {#each picks as p (p.label)}{#if p.under}<i></i>{/if}<button title={p.label} aria-label={p.label} aria-pressed={!!p.on} onclick={p.run}><Icon name={p.icon} size={16}/></button>{/each}
    </div>
  {/if}
  {#if children}<div class="config">{@render children()}</div>{/if}
  <button class="done" title="Done (Esc)" onclick={done}>Done</button>
</div>
<style>
.pill{position:absolute;z-index:2;left:50%;bottom:12px;translate:-50%;width:max-content;max-width:min(860px,calc(100% - 400px));display:flex;align-items:center;gap:6px 12px;padding:7px;background:color-mix(in srgb,var(--bg-raised) 86%,transparent);backdrop-filter:blur(12px) saturate(1.3);border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);border-radius:14px;box-shadow:0 6px 22px #0004;font:13px var(--font-ui);color:var(--ink)}
.icon{flex:none;display:grid;place-items:center;width:36px;height:36px;border-radius:9px;background:var(--accent);color:var(--accent-ink)}
.words{display:grid;gap:1px;min-width:0}
strong{font:600 16px/1.15 var(--font-display);white-space:nowrap}
.hint{font-size:12.5px;line-height:1.3;color:var(--ink-2)}
.picks,.config{display:flex;align-items:center;gap:2px;padding-left:12px;border-left:1px solid var(--line-strong)}
.config{gap:7px 14px;flex-wrap:wrap}
.picks i{width:1px;height:20px;margin:0 4px;background:var(--line-strong)}
button{font:inherit;color:inherit}
.picks button{display:grid;place-items:center;width:32px;height:32px;border-radius:8px;color:var(--ink-2)}
.picks button:hover{color:var(--ink);background:color-mix(in srgb,var(--ink) 9%,transparent)}
.picks button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
.done{flex:none;height:36px;padding:0 14px;border-radius:9px;font-weight:600;color:var(--accent)}
.done:hover{background:color-mix(in srgb,var(--accent) 14%,transparent)}
.config :global(label){display:flex;align-items:center;gap:7px;white-space:nowrap}
.config :global(input[type=range]){width:92px;accent-color:var(--accent)}
.config :global(input[type=checkbox]){accent-color:var(--accent)}
.config :global(input[type=number]){width:52px;padding:5px;background:var(--bg-input);color:inherit;border:1px solid var(--line);border-radius:6px}
.config :global(.btn){border-radius:8px}
.config :global(select){width:auto;padding-block:5px;border-radius:8px}
@container stage (max-width:1300px){.pill{bottom:58px;max-width:calc(100% - 24px)}}
@container stage (max-width:760px){.pill{flex-wrap:wrap}.pill.beside{left:auto;right:12px;translate:none;max-width:calc(100% - 240px);z-index:4}}
@container stage (min-width:761px){.pill.card{left:calc(50% - 150px);bottom:58px;max-width:calc(100% - 324px)}}
@container stage (max-width:760px){.pill:not(.beside){left:72px;right:12px;translate:none;width:auto;max-width:none}.pill .picks,.pill .config{flex-wrap:wrap;padding:0;border:0}.done{margin-left:auto}}
</style>
