<script lang="ts">
  // Read only once a row has stayed on screen for a moment, so scrolling past costs nothing.
  import { songLength } from '../../tools/audio.svelte';
  import { formatTime } from '../../tools/loudness';
  import type { Track } from '../../tools/moods';
  let { track }: { track: Track } = $props();
  let length = $state(0);
  $effect(() => {
    let here = true;
    const wait = setTimeout(() => void songLength(track).then((s) => { if (here) length = s; }), 200);
    return () => { here = false; clearTimeout(wait); };
  });
</script>
{length ? formatTime(length) : ''}
