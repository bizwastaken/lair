<script lang="ts">
  import {threadFeed} from '../threadFeed.svelte';
  import ThreadsPanel from '../components/ThreadsPanel.svelte';
  const feed=threadFeed();
</script>
<ThreadsPanel docked items={feed.threads} loaded={feed.loaded} failed={feed.failed} retry={feed.retry}/>
