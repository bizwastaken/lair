<script lang="ts">
  import { app } from '../store.svelte';
  import { sidekickIcon, sidekickIcons, type SidekickIcon } from '../tools/sidekickIcons';
  import SidekickMascot from './SidekickMascot.svelte';

  const chosen = $derived(sidekickIcon(app.settings.sidekickIcon));
  const icons = Object.entries(sidekickIcons) as [SidekickIcon, string][];
</script>

<div class="icons" role="group" aria-label="Sidekick icon">
  {#each icons as [id, name]}
    <button aria-pressed={chosen===id} onclick={()=>app.setSetting('sidekickIcon', id)}>
      <span><SidekickMascot icon={id}/></span>{name}
    </button>
  {/each}
</div>

<style>
  .icons { display:flex; flex-wrap:wrap; justify-content:center; gap:6px; max-width:750px; }
  button { flex:1 0 max(86px,calc((100% - 36px)/7)); max-width:126px; display:flex; flex-direction:column; align-items:center; gap:6px; padding:10px 4px 8px; font-size:12px; color:var(--ink); background:var(--bg-raised); border:1px solid var(--line); border-radius:var(--radius-sm); }
  button:hover { border-color:var(--accent); }
  button[aria-pressed=true] { border-color:var(--accent); box-shadow:inset 0 0 0 1px var(--accent); }
  span { width:52px; height:52px; }
</style>
