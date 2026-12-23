<script lang="ts">
  import {app} from '../store.svelte';
  import Icon from './Icon.svelte';
  import TravelWidget from '../widgets/TravelWidget.svelte';
  import RollWidget from '../widgets/RollWidget.svelte';
  import DeskTimer from '../widgets/DeskTimer.svelte';
  import ToolOptions from '../settings/ToolOptions.svelte';
  import {CORE_MODULES} from '../modules/core';

  const travel=$derived(app.moduleOn('travel')),timer=$derived(app.moduleOn('timer'));
  const checks=$derived((['weather','rest'] as const).filter(k=>travel&&app.prefs.travelParts.includes(k)));
</script>

<section aria-label="Session tools">
  {#each checks as kind}
    <div class="check" class:single={checks.length===1}><RollWidget {kind} compact/></div>
  {/each}
  {#if travel}<div class="pace" class:single={!timer}>
    <h3><Icon name="compass" size={16}/>Travel</h3>
    <TravelWidget/>
  </div>{/if}
  {#if timer}<div class="clock" class:single={!travel}>
    <div class="head"><h3><Icon name="hourglass" size={16}/>Timer</h3><ToolOptions module={CORE_MODULES.find(m=>m.id==='timer')} small/></div>
    <DeskTimer/>
  </div>{/if}
</section>

<style>
  section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;container-type:inline-size}
  section>div{border:1px solid var(--line);border-top:2px solid var(--brass);padding:12px 14px;background:var(--bg-raised);border-radius:var(--radius-sm)}
  h3,.check :global(strong.hint){display:flex;align-items:center;gap:7px;font:600 18px/1.2 var(--font-display);color:var(--h1);margin:0}
  h3{margin-bottom:10px}
  .pace :global(.line){gap:6px 12px}
  .pace :global(.chk){margin:0}
  .pace :global(.calc .input){width:76px}
  .pace :global(.seg){flex:1;padding-inline:4px;color:var(--ink-2)}
  .pace :global(.seg.on){background:var(--accent);color:var(--accent-ink)}
  .clock{display:flex;flex-direction:column}
  .head{display:flex;align-items:flex-start;justify-content:space-between;margin:-3px -6px 0 0}
  .head h3{margin-top:3px}
  .check :global(.result){background:none;padding:0;min-height:32px;justify-content:center;font-size:15px}
  .check :global(.result.empty){font-size:13px;color:var(--ink-2)}
  .single{grid-column:1/-1}
  @container(max-width:465px){.pace,.clock{grid-column:1/-1}}
  @container(max-width:394px){.check{grid-column:1/-1}}
</style>
