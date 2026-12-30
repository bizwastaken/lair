<script lang="ts">
  import { app } from '../../store.svelte';
  import { sound, type Playing } from '../../tools/audio.svelte';
  import { soundbar } from '../../tools/soundbar.svelte';
  import type { Channel } from '../../tools/moods';
  import type { SoundRow } from '../../tools/soundPage';
  import { showMenu } from '../../contextmenu.svelte';
  import Icon from '../../components/Icon.svelte';
  import SongLength from './SongLength.svelte';

  let { row, channel, tiles = false, current }: { row: SoundRow; channel: Channel; tiles?:boolean; current?:Playing } = $props();
  // A song being played by a playlist must control the live playlist, not an idle duplicate.
  const playing = $derived(current ?? sound.isOn(row.key) ?? (row.track && sound.playing.find(p => p.track.rel === row.key)));
  const key = $derived(playing?.key ?? row.key);
  const pref = $derived(playing ?? sound.pref(key));
  const action = $derived(!playing ? 'Play' : playing.paused ? 'Resume' : 'Pause');
  const removed = $derived(row.track && soundbar.isAdded(row.track) ? row.track : undefined);
  const glyph = $derived(playing ? (playing.paused ? 'play' : 'audio-lines') : row.list ? 'list' : channel === 'background' ? 'music' : 'wind');
  function play() {
    if (playing) sound.togglePause(key);
    else if (row.list) sound.toggleList(key, row.name, row.list, channel);
    else sound.toggleTrack(row.track, channel);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(row.name);
      app.notify('Track name copied.');
    } catch { app.notify('Could not copy the track name.', 'error'); }
  }
  function options(e: MouseEvent) {
    const track = removed;
    showMenu(e, [
      { head: row.name, icon: glyph },
      { label: action, icon: action === 'Pause' ? 'pause' : 'play', run: play },
      { label: 'Loop', icon: 'repeat', on: pref.loop, run: () => sound.setLoop(key, !pref.loop) },
      { label: 'Reset volume to 100%', icon: 'rotate-ccw', run: () => sound.setTrackVolume(key, 1) },
      ...(track ? [{ sep: true as const }, { label: 'Remove from campaign', icon: 'trash-2', danger: true, confirm: true, run: () => soundbar.removeSong(track) }] : []),
    ]);
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="track" class:tiles class:live={!!playing} oncontextmenu={options}>
  <button class="title" title={action + ' ' + row.name} aria-label={action + ' ' + row.name} onclick={play}>
    <span class="mark"><Icon name={glyph} size={tiles ? 26 : 14}/></span>
    <span class="name">{row.name}</span>
    <small>{#if row.track}<SongLength track={row.track}/>{:else}{row.list.length} tracks{/if}</small>
  </button>
  <div class="controls">
    <button title="Copy track name" aria-label={'Copy name of ' + row.name} onclick={copy}><Icon name="copy" size={14}/></button>
    <button title={pref.loop ? 'Turn off repeat' : 'Repeat playback'} aria-label={'Loop ' + row.name} aria-pressed={pref.loop} onclick={() => sound.setLoop(key,!pref.loop)}><Icon name="repeat" size={14}/></button>
    <button class="stop" disabled={!playing} aria-label={'Stop ' + row.name} onclick={() => sound.stop(key)}>Stop</button>
    <input type="range" aria-label={row.name + ' volume'} title={Math.round(pref.volume*100)+'%'} min="0" max="1" step="0.01" value={pref.volume}
      oninput={e => sound.setTrackVolume(key,e.currentTarget.valueAsNumber,false)} onchange={e => sound.setTrackVolume(key,e.currentTarget.valueAsNumber)}/>
    <button title="Track settings" aria-label={'Settings for ' + row.name} onclick={options}><Icon name="settings-2" size={14}/></button>
  </div>
</div>

<style>
  .track { min-width:0; padding:6px 9px; background:var(--bg-raised); border:1px solid var(--line); border-radius:var(--radius-sm); }
  .track:hover { border-color:var(--line-strong); }
  .track.live { background:var(--accent-soft); border-color:var(--accent); }
  .title { display:flex; align-items:center; gap:8px; color:var(--ink); width:100%; min-height:24px; font-size:13px; text-align:left; }
  .mark { color:var(--accent); display:flex; align-items:center; flex:none; }
  .name { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-width:0; font-weight:500; }
  small { font-size:11px; color:var(--ink-2); font-variant-numeric:tabular-nums; }
  .controls { display:flex; gap:4px; align-items:center; margin:3px 0 0 22px; }
  .controls button { display:grid; place-items:center; height:26px; min-width:24px; flex:none; font-size:11.5px; color:var(--ink-2); border-radius:var(--radius-sm); }
  .controls .stop { border:1px solid var(--line-strong); padding:0 7px; font-weight:550; }
  .controls button[aria-pressed=true], .controls button:hover:enabled { background:var(--accent-soft); color:var(--accent); }
  .controls button:disabled { opacity:.48; }
  .controls input { flex:1; min-width:24px; margin:0 3px; cursor:pointer; accent-color:var(--accent); }
  .title:hover .name { color:var(--accent); }
  .tiles .title { flex-direction:column; gap:4px; padding:7px 0 4px; }
  .tiles .name { max-width:100%; }
  .tiles .controls { margin-left:0; gap:1px; }
  .tiles .controls button { min-width:22px; }
  .tiles .stop { padding:0 4px; }
  @container soundbar (max-width:300px) {
    .controls { margin-left:0; gap:1px; }
    .track { padding:5px 6px; }
  }
</style>
