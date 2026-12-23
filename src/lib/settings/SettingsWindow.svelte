<script lang="ts">
  // Settings float beside the campaign, like Obsidian's, and can move to another screen.
  import {app} from '../store.svelte';
  import {floating} from '../floating.svelte';
  import {focusPane} from '../panes.svelte';
  import FloatWindow from '../components/FloatWindow.svelte';
  import SettingsBody from './SettingsBody.svelte';
  // A link to a settings page brings the window forward, wherever it is.
  $effect(()=>{if(app.settingsOpen&&!focusPane('settings'))floating.front='settings'});
</script>
<FloatWindow id="settings" title="Settings" width={1120} height={820} least={{w:460,h:320}} apart={app.prefs.settingsWindow} close={()=>app.settingsOpen=null}>
  <SettingsBody/>
</FloatWindow>
