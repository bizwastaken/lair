<script lang="ts">
  import {app} from '../store.svelte';
  import {library} from '../tools/library.svelte';
  import {leveller} from '../tools/leveller.svelte';
  import Group from './Group.svelte';
  import Row from './Row.svelte';
  library.load();
  const tracks=$derived(library.music.filter(g=>g.channel==='background'?app.prefs.levelMusic:app.prefs.levelAmbience).flatMap(g=>[...g.tracks,...g.playlists.flatMap(p=>p.tracks)]));
  const levels=$derived(tracks.map(t=>leveller.known(t.rel)));
  const done=$derived(levels.filter(l=>l!==undefined).length);
  const failed=$derived(levels.filter(l=>l===null).length);
  const n=(v:number)=>v.toLocaleString();
  const text=$derived(!tracks.length?'No tracks to level.':`${n(done)} of ${n(tracks.length)} measured.${failed?` ${n(failed)} couldn't be read.`:''} A song is measured the first time it plays. Measuring them all ahead of time can take half an hour or more for a big library, and you can keep working.`);
</script>
<Group title="Even volume" text="Gamemaster measures each song so quiet and loud ones play at the same volume.">
<Row label="Measured songs" hint={text}>
  {#if leveller.left}<button class="btn" onclick={()=>leveller.stop()}>Stop measuring</button>
  {:else}
    {#if done}<button class="btn" onclick={()=>leveller.forget().catch(()=>app.notify('Could not clear the measurements.','error'))}>Start over</button>{/if}
    <button class="btn" disabled={done===tracks.length} onclick={()=>leveller.measureAll(tracks)}>Measure all</button>
  {/if}
</Row>
</Group>
