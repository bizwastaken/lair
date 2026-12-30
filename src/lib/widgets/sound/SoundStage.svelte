<script lang="ts">
  import { sound } from '../../tools/audio.svelte';
  import { soundbar } from '../../tools/soundbar.svelte';
  import { formatTime } from '../../tools/loudness';
  import Icon from '../../components/Icon.svelte';
  import SoundRow from './SoundRow.svelte';
  import LuteString from '../LuteString.svelte';

  let tick = $state(0);
  $effect(() => {
    if (!sound.playing.length) return;
    const id = setInterval(() => tick++, 500);
    return () => clearInterval(id);
  });
  const position = (key: string, _tick: number) => sound.position(key);
</script>

<section aria-label="Now playing">
  {#if !sound.playing.length}<p>No tracks are playing.</p>{/if}
  {#each ['background','ambience'] as const as channel}
    {@const active = soundbar.playing(channel)}
    {@const title = channel === 'background' ? 'Background' : 'Ambience'}
    {#if active.length}
      <header>
        <h3>{title}</h3>
        {#if active.length > 1}<button class="btn small" onclick={() => soundbar.toggle(channel)}>{active.some(p => !p.paused) ? 'Pause' : 'Resume'}</button>{/if}
        <button class="btn small" onclick={() => soundbar.stop(channel)}>Stop {channel}</button>
      </header>
      {#each active as p (p.key)}
        {@const at = position(p.key,tick)}
        {#if p.list}<small>{p.title} · {p.list.index+1} of {p.list.tracks.length}</small>{/if}
        <SoundRow current={p} {channel} row={{ key:p.key, name:p.track.name, track:p.track }}/>
        <div class="seek">
          <button aria-label={'Previous track before ' + p.track.name} title="Previous track" onclick={() => soundbar.step(p,-1)}><Icon name="skip-back" size={15}/></button>
          <button aria-label={(p.paused ? 'Resume ' : 'Pause ') + p.track.name} onclick={() => sound.togglePause(p.key)}><Icon name={p.paused ? 'play' : 'pause'} size={15}/></button>
          <button aria-label={'Next track after ' + p.track.name} title="Next track" onclick={() => soundbar.step(p,1)}><Icon name="skip-forward" size={15}/></button>
          <small>{formatTime(at.time)}</small>
          <LuteString id={p.key} label={'Position in ' + p.track.name} value={at.time} max={at.length || 1} step={1} set={v => sound.seek(p.key,v)}/>
        </div>
      {/each}
    {/if}
  {/each}
</section>

<style>
  header,.seek { display:flex; align-items:center; gap:6px; margin:5px 0 9px; }
  h3 { flex:1; margin:0; font:600 17px var(--font-display); }
  header .btn { font-size:12px; }
  .seek { background:var(--binding); color:var(--on-art); padding:3px 9px; border-radius:var(--radius-sm); margin-bottom:16px; }
  .seek :global(.string) { flex:1; }
  .seek button { display:grid; place-items:center; height:26px; width:24px; color:var(--on-art); }
  .seek button:hover { color:var(--brass); }
  small { font-size:12px; font-variant-numeric:tabular-nums; }
  p { color:var(--ink-2); }
</style>
