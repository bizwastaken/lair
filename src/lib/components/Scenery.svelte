<script lang="ts">
  // The battlemap's blurred scenery and dots, behind the other pages you move around on.
  import SceneryBackdrop from '../../modules/vtt/SceneryBackdrop.svelte';
  import {sceneryPicture} from '../../modules/vtt/scenery';
  let {x=0,y=0}:{x?:number;y?:number}=$props();
</script>
<SceneryBackdrop picture={sceneryPicture('valley')} {x} {y}/>
