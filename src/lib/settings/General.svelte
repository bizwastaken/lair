<script lang="ts">
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {updates} from '../updates.svelte';
  import Row from './Row.svelte';
  import Switch from './Switch.svelte';
  const status=$derived(updates.error||(updates.found?updates.found.title+' is ready.':updates.last?'There is nothing newer to download.':''));
</script>
<h2>General</h2>
<Row label={'Gamemaster '+__APP_VERSION__} hint={'Built '+new Date(__BUILD_TIME__).toLocaleDateString()+(updates.last?'. Last checked '+new Date(updates.last).toLocaleString():'')}>
  <button class="btn small" onclick={()=>api.openReleases().catch(()=>app.notify('Open github.com/bizwastaken/lair/releases in your browser.'))}>GitHub releases ↗</button>
  <button class="btn small primary" disabled={updates.checking} onclick={()=>updates.check()}>{updates.checking?'Checking…':'Check for updates'}</button>
</Row>
{#if status}<p class="lead" role="status">{status}</p>{/if}
<Row label="Check for updates when Gamemaster starts" hint="Look on GitHub for a newer version, and ask whether to install it. Nothing is installed without your approval.">
  <Switch on={updates.auto} label="Check for updates at startup" change={on=>updates.enable(on)}/>
</Row>
