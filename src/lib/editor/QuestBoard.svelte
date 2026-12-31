<script lang="ts">
  import {threadFeed} from '../threadFeed.svelte';
  import {app} from '../store.svelte';
  const feed=threadFeed();
  const open=$derived(feed.threads.filter(t=>t.kind==='Thread'&&!t.finished));
  const statuses=$derived(new Map(feed.sources.map(([id,status])=>[id,status])));
</script>
{#if feed.failed}
  <button class="btn small" onclick={feed.retry}>Retry loading quests</button>
{:else if feed.loaded&&open.length}
  <table>
    <thead><tr><th>Quest</th><th>Status</th><th>Goal</th></tr></thead>
    <tbody>
      {#each open as {note} (note.id)}
        <tr>
          <td><button onclick={e=>app.openPage(note.id,e)}>{note.title}</button></td>
          <td>{statuses.get(note.id)||'Open'}</td>
          <td>{note.summary||'—'}</td>
        </tr>
      {/each}
    </tbody>
  </table>
{:else}
  <small>{feed.loaded?'No open quests.':'Loading quests…'}</small>
{/if}
<style>
  table{border-collapse:collapse;width:100%;table-layout:fixed}
  small,th{color:var(--ink-2);font:500 13px var(--font-ui)}
  th,td{text-align:left;border-bottom:1px solid var(--line);padding:5px 10px;overflow-wrap:anywhere}
  th:first-child{width:30%}th:nth-child(2){width:22%}
  button{color:var(--link);text-align:left}button:hover{text-decoration:underline}
</style>
