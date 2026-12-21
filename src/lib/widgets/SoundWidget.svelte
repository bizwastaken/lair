<script lang="ts">
  // Soundbar: your Music Player folder from the shared library. Music plays one
  // group at a time (shuffled, crossfaded); ambience loops layer on top.
  import Icon from '../components/Icon.svelte';
  import { app } from '../store.svelte';
  import { sound } from '../tools/audio.svelte';
  import { library, type MusicGroup, type Track } from '../tools/library.svelte';

  library.load();
  let tab = $state<'background' | 'ambience'>('background');
  let q = $state('');
  let open = $state<string | null>(null);

  const groups = $derived(
    library.music.filter((g) => g.channel === tab && (!q.trim() || g.name.toLowerCase().includes(q.toLowerCase()) || g.tracks.some((t) => t.name.toLowerCase().includes(q.toLowerCase())))),
  );
  const shuffle = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((p, r) => p[0] - r[0]).map((p) => p[1]);
  const all = (g: MusicGroup) => [...g.tracks, ...g.playlists.flatMap((p) => p.tracks)];
  const layerOn = (key: string) => sound.layers.some((l) => l.key === key);

  type Mix = { name:string; music:string[]; ambience:string[]; musicVol:number; ambienceVol:number };
  let mixName = $state('');
  let presetsOpen = $state(false);
  const mixes = $derived((app.settings.soundMixes as Mix[] | undefined) ?? []);
  function saveMix() {
    const name = mixName.trim();
    if (!name || mixes.some(m => m.name.toLowerCase() === name.toLowerCase())) return app.notify('Choose a new preset name.', 'error');
    const paths = new Map(library.files.map(f => [f.url, f.rel]));
    const music = sound.now;
    const queue = music ? [...music.tracks.slice(music.index), ...music.tracks.slice(0,music.index)] : [];
    const relative = (track: Track) => paths.get(track.url) ?? '';
    const mix = { name, music:queue.map(relative), ambience:sound.layers.map(relative), musicVol:sound.musicVol, ambienceVol:sound.ambienceVol };
    if ([...mix.music,...mix.ambience].includes('')) return app.notify('Track missing from this library.', 'error');
    app.setSetting('soundMixes', [...mixes,mix]);
    mixName = '';
  }
  function recall(mix: Mix) {
    const tracks = new Map(library.files.filter(f => f.kind === 'audio').map(f => [f.rel,f.url]));
    if ([...mix.music,...mix.ambience].some(path => !tracks.has(path))) return app.notify('A preset track is missing. Check your library.', 'error');
    const resolve = (path:string) => ({ name:path.split('/').pop()!.replace(/\.[^.]+$/, ''), url:tracks.get(path)! });
    sound.stopAll();
    sound.setVolume('music', mix.musicVol);
    sound.setVolume('ambience', mix.ambienceVol);
    sound.play('mix/'+mix.name, mix.name, mix.music.map(resolve));
    for (const path of mix.ambience) {
      const track = resolve(path);
      const group = library.music.find(g => all(g).some(t => t.url === track.url));
      sound.toggleLayer(group?.key + '/' + track.name, track.name, track);
    }
  }

  function playGroup(g: MusicGroup) {
    sound.play(g.key, g.name, shuffle(all(g)));
  }
  function playTrack(g: MusicGroup, t: Track) {
    if (g.channel === 'ambience') return sound.toggleLayer(`${g.key}/${t.name}`, t.name, t);
    sound.play(`${g.key}/${t.name}`, t.name, [t]);
  }
</script>

<div class="snd">
  <div class="now" class:idle={!sound.now}>
    {#if sound.now}
      <div class="np">
        <span class="np-title">{sound.now.title}</span>
        <span class="np-track muted">{sound.now.tracks[sound.now.index]?.name}</span>
      </div>
      <button class="ib" title="Previous" onclick={() => sound.skip(-1)}><Icon name="skip-back" size={14} /></button>
      <button class="ib main" title={sound.now.paused ? 'Play' : 'Pause'} onclick={() => sound.toggle()}><Icon name={sound.now.paused ? 'play' : 'pause'} size={15} /></button>
      <button class="ib" title="Next" onclick={() => sound.skip(1)}><Icon name="skip-forward" size={14} /></button>
    {:else}
      <span class="muted np">Nothing playing</span>
    {/if}
    <button class="ib" title="Stop everything" onclick={() => sound.stopAll()} disabled={!sound.now && !sound.layers.length}><Icon name="square" size={13} /></button>
  </div>

  {#if sound.layers.length}
    <div class="layers">
      {#each sound.layers as l (l.key)}<span class="layer"><Icon name="wind" size={11} /> {l.name}</span>{/each}
    </div>
  {/if}

  <div class="vols">
    <label title="Music volume"><Icon name="music" size={12} /><input type="range" min="0" max="1" step="0.01" value={sound.musicVol} oninput={(e) => sound.setVolume('music', Number(e.currentTarget.value))} /></label>
    <label title="Ambience volume"><Icon name="wind" size={12} /><input type="range" min="0" max="1" step="0.01" value={sound.ambienceVol} oninput={(e) => sound.setVolume('ambience', Number(e.currentTarget.value))} /></label>
  </div>

  <button class="btn small" aria-expanded={presetsOpen} onclick={() => presetsOpen = !presetsOpen}>Sound presets ({mixes.length})</button>
  {#if presetsOpen}
    <div class="mixes">
      <form onsubmit={(e) => { e.preventDefault(); saveMix(); }}>
        <input class="input" placeholder="Preset name" aria-label="Preset name" bind:value={mixName} />
        <button class="btn" disabled={!mixName.trim() || (!sound.now && !sound.layers.length)}>Save mix</button>
      </form>
      {#each mixes as mix}
        <div><button class="btn" onclick={() => recall(mix)}>{mix.name}</button>
          <button class="btn" aria-label={'Remove '+mix.name} onclick={() => app.setSetting('soundMixes', mixes.filter(m => m !== mix))}>×</button></div>
      {/each}
    </div>
  {/if}
  <div class="tabs">
    <button class:on={tab === 'background'} onclick={() => (tab = 'background')}>Music</button>
    <button class:on={tab === 'ambience'} onclick={() => (tab = 'ambience')}>Ambience</button>
    <input class="filter" placeholder="Filter" bind:value={q} />
  </div>

  <div class="groups">
    {#if library.status !== 'ready'}
      <p class="muted">Reading your music folder…</p>
    {:else if !library.music.length}
      <p class="muted">No music found. Set your shared library folder (the one with <b>Music Player</b> in it) in <button class="lnk" onclick={() => app.go({ name: 'settings' })}>Settings</button>.</p>
    {/if}
    {#each groups as g (g.key)}
      {@const playing = sound.now?.key === g.key}
      <div class="group" class:playing>
        <div class="g-head">
          <button class="g-name" onclick={() => (open = open === g.key ? null : g.key)}>
            <Icon name={open === g.key ? 'chevron-down' : 'chevron-right'} size={13} /> {g.name} <span class="muted">{all(g).length}</span>
          </button>
          {#if g.channel === 'background'}
            <button class="ib" title={playing ? 'Playing' : 'Play this group (shuffled)'} onclick={() => (playing ? sound.toggle() : playGroup(g))}>
              <Icon name={playing && !sound.now?.paused ? 'pause' : 'play'} size={13} />
            </button>
          {/if}
        </div>
        {#if open === g.key}
          {#each g.playlists as pl (pl.key)}
            <button class="track pl" class:on={sound.now?.key === pl.key} onclick={() => sound.play(pl.key, pl.name, pl.tracks)}><Icon name="list-ordered" size={12} /> {pl.name} <span class="muted">{pl.tracks.length}</span></button>
          {/each}
          {#each g.tracks as t, ti (ti)}
            <button class="track" class:on={g.channel === 'ambience' ? layerOn(`${g.key}/${t.name}`) : sound.now?.key === `${g.key}/${t.name}`} onclick={() => playTrack(g, t)}>
              <Icon name={g.channel === 'ambience' ? 'wind' : 'music'} size={12} /> {t.name}
            </button>
          {/each}
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .mixes { max-height: 150px; overflow:auto; flex-shrink:0; }
  .mixes div, .mixes form { display:flex; gap:6px; margin-bottom:4px; }
  .mixes input, .mixes div button:first-child { min-width:0; flex:1; }
  .snd {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
  }
  .now {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    background: var(--accent-soft);
  }
  .now.idle {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .np {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    font-size: 13px;
  }
  .np-title {
    font-family: var(--font-display);
    font-size: 16px;
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .np-track {
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ib {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    flex: none;
    border-radius: 50%;
    color: var(--ink-2);
  }
  .ib:hover:not(:disabled) {
    background: var(--glass-soft);
    color: var(--ink);
  }
  .ib.main {
    background: var(--accent);
    color: var(--bg-app);
  }
  .layers {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .layer {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 1px 7px;
    border-radius: 4px;
    font-size: 11.5px;
    background: color-mix(in srgb, var(--ink) 7%, transparent);
    color: var(--ink-2);
  }
  .vols {
    display: flex;
    gap: 14px;
  }
  .vols label {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--ink-3);
  }
  .vols input {
    flex: 1;
    accent-color: var(--accent);
  }
  .tabs {
    display: flex;
    align-items: center;
    gap: 2px;
    border-bottom: 1px solid var(--line);
  }
  .tabs button {
    padding: 6px 10px;
    font-size: 13px;
    color: var(--ink-3);
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
  }
  .tabs button.on {
    color: var(--ink);
    border-bottom-color: var(--accent);
  }
  .filter {
    margin-left: auto;
    width: 110px;
    padding: 4px 8px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 12.5px;
  }
  .groups {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }
  .groups p {
    font-size: 13px;
  }
  .lnk {
    color: var(--accent);
    text-decoration: underline;
  }
  .g-head {
    display: flex;
    align-items: center;
  }
  .g-name {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 4px;
    font-size: 13.5px;
    color: var(--ink);
    text-align: left;
  }
  .g-name .muted {
    font-size: 11.5px;
  }
  .group.playing .g-name {
    color: var(--accent);
  }
  .track {
    display: flex;
    align-items: center;
    gap: 7px;
    width: 100%;
    padding: 4px 6px 4px 26px;
    border-radius: 6px;
    font-size: 12.5px;
    color: var(--ink-2);
    text-align: left;
  }
  .track:hover {
    background: color-mix(in srgb, var(--ink) 5%, transparent);
    color: var(--ink);
  }
  .track.on {
    color: var(--accent);
  }
</style>
