<script lang="ts">
  // The battlemap's blurred scenery and dots, behind the other pages you move around on.
  // Its blur and dots follow the VTT's settings, so they all look like one place.
  import {app} from '../store.svelte';
  import SceneryBackdrop from '../../modules/vtt/SceneryBackdrop.svelte';
  import {sceneryPicture} from '../../modules/vtt/scenery';
  import {readTable} from '../../modules/vtt/tablePrefs';
  let {x=0,y=0}:{x?:number;y?:number}=$props();
  const table=$derived(readTable(app.settings.vttV1));
</script>
<SceneryBackdrop picture={sceneryPicture('valley')} blur={table.haze} dots={table.dots} {x} {y}/>
