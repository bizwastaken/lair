<script lang="ts">
  // The fog mask, shared by the DM's map and the player screen.
  import type {Scene,Stroke} from './scene';
  let {id,scene,height,live}:{id:string;scene:Scene;height:number;live?:Stroke}=$props();
</script>
<!-- Reaches past the map, or its edges would show as thin lines on the TV. -->
<mask {id} maskUnits="userSpaceOnUse" x="-4" y="-4" width="1208" height={height+8}>
  <rect x="-4" y="-4" width="1208" height={height+8} fill={scene.fog?'white':'black'}/>
  {#each live?[...scene.strokes,live]:scene.strokes as stroke}
    {@const ink=stroke.reveal?'black':'white'}
    <path d={stroke.path} fill={stroke.area?ink:'none'} stroke={ink} stroke-width={stroke.radius*2} stroke-linecap="round" stroke-linejoin="round"/>
  {/each}
</mask>
