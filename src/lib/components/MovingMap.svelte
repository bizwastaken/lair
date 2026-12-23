<script lang="ts" module>
  // A map is drawn again when something on it changes. Carry on where it was, not from the start.
  const places=new Map<string,{time:number;at:number}>();
  const told=new Set<string>();
</script>
<script lang="ts">
  // A map that moves, filling whatever it is put in. Its still picture lies underneath, so there is always a map to see.
  // It is ordinary HTML and not part of an SVG: Safari's engine, which the Mac app uses, misplaces video inside one.
  import {app} from '../store.svelte';
  import {mapStill} from '../mapFile';
  import {isFilm} from '../moving';
  let {image,playing=true,tint='',strength=0}:{image:string;playing?:boolean;/** The map's light. */ tint?:string;strength?:number}=$props();
  const src=$derived(app.asset(image));

  function failed(){
    if(told.has(image))return;
    told.add(image);
    app.notify('This map can’t move on this computer, so it stays still. An MP4 (H.264) video plays on both Windows and Mac.','error');
  }
  function run(video:HTMLVideoElement){
    const from=src,left=places.get(from);
    let again:ReturnType<typeof setTimeout>;
    const play=()=>void video.play().catch(()=>{});
    // Moving to the player screen's window, or that window being covered, can pause it.
    const paused=()=>{clearTimeout(again);again=setTimeout(play,300)};
    video.muted=true;
    if(left&&Date.now()-left.at<2000)video.currentTime=left.time;
    video.addEventListener('pause',paused);
    play();
    return ()=>{
      clearTimeout(again);
      video.removeEventListener('pause',paused);
      places.set(from,{time:video.currentTime,at:Date.now()});
      // Let go of the file, or a large one stays open and in memory.
      video.pause();video.removeAttribute('src');video.load();
    };
  }
</script>
<div class="moving" aria-hidden="true">
  <img src={mapStill(image)} alt="" draggable="false"/>
  {#if playing}
    {#key src}
      {#if isFilm(image)}<video {src} muted loop autoplay playsinline disablepictureinpicture disableremoteplayback onerror={failed} {@attach run}></video>
      {:else}<img {src} alt="" draggable="false"/>{/if}
    {/key}
  {/if}
  {#if tint}<div class="tint" style:background={tint} style:opacity={strength/100}></div>{/if}
</div>
<style>
.moving{position:absolute;inset:0;isolation:isolate;overflow:hidden;pointer-events:none}
.moving>*{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;object-fit:fill}
.tint{mix-blend-mode:multiply}
</style>
