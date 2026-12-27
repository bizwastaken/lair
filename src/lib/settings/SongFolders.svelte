<script lang="ts">
  import {library} from '../tools/library.svelte';
  import {soundbar} from '../tools/soundbar.svelte';
  import MusicFolders from '../widgets/sound/MusicFolders.svelte';
  import Group from './Group.svelte';
  import Row from './Row.svelte';
  $effect(()=>void library.load());
</script>
<Group title="Your music">
<Row label="Audio folders" hint="Each subfolder becomes a group of tracks. In Soundbar, select Manage audio folders to rename, categorise or hide groups.">
  <button class="btn" onclick={()=>soundbar.chooseFolder()}>Add a folder</button>
</Row>
<div class="folders"><MusicFolders heading={false}/></div>
</Group>
<style>.folders{padding-bottom:14px;font-size:13px}</style>
