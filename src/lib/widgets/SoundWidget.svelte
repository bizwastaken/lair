<script lang="ts">
  // Soundbar: the Music Player folder from the shared library, laid out like the
  // owner's Obsidian soundboard: two levelled volumes, what's playing, then the music.
  import { app } from '../store.svelte';
  import { songLength, sound, type Playing } from '../tools/audio.svelte';
  import { formatTime } from '../tools/loudness';
  import { library, type Channel, type MusicGroup, type Track } from '../tools/library.svelte';

  const CHANNELS: { id: Channel; name: string }[] = [{ id: 'background', name: 'Background' }, { id: 'ambience', name: 'Ambience' }];
  const PAGE = 48;
  library.load();
  let channel = $state<Channel>('background');
  let folder = $state<Record<Channel, string>>({ background: '', ambience: '' });
  let q = $state('');
  let shown = $state(PAGE);
  let tick = $state(0);
  $effect(() => {
    if (!sound.playing.length) return;
    const t = setInterval(() => tick++, 500);
    return () => clearInterval(t);
  });

  const inChannel = $derived(library.music.filter((g) => g.channel === channel));
  // A folder that has gone from the drive falls back to showing everything.
  const chosen = $derived(inChannel.some((g) => g.key === folder[channel]) ? folder[channel] : '');
  const wanted = $derived(q.trim().toLowerCase());
  const all = (g: MusicGroup) => [...g.tracks, ...g.playlists.flatMap((p) => p.tracks)];
  const matching = $derived(inChannel.filter((g) => !chosen || g.key === chosen).map((g) => {
    const hit = (name: string) => !wanted || (g.name + ' ' + name).toLowerCase().includes(wanted);
    return { g, playlists: g.playlists.filter((p) => hit(p.name) || p.tracks.some((t) => hit(t.name))), tracks: g.tracks.filter((t) => hit(t.name)) };
  }).filter((m) => m.playlists.length + m.tracks.length));
  const total = $derived(matching.reduce((n, m) => n + m.playlists.length + m.tracks.length, 0));
  const visible = $derived.by(() => {
    let room = shown;
    return matching.flatMap((m) => {
      if (room <= 0) return [];
      const playlists = m.playlists.slice(0, room);
      room -= playlists.length;
      const tracks = m.tracks.slice(0, Math.max(0, room));
      room -= tracks.length;
      return [{ g: m.g, playlists, tracks }];
    });
  });
  /** Read again on every tick. */
  const position = (key: string, _tick: number) => sound.position(key);
  const reset = () => (shown = PAGE);
  const signed = (db: number) => (db < 0 ? '−' : '+') + Math.abs(db).toFixed(1);
  const about = (p: Playing) => [
    p.list ? `${p.title}, ${p.list.index + 1} of ${p.list.tracks.length}` : CHANNELS.find((c) => c.id === p.channel)!.name,
    p.level && (p.level.measuring ? 'levelling…' : `levelled ${signed(p.level.db)} dB`),
  ].filter(Boolean).join(' · ');

  type Mix = { name: string; music: string[]; ambience: string[]; musicVol: number; ambienceVol: number };
  let mixName = $state('');
  let presetsOpen = $state(false);
  const mixes = $derived((app.settings.soundMixes as Mix[] | undefined) ?? []);
  function saveMix() {
    const name = mixName.trim();
    if (!name || mixes.some((m) => m.name.toLowerCase() === name.toLowerCase())) return app.notify('Choose a new preset name.', 'error');
    const music = sound.playing.find((p) => p.channel === 'background');
    const queue = !music ? [] : music.list ? [...music.list.tracks.slice(music.list.index), ...music.list.tracks.slice(0, music.list.index)] : [music.track];
    const ambience = sound.playing.filter((p) => p.channel === 'ambience').map((p) => p.track.rel);
    app.setSetting('soundMixes', [...mixes, { name, music: queue.map((t) => t.rel), ambience, musicVol: sound.volumes.background, ambienceVol: sound.volumes.ambience }]);
    mixName = '';
  }
  function recall(mix: Mix) {
    const tracks = new Map(library.music.flatMap(all).map((t) => [t.rel, t]));
    if ([...mix.music, ...mix.ambience].some((rel) => !tracks.has(rel))) return app.notify('A preset track is missing. Check your library.', 'error');
    const music = mix.music.map((rel) => tracks.get(rel)!);
    const keep = new Set(mix.ambience);
    for (const p of sound.playing) if (!keep.has(p.key)) sound.stop(p.key);
    sound.setVolume('background', mix.musicVol);
    sound.setVolume('ambience', mix.ambienceVol);
    if (music.length === 1) sound.toggleTrack(music[0], 'background');
    else sound.toggleList('mix/' + mix.name, mix.name, music, 'background', false);
    for (const rel of keep) if (!sound.isOn(rel)) sound.toggleTrack(tracks.get(rel)!, 'ambience');
  }
</script>

{#snippet row(t: Track, c: Channel)}
  {@const on = sound.isOn(t.rel)}
  <button class="track" class:on aria-pressed={!!on} title={on ? 'Stop' : 'Play'} onclick={() => sound.toggleTrack(t, c)}>
    <span>{t.name}</span>
    <small>{#if on}{on.paused ? 'Paused' : 'Playing'}{:else}{#await songLength(t) then s}{s ? formatTime(s) : ''}{/await}{/if}</small>
  </button>
{/snippet}

<div class="snd">
  <div class="mixer">
    {#each CHANNELS as c (c.id)}
      <label for={'vol-' + c.id}>{c.name}</label>
      <input id={'vol-' + c.id} type="range" min="0" max="1" step="0.01" value={sound.volumes[c.id]} oninput={(e) => sound.setVolume(c.id, e.currentTarget.valueAsNumber)} />
      <output>{Math.round(sound.volumes[c.id] * 100)}</output>
      <button class="chip" class:on={sound.levelled(c.id)} aria-pressed={sound.levelled(c.id)} aria-label={'Level ' + c.name.toLowerCase()}
        title={sound.levelled(c.id) ? `Every ${c.name.toLowerCase()} track plays at the same loudness. Click to turn off.` : `${c.name} tracks play at their own loudness. Click to level them.`}
        onclick={() => sound.setLevelled(c.id, !sound.levelled(c.id)).catch(() => app.notify('Could not save that setting.', 'error'))}>Level</button>
    {/each}
  </div>

  {#if sound.playing.length}
    <div class="playing">
      <div class="head"><h4>Now playing</h4><button class="btn small" onclick={() => sound.stopAll()}>Stop all</button></div>
      {#each sound.playing as p (p.key)}
        {@const at = position(p.key, tick)}
        <div class="card" class:paused={p.paused}>
          <div class="title"><strong title={p.track.name}>{p.track.name}</strong><small>{formatTime(at.time)}{at.length ? ' / ' + formatTime(at.length) : ''}</small></div>
          <small>{about(p)}</small>
          {#if p.channel === 'background'}
            <input type="range" aria-label={'Position in ' + p.track.name} min="0" max={at.length || 1} step="1" value={at.time} onchange={(e) => sound.seek(p.key, e.currentTarget.valueAsNumber)} />
          {/if}
          <div class="controls">
            {#if p.list}<button class="btn small" onclick={() => sound.skip(p.key, -1)}>Back</button>{/if}
            <button class="btn small" onclick={() => sound.togglePause(p.key)}>{p.paused ? 'Resume' : 'Pause'}</button>
            {#if p.list}<button class="btn small" onclick={() => sound.skip(p.key, 1)}>Next</button>{/if}
            <button class="btn small" class:lit={p.loop} aria-pressed={p.loop} onclick={() => sound.setLoop(p.key, !p.loop)}>Loop</button>
            <button class="btn small" onclick={() => sound.stop(p.key)}>Stop</button>
            <input type="range" title="Volume of this track" aria-label={p.track.name + ' volume'} min="0" max="1" step="0.01" value={p.volume}
              oninput={(e) => sound.setTrackVolume(p.key, e.currentTarget.valueAsNumber, false)} onchange={(e) => sound.setTrackVolume(p.key, e.currentTarget.valueAsNumber)} />
          </div>
        </div>
      {/each}
    </div>
  {/if}

  <div class="tabs">
    {#each CHANNELS as c (c.id)}<button class:on={channel === c.id} aria-pressed={channel === c.id} onclick={() => { channel = c.id; reset(); }}>{c.name}</button>{/each}
    <button class="presets" class:on={presetsOpen} aria-expanded={presetsOpen} onclick={() => (presetsOpen = !presetsOpen)}>Presets{mixes.length ? ` (${mixes.length})` : ''}</button>
  </div>
  {#if presetsOpen}
    <div class="mixes">
      <form onsubmit={(e) => { e.preventDefault(); saveMix(); }}>
        <input class="input" placeholder="Name what's playing" aria-label="Preset name" bind:value={mixName} />
        <button class="btn" disabled={!mixName.trim() || !sound.playing.length}>Save</button>
      </form>
      {#each mixes as mix (mix.name)}
        <div><button class="btn" onclick={() => recall(mix)}>{mix.name}</button>
          <button class="btn" aria-label={'Remove ' + mix.name} onclick={() => app.setSetting('soundMixes', mixes.filter((m) => m !== mix))}>Remove</button></div>
      {/each}
    </div>
  {/if}

  {#if library.status !== 'ready'}
    <p class="muted">Reading your music folder…</p>
  {:else if !library.music.length}
    <p class="muted">No music found. Set your shared library folder (the one with <b>Music Player</b> in it) in <button class="lnk" onclick={() => (app.settingsOpen = { tab: 'campaign' })}>Settings</button>.</p>
  {:else}
    <div class="find">
      <select class="input" aria-label="Folder" value={chosen} onchange={(e) => { folder[channel] = e.currentTarget.value; reset(); }}>
        <option value="">All folders</option>
        {#each inChannel as g (g.key)}<option value={g.key}>{g.name}</option>{/each}
      </select>
      <input class="input" type="search" placeholder="Find music" aria-label="Find music" bind:value={q} oninput={reset} />
    </div>
    <div class="groups">
      {#each visible as { g, playlists, tracks } (g.key)}
        {@const everything = 'all:' + g.key}
        <div class="head">
          <h4>{g.name} <span class="muted">{all(g).length}</span></h4>
          {#if channel === 'background'}<button class="btn small" title="Plays this folder shuffled" onclick={() => sound.toggleList(everything, g.name, all(g), channel, true)}>{sound.isOn(everything) ? 'Stop' : 'Shuffle all'}</button>{/if}
        </div>
        {#each playlists as pl (pl.key)}
          {@const on = sound.isOn(pl.key)}
          <button class="track list" class:on aria-pressed={!!on} title={on ? 'Stop' : 'Play'} onclick={() => sound.toggleList(pl.key, pl.name, pl.tracks, channel)}>
            <span>{pl.name}</span><small>{on?.list ? `${on.list.index + 1} of ${pl.tracks.length}` : `Playlist, ${pl.tracks.length}`}</small>
          </button>
        {/each}
        {#each tracks as t (t.rel)}{@render row(t, channel)}{/each}
      {:else}
        <p class="muted">Nothing here matches.</p>
      {/each}
      {#if total > shown}<button class="btn small more" onclick={() => (shown += PAGE)}>Show more ({(total - shown).toLocaleString()} left)</button>{/if}
    </div>
  {/if}
</div>

<style>
  .snd { display: flex; flex-direction: column; gap: 10px; height: 100%; font-size: 13px; }
  input[type='range'] { min-width: 0; width: 100%; accent-color: var(--accent); }
  small, output { font-size: 12px; color: var(--ink-3); font-variant-numeric: tabular-nums; }
  .mixer { flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr) 24px auto; align-items: center; gap: 6px 8px; }
  .mixer label { font-weight: 550; color: var(--ink); }
  .mixer output { text-align: right; }
  .playing { flex: 0 1 auto; min-height: 96px; max-height: 45%; overflow: auto; display: flex; flex-direction: column; gap: 6px; }
  .head { display: flex; align-items: center; gap: 8px; }
  h4 { flex: 1; min-width: 0; margin: 0; font: 600 13px var(--font-ui); color: var(--ink-2); }
  h4 span { font-weight: 400; }
  .card { flex: none; display: flex; flex-direction: column; gap: 3px; padding: 8px 10px; border: 1px solid var(--line); border-left: 3px solid var(--accent); border-radius: var(--radius-sm); }
  .card.paused { opacity: 0.75; }
  .title { display: flex; align-items: baseline; gap: 8px; }
  .title strong { flex: 1; min-width: 0; font-weight: 600; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .controls { display: flex; align-items: center; gap: 4px; margin-top: 3px; }
  .controls .btn { padding-inline: 7px; }
  .controls input { flex: 1; margin-left: 4px; }
  .lit { color: var(--accent); border-color: var(--accent); }
  .tabs { flex: none; display: flex; border-bottom: 1px solid var(--line); }
  .tabs button { padding: 6px 10px; margin-bottom: -1px; color: var(--ink-3); border-bottom: 2px solid transparent; }
  .tabs button.on { color: var(--ink); border-bottom-color: var(--accent); }
  .tabs .presets { margin-left: auto; }
  .mixes { max-height: 150px; overflow: auto; flex: none; }
  .mixes div, .mixes form { display: flex; gap: 6px; margin-bottom: 4px; }
  .mixes input, .mixes div button:first-child { min-width: 0; flex: 1; }
  .find { flex: none; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
  .find .input { min-width: 0; width: 100%; }
  .groups { flex: 1; min-height: 120px; overflow: auto; }
  .groups .head { padding: 10px 0 4px; }
  .groups .head:first-child { padding-top: 0; }
  p { margin: 0; }
  .lnk { color: var(--accent); text-decoration: underline; }
  .track { display: flex; align-items: baseline; gap: 10px; width: 100%; padding: 5px 8px; border-radius: 6px; color: var(--ink-2); text-align: left; }
  .track span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .track:hover { background: color-mix(in srgb, var(--ink) 5%, transparent); color: var(--ink); }
  .track.list span { font-weight: 550; color: var(--ink); }
  .track.on, .track.on span, .track.on small { color: var(--accent); }
  .track.on { background: var(--accent-soft); }
  .more { margin: 10px 0; }
</style>
