<script lang="ts">
  // Where the songs come from. Taking a folder away here leaves its files alone.
  import { app } from '../../store.svelte';
  import { library } from '../../tools/library.svelte';
  import { soundbar } from '../../tools/soundbar.svelte';
  let { heading = true }: { heading?: boolean } = $props();
  const added = $derived(library.music.some((g) => g.key.startsWith('added/')));
  const shared = $derived(library.music.some((g) => !/^(added|music)\//.test(g.key)));
</script>
<div class="places">
  {#if heading}<h3>Where your songs come from</h3>{/if}
  {#if shared}<div><span title={app.device.library ?? ''}>{app.device.library ?? 'Shared assets folder'}<small>Shared assets folder</small></span><button class="btn small" onclick={() => (app.settingsOpen = { tab: 'campaign' })}>Change</button></div>{/if}
  {#each app.device.music ?? [] as path (path)}
    <div><span title={path}>{path}<small>Plays from where it is</small></span><button class="btn small" title="Stop using this folder. Its files stay where they are." onclick={() => soundbar.removeFolder(path)}>Remove</button></div>
  {/each}
  {#if added}<div><span>Songs you added<small>Kept with this campaign. Right-click one in its list to remove it.</small></span></div>{/if}
  {#if !library.music.length}<p>No music yet.</p>{/if}
</div>
<style>
  .places { display: grid; gap: 8px; }
  h3 { margin: 0; font: 600 16px var(--font-display); color: var(--ink); }
  p { margin: 0; color: var(--ink-2); }
  .places div { display: flex; align-items: center; gap: 10px; min-width: 0; }
  span { flex: 1; min-width: 0; font-size: 13px; color: var(--ink); overflow-wrap: anywhere; }
  small { display: block; font-size: 12px; color: var(--ink-2); }
  .btn { flex: none; }
</style>
