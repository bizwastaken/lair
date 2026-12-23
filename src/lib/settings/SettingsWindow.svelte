<script lang="ts">
  // Settings float above the campaign, like Obsidian's, and can move to a window of their own.
  import {onMount,tick} from 'svelte';
  import {app} from '../store.svelte';
  import {detached,panes} from '../panes.svelte';
  import WindowPane from '../components/WindowPane.svelte';
  import SettingsBody from './SettingsBody.svelte';
  let docking=false;
  let closing=false;
  const close=()=>{closing=true;app.settingsOpen=null};
  function pop(){
    if(detached.settings)docking=true;
    panes.get('settings')?.toggle();
  }
  // Closing the separate window closes settings. Its Dock button brings them back here instead.
  function returned(){
    if(docking)docking=false;
    else if(!closing)close();
  }
  onMount(()=>{
    const before=document.activeElement as HTMLElement|null;
    if(app.prefs.settingsWindow)void tick().then(()=>{if(!detached.settings)panes.get('settings')?.toggle()});
    return ()=>before?.focus?.();
  });
</script>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" class:away={detached.settings} onclick={e=>{if(e.target===e.currentTarget)close()}}>
  <div class="window" role="dialog" aria-modal={!detached.settings} aria-label="Settings">
    <WindowPane id="settings" title="Settings" wide onreturn={returned}>
      <SettingsBody {close} {pop}/>
    </WindowPane>
  </div>
</div>
<style>
  .scrim{position:fixed;inset:0;z-index:90;display:grid;place-items:center;background:color-mix(in srgb,black 42%,transparent)}
  .scrim.away{display:none}
  .window{width:min(1120px,calc(100vw - 48px));height:min(820px,calc(100dvh - 56px));display:flex;overflow:hidden;background:var(--bg-note);
    border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  @media(prefers-reduced-motion:no-preference){.window{animation:rise .1s ease-out}}
  @keyframes rise{from{opacity:.5;transform:translateY(4px) scale(.99)}}
</style>
