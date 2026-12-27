<script lang="ts">
  import {library} from '../tools/library.svelte';
  import {soundbar} from '../tools/soundbar.svelte';
  import MusicFolders from '../widgets/sound/MusicFolders.svelte';
  import Group from './Group.svelte';
  import Row from './Row.svelte';
  $effect(()=>void library.load());
</script>
<Group title="Your music">
<Row label="Folders of songs" hint="Any folder works, and each folder inside it becomes a mood. Rename, sort or hide moods under Add music in the Soundbar.">
  <button class="btn" onclick={()=>soundbar.chooseFolder()}>Add a folder</button>
</Row>
<div class="folders"><MusicFolders heading={false}/></div>
</Group>
<style>.folders{padding-bottom:14px;font-size:13px}</style>
