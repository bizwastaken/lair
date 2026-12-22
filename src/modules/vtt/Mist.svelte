<script lang="ts">
  // The fog mask, shared by the DM's map and the player screen.
  import type {Scene,Stroke} from './scene';
  let {id,scene,height,live}:{id:string;scene:Scene;height:number;live?:Stroke}=$props();
</script>
<mask {id} maskUnits="userSpaceOnUse" x="0" y="0" width="1200" {height}>
  <rect width="1200" {height} fill={scene.fog?'white':'black'}/>
  {#each live?[...scene.strokes,live]:scene.strokes as stroke}
    {@const ink=stroke.reveal?'black':'white'}
    <path d={stroke.path} fill={stroke.area?ink:'none'} stroke={ink} stroke-width={stroke.radius*2} stroke-linecap="round" stroke-linejoin="round"/>
  {/each}
</mask>
