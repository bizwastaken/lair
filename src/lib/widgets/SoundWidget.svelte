<script lang="ts">
  // Soundbar: a small stage with a string for everything that's playing, then the
  // music folders as moods. It never chooses a song: every one is picked by the user.
  import { app } from '../store.svelte';
  import { songLength, sound, type Playing } from '../tools/audio.svelte';
  import { formatTime } from '../tools/loudness';
  import { battleFor, calmFor, moodName, sideOf, type Side } from '../tools/moods';
  import { library, type Channel, type MusicGroup, type Track } from '../tools/library.svelte';
  import { showMenu } from '../contextmenu.svelte';
  import LuteString from './LuteString.svelte';

  const VOLUMES: { id: Channel; name: string }[] = [{ id: 'background', name: 'Music' }, { id: 'ambience', name: 'Ambience' }];
  const TABS: { id: Side | 'sets'; name: string }[] = [{ id: 'calm', name: 'Calm' }, { id: 'combat', name: 'Combat' }, { id: 'ambience', name: 'Ambience' }, { id: 'sets', name: 'Set lists' }];
  const PAGE = 48;
  library.load();
  let tab = $state<Side | 'sets'>('calm');
  let open = $state('');
  let q = $state('');
  let shown = $state(PAGE);
  let more = $state('');
  let tick = $state(0);
  $effect(() => {
    if (!sound.playing.length) return;
    const t = setInterval(() => tick++, 500);
    return () => clearInterval(t);
  });
  /** Read again on every tick. */
  const position = (key: string, _tick: number) => sound.position(key);

  const all = (g: MusicGroup) => [...g.tracks, ...g.playlists.flatMap((p) => p.tracks)];
  const songs = $derived(sound.playing.filter((p) => p.channel === 'background'));
  const layers = $derived(sound.playing.filter((p) => p.channel === 'ambience'));
  const homes = $derived(new Map(library.music.flatMap((g) => all(g).map((t) => [t.rel, g] as const))));
  const home = $derived(songs[0] && homes.get(songs[0].track.rel));
  const fighting = $derived(!!home && sideOf(home) === 'combat');

  function show(key: string) { open = key; shown = PAGE; }
  /** Open a side of the book, at one mood if there is a match. */
  function turnTo(side: Side, g?: MusicGroup) { tab = side; q = ''; show(g?.key ?? ''); }
  /** Songs keep playing until a battle song is picked. */
  function battle() {
    turnTo('combat', battleFor(home, library.music));
  }
  function standDown() {
    if (!sound.resumePlace()) turnTo('calm', calmFor(home, library.music));
  }

  const wanted = $derived(q.trim().toLowerCase());
  const moods = $derived(library.music.filter((g) => sideOf(g) === tab));
  // Searching looks through everything; an opened mood shows only its own songs.
  const rows = $derived.by(() => {
    if (!wanted && !open) return [];
    return library.music.filter((g) => wanted || g.key === open).flatMap((g) => {
      const hit = (name: string) => !wanted || (g.name + ' ' + name).toLowerCase().includes(wanted);
      return [
        ...g.playlists.filter((p) => hit(p.name) || p.tracks.some((t) => hit(t.name))).map((list) => ({ g, key: list.key, name: list.name, list, track: undefined })),
        ...g.tracks.filter((t) => hit(t.name)).map((track) => ({ g, key: track.rel, name: track.name, list: undefined, track })),
      ];
    });
  });
  const opened = $derived(library.music.find((g) => g.key === open));

  const about = (p: Playing) => {
    const from = homes.get(p.track.rel);
    return [p.list ? p.title : from ? moodName(from) : '', p.list && `${p.list.index + 1} of ${p.list.tracks.length}`].filter(Boolean).join(', ');
  };
  const levelled = (p: Playing) => !p.level ? 'Playing at its own loudness' : p.level.measuring ? 'Levelling…' : `Levelled ${p.level.db < 0 ? '−' : '+'}${Math.abs(p.level.db).toFixed(1)} dB`;

  type Mix = { name: string; music: string[]; ambience: string[]; musicVol: number; ambienceVol: number };
  let mixName = $state('');
  const mixes = $derived((app.settings.soundMixes as Mix[] | undefined) ?? []);
  function saveMix() {
    const name = mixName.trim();
    if (!name || mixes.some((m) => m.name.toLowerCase() === name.toLowerCase())) return app.notify('Choose a new name for this set list.', 'error');
    const music = songs[0];
    const queue = !music ? [] : music.list ? [...music.list.tracks.slice(music.list.index), ...music.list.tracks.slice(0, music.list.index)] : [music.track];
    app.setSetting('soundMixes', [...mixes, { name, music: queue.map((t) => t.rel), ambience: layers.map((p) => p.track.rel), musicVol: sound.volumes.background, ambienceVol: sound.volumes.ambience }]);
    mixName = '';
  }
  function recall(mix: Mix) {
    const tracks = new Map(library.music.flatMap(all).map((t) => [t.rel, t]));
    if ([...mix.music, ...mix.ambience].some((rel) => !tracks.has(rel))) return app.notify('A song in this set list is missing. Check your library.', 'error');
    sound.before = null;
    const music = mix.music.map((rel) => tracks.get(rel)!);
    const keep = new Set(mix.ambience);
    for (const p of sound.playing) if (!keep.has(p.key)) sound.stop(p.key);
    sound.setVolume('background', mix.musicVol);
    sound.setVolume('ambience', mix.ambienceVol);
    if (music.length === 1) sound.toggleTrack(music[0], 'background');
    else sound.toggleList('mix/' + mix.name, mix.name, music, 'background');
    for (const rel of keep) if (!sound.isOn(rel)) sound.toggleTrack(tracks.get(rel)!, 'ambience');
  }
  function playingMenu(e: MouseEvent, p: Playing) {
    const list = p.list;
    showMenu(e, [
      { head: p.track.name, icon: 'music' },
      { quick: [
        ...(list ? [{ label: 'Back', icon: 'skip-back', run: () => sound.skip(p.key, -1) }] : []),
        { label: p.paused ? 'Resume' : 'Pause', icon: p.paused ? 'play' : 'pause', run: () => sound.togglePause(p.key) },
        ...(list ? [{ label: 'Next', icon: 'skip-forward', run: () => sound.skip(p.key, 1) }] : []),
        { label: 'Stop', icon: 'square', run: () => sound.stop(p.key) },
      ] },
      { sep: true },
      { label: 'Loop', icon: 'rotate-ccw', on: p.loop, run: () => sound.setLoop(p.key, !p.loop) },
    ]);
  }
  function mixMenu(e: MouseEvent, mix: Mix) {
    showMenu(e, [
      { head: mix.name, icon: 'music' },
      { label: 'Play', icon: 'play', run: () => recall(mix) },
      { sep: true },
      { label: 'Remove set list', icon: 'trash-2', danger: true, confirm: true, run: () => app.setSetting('soundMixes', mixes.filter((m) => m !== mix)) },
    ]);
  }
  function play(r: (typeof rows)[number]) {
    // Going from calm into a fight, remember the calm song so Stand down can bring it back.
    if (r.g.channel === 'background' && !sound.isOn(r.key) && !fighting) sound.keepPlace(sideOf(r.g) === 'combat' ? songs[0] : undefined);
    else if (sideOf(r.g) === 'calm') sound.before = null;
    if (r.list) sound.toggleList(r.key, r.name, r.list.tracks, r.g.channel);
    else sound.toggleTrack(r.track!, r.g.channel);
  }
</script>

{#snippet length(t: Track)}{#await songLength(t) then s}{s ? formatTime(s) : ''}{/await}{/snippet}

<div class="snd">
  <section class="stage" aria-label="Now playing">
    {#each songs as p (p.key)}
      {@const at = position(p.key, tick)}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="song" class:paused={p.paused} oncontextmenu={(e) => playingMenu(e, p)}>
        <div class="line"><strong title={p.track.name}>{p.track.name}</strong><small>{formatTime(at.time)}{at.length ? ' / ' + formatTime(at.length) : ''}</small></div>
        <LuteString id={p.key} label={'Position in ' + p.track.name} thick={2.5} value={at.time} max={at.length || 1} step={1} set={(v) => sound.seek(p.key, v)} />
        <div class="line"><small class="from">{about(p)}</small>
          {#if p.list}<button onclick={() => sound.skip(p.key, -1)}>Back</button>{/if}
          <button onclick={() => sound.togglePause(p.key)}>{p.paused ? 'Resume' : 'Pause'}</button>
          {#if p.list}<button onclick={() => sound.skip(p.key, 1)}>Next</button>{/if}
          <button onclick={() => sound.stop(p.key)}>Stop</button>
          <button aria-expanded={more === p.key} onclick={() => (more = more === p.key ? '' : p.key)}>More</button>
        </div>
        {#if more === p.key}
          <div class="line"><small class="from">{levelled(p)}</small>
            <button aria-pressed={p.loop} onclick={() => sound.setLoop(p.key, !p.loop)}>{p.loop ? 'Loops' : 'Plays once'}</button>
            <input type="range" aria-label={p.track.name + ' volume'} title="Volume of this one" min="0" max="1" step="0.01" value={p.volume}
              oninput={(e) => sound.setTrackVolume(p.key, e.currentTarget.valueAsNumber, false)} onchange={(e) => sound.setTrackVolume(p.key, e.currentTarget.valueAsNumber)} />
          </div>
        {/if}
      </div>
    {:else}
      <p>{layers.length ? 'Only the ambience is playing.' : 'The stage is quiet. Pick a mood, then a song.'}</p>
    {/each}
    {#each layers as p (p.key)}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="layer" class:paused={p.paused} oncontextmenu={(e) => playingMenu(e, p)}>
        <span title={p.track.name}>{p.track.name}</span>
        <LuteString id={p.key} label={p.track.name + ' volume'} value={p.volume} live={(v) => sound.setTrackVolume(p.key, v, false)} set={(v) => sound.setTrackVolume(p.key, v)} />
        <button aria-label={'Stop ' + p.track.name} onclick={() => sound.stop(p.key)}>Stop</button>
      </div>
    {/each}
    <div class="cues">
      {#if fighting}<button class="cue" title="Go back to what was playing before the fight" onclick={standDown}>Stand down</button>
      {:else}<button class="cue" title="See the battle songs that fit this mood" onclick={battle}>To battle!</button>{/if}
      <button class="cue plain" disabled={!sound.playing.length} onclick={() => sound.stopAll()}>Silence</button>
    </div>
  </section>

  <div class="mixer">
    {#each VOLUMES as c (c.id)}
      <div>
        <label for={'vol-' + c.id}>{c.name}</label>
        <button class="level" class:on={sound.levelled(c.id)} aria-pressed={sound.levelled(c.id)} aria-label={'Level ' + c.name.toLowerCase()}
          title={sound.levelled(c.id) ? `Every ${c.name.toLowerCase()} track plays at the same loudness. Click to turn off.` : `${c.name} tracks play at their own loudness. Click to level them.`}
          onclick={() => sound.setLevelled(c.id, !sound.levelled(c.id)).catch(() => app.notify('Could not save that setting.', 'error'))}>{sound.levelled(c.id) ? 'Levelled' : 'Level'}</button>
        <input id={'vol-' + c.id} type="range" min="0" max="1" step="0.01" value={sound.volumes[c.id]} oninput={(e) => sound.setVolume(c.id, e.currentTarget.valueAsNumber)} />
      </div>
    {/each}
  </div>

  {#if library.status !== 'ready'}
    <p class="muted">Reading your music folder…</p>
  {:else if !library.music.length}
    <p class="muted">No music found. Set your shared library folder (the one with <b>Music Player</b> in it) in <button class="lnk" onclick={() => (app.settingsOpen = { tab: 'campaign' })}>Settings</button>.</p>
  {:else}
    <div class="tabs">
      {#each TABS as t (t.id)}<button class:on={!wanted && tab === t.id} aria-pressed={!wanted && tab === t.id} onclick={() => { tab = t.id; q = ''; show(''); }}>{t.name}</button>{/each}
      <input type="search" placeholder="Find a song" aria-label="Find a song" bind:value={q} oninput={() => (shown = PAGE)} />
    </div>
    <div class="book">
      {#if wanted || open}
        {#if !wanted && opened}
          <div class="line top"><button class="btn small" onclick={() => show('')}>All moods</button><strong>{moodName(opened)}</strong></div>
        {/if}
        {#each rows.slice(0, shown) as r (r.key)}
          {@const on = sound.isOn(r.key)}
          <button class="track" class:on aria-pressed={!!on} title={on ? 'Stop' : 'Play'} onclick={() => play(r)}>
            <span>{r.name}</span>
            <small>{#if on}{on.paused ? 'Paused' : 'Playing'}{:else if wanted}{r.g.name}{:else if r.list}{r.list.tracks.length} songs{:else}{@render length(r.track!)}{/if}</small>
          </button>
        {:else}<p class="muted">Nothing here matches.</p>{/each}
        {#if rows.length > shown}<button class="btn small" onclick={() => (shown += PAGE)}>Show more ({(rows.length - shown).toLocaleString()} left)</button>{/if}
      {:else if tab === 'sets'}
        <form onsubmit={(e) => { e.preventDefault(); saveMix(); }}>
          <input class="input" placeholder="Name what's playing now" aria-label="Set list name" bind:value={mixName} />
          <button class="btn" disabled={!mixName.trim() || !sound.playing.length}>Save</button>
        </form>
        {#each mixes as mix (mix.name)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="mood" class:on={!!sound.isOn('mix/' + mix.name)} oncontextmenu={(e) => mixMenu(e, mix)}><button onclick={() => recall(mix)}>{mix.name}</button>
            <button class="count" aria-label={'Remove ' + mix.name} onclick={() => app.setSetting('soundMixes', mixes.filter((m) => m !== mix))}>Remove</button></div>
        {:else}<p class="muted">Get music and ambience going together, then save the mix here to bring it back in one click.</p>{/each}
      {:else}
        <div class="moods">
          {#each moods as g (g.key)}
            {@const on = g.channel === 'ambience' ? layers.some((p) => homes.get(p.track.rel) === g) : songs.some((p) => homes.get(p.track.rel) === g)}
            <button class="mood pad" class:on title={'See the songs in ' + moodName(g)} onclick={() => show(g.key)}><span>{moodName(g)}</span><small>{all(g).length}</small></button>
          {:else}<p class="muted">{tab === 'combat' ? 'Music folders named like “Pirate - Combat” show up here.' : 'No folders here yet.'}</p>{/each}
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .snd { display: flex; flex-direction: column; gap: 8px; height: 100%; font-size: 13px; }
  p { margin: 0; }
  small { font-size: 11.5px; font-variant-numeric: tabular-nums; }
  .line { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
  .line strong { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* The stage: leather and brass, like the body of an instrument. */
  .stage { flex: 0 1 auto; min-height: 84px; max-height: 50%; overflow: auto; display: flex; flex-direction: column; gap: 3px; padding: 9px 11px; border-radius: var(--radius-sm); background: var(--binding); color: var(--on-art); }
  .stage strong { font: 600 17px/1.2 var(--font-display); }
  .stage p { padding: 3px 0; font: italic 14px/1.35 var(--font-display); }
  .stage small { color: color-mix(in srgb, var(--on-art) 80%, transparent); }
  .stage .line button, .layer button { padding: 2px 3px; font-size: 12px; color: var(--brass); }
  .stage button:hover { text-decoration: underline; }
  .stage input[type='range'] { flex: 1; min-width: 50px; accent-color: var(--brass); }
  .from { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .paused { opacity: 0.65; }
  .layer { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto; align-items: center; gap: 8px; }
  .layer span { font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cues { display: flex; gap: 6px; margin-top: 5px; }
  .stage .cue { flex: 1; height: 26px; border: 1px solid var(--brass); border-radius: var(--radius-sm); background: var(--brass); color: var(--binding); font: 600 13px var(--font-display); white-space: nowrap; }
  .stage .cue.plain { background: none; color: var(--brass); }
  .stage .cue:hover { text-decoration: none; filter: brightness(1.1); }
  .cue:active:not(:disabled) { transform: translateY(1px); }
  .cue:disabled { opacity: 0.45; }
  .mixer { flex: none; display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .mixer div { display: grid; grid-template-columns: 1fr auto; align-items: baseline; }
  .mixer label { font-weight: 550; }
  .mixer input { grid-column: 1 / -1; width: 100%; min-width: 0; height: 18px; margin: 0; accent-color: var(--accent); }
  .level { font-size: 11.5px; color: var(--ink-3); }
  .level.on { color: var(--accent); }
  .level:hover { text-decoration: underline; }
  .tabs { flex: none; display: flex; flex-wrap: wrap; align-items: center; border-bottom: 1px solid var(--line); }
  .tabs button { padding: 5px 8px; margin-bottom: -1px; color: var(--ink-3); border-bottom: 2px solid transparent; white-space: nowrap; }
  .tabs button.on { color: var(--ink); border-bottom-color: var(--accent); }
  .tabs input { flex: 1 1 84px; min-width: 0; height: 26px; margin-left: 4px; padding: 0 6px; border: 0; background: none; color: var(--ink); font: inherit; outline-offset: -2px; }
  .book { flex: 1; min-height: 120px; overflow: auto; }
  .moods { display: grid; grid-template-columns: repeat(auto-fill, minmax(max(118px, 34%), 1fr)); gap: 5px; }
  .mood { display: flex; min-width: 0; border: 1px solid var(--line); border-radius: var(--radius-sm); background: var(--glass-soft); transition: border-color 0.15s ease; }
  form + .mood, .mood + .mood { margin-top: 5px; }
  .moods .mood { margin: 0; }
  .mood:hover { border-color: var(--accent); }
  .pad { align-items: baseline; gap: 8px; padding: 5px 8px; text-align: left; }
  .pad small { color: var(--ink-3); }
  .mood button { padding: 5px 8px; text-align: left; }
  .pad span, .mood button:first-child { flex: 1; min-width: 0; font: 550 13.5px/1.25 var(--font-display); color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mood .count { font-size: 11.5px; color: var(--ink-3); }
  .mood .count:hover { color: var(--accent); text-decoration: underline; }
  .mood.on { background: var(--accent); border-color: var(--accent); }
  .pad.on span, .pad.on small, .mood.on button:first-child, .mood.on .count { color: var(--accent-ink); }
  .top { align-items: center; margin-bottom: 4px; }
  .top strong { font: 600 15px var(--font-display); }
  form { display: flex; gap: 6px; margin-bottom: 6px; }
  form .input { flex: 1; min-width: 0; }
  .track { display: flex; align-items: baseline; gap: 10px; width: 100%; padding: 4px 8px; border-radius: 6px; color: var(--ink-2); text-align: left; }
  .track span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .track small { flex: none; max-width: 45%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-3); }
  .track:hover { background: color-mix(in srgb, var(--ink) 5%, transparent); color: var(--ink); }
  .track.on, .track.on small { color: var(--accent); }
  .lnk { color: var(--accent); text-decoration: underline; }
</style>
