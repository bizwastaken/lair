<script lang="ts">
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {updates} from '../updates.svelte';
  import Group from './Group.svelte';
  import Row from './Row.svelte';
  import Switch from './Switch.svelte';
  const status=$derived(updates.error||(updates.found?updates.found.title+' is ready.':updates.last?'There is nothing newer to download.':''));
</script>
<h2>General</h2>
<Group title="Updates">
<Row label={'Gamemaster '+__APP_VERSION__} hint={'Built '+new Date(__BUILD_TIME__).toLocaleDateString()+(updates.last?'. Last checked '+new Date(updates.last).toLocaleString():'')}>
  <button class="btn small" onclick={()=>api.openReleases().catch(()=>app.notify('Open github.com/bizwastaken/lair/releases in your browser.'))}>All versions ↗</button>
  <button class="btn small primary" disabled={updates.checking} onclick={()=>updates.check()}>{updates.checking?'Checking…':'Check for updates'}</button>
</Row>
{#if status}<p class="status" role="status">{status}</p>{/if}
<Row label="Check for updates at startup" hint="You are asked before anything is installed.">
  <Switch on={updates.auto} label="Check for updates at startup" change={on=>updates.enable(on)}/>
</Row>
</Group>
<style>.status{margin:-4px 0 12px;font-size:13px;color:var(--accent)}</style>
