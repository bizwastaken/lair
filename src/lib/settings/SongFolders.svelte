<script lang="ts">
  import {library} from '../tools/library.svelte';
  import {soundbar} from '../tools/soundbar.svelte';
  import MusicFolders from '../widgets/sound/MusicFolders.svelte';
  import Row from './Row.svelte';
  $effect(()=>void library.load());
</script>
<h3>Your music</h3>
<Row label="Folders of songs" hint="Any folder works, and each folder inside it becomes a mood. Rename, sort or hide moods under Add music in the Soundbar.">
  <button class="btn" onclick={()=>soundbar.chooseFolder()}>Add a folder</button>
</Row>
<MusicFolders heading={false}/>
