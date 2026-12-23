<script lang="ts">
  // One channel's songs: play, loop, volume and length on every row. Only the rows on
  // screen are drawn, so a library of thousands scrolls freely.
  import { app } from '../../store.svelte';
  import { sound } from '../../tools/audio.svelte';
  import { library } from '../../tools/library.svelte';
  import { natural, songsOf, splitTitle, type Channel, type MusicGroup, type Track } from '../../tools/moods';
  import { ALL, soundbar } from '../../tools/soundbar.svelte';
  import { showMenu } from '../../contextmenu.svelte';
  import Icon from '../../components/Icon.svelte';
  import SongLength from './SongLength.svelte';

  let { channel, find }: { channel: Channel; find: string } = $props();
  type Row = { key: string; full: string; title: string; source: string; track?: Track; list?: Track[] };
  const ROW = 38;
  const music = $derived(channel === 'background');
  const title = $derived(music ? 'Background' : 'Ambience');
  const wanted = $derived(find.trim().toLowerCase());
  const chosen = $derived(soundbar.chosen(channel));
  const mood = $derived(chosen === ALL ? undefined : soundbar.mood(chosen));
  const both = $derived(music && !wanted && !!mood?.calm.length && !!mood.combat.length);
  const star = $derived(music && !wanted && !!mood);
  const fav = $derived(soundbar.isFavourite(chosen));

  const rows = $derived.by((): Row[] => {
    const wide = !!wanted || chosen === ALL;
    // Searching looks through everything, hidden folders too.
    const groups = wanted ? library.music.filter((g) => g.channel === channel) : soundbar.groups(channel);
    const hit = (g: MusicGroup, name: string) => !wanted || (g.name + ' ' + name).toLowerCase().includes(wanted);
    const lists = groups.flatMap((g) => g.playlists.filter((p) => p.tracks.length > 1 && (wanted ? hit(g, p.name) : !wide)).map((p): Row => ({ key: p.key, full: p.name, title: p.name, source: `${p.tracks.length} in order`, list: p.tracks })));
    const songs = groups.flatMap((g) => songsOf(g).filter((t) => hit(g, t.name)).map((track): Row => {
      const [title, source] = splitTitle(track.name);
      return { key: track.rel, full: track.name, title, source: source || (wide ? g.name : ''), track };
    }));
    if (wide) songs.sort((a, b) => natural(a.full, b.full));
    return [...lists, ...songs];
  });

  let box = $state<HTMLDivElement>();
  let top = $state(0);
  let height = $state(400);
  const from = $derived(Math.max(0, Math.min(Math.floor(top / ROW), rows.length - Math.ceil(height / ROW)) - 4));
  const drawn = $derived(rows.slice(from, from + Math.ceil(height / ROW) + 9));
  $effect(() => { void [chosen, wanted, soundbar.side]; if (box) box.scrollTop = 0; });

  /** What is playing this row: the song itself, or a playlist that has reached it. */
  const playing = (r: Row) => sound.playing.find((p) => p.key === r.key || (!!r.track && p.track.rel === r.track.rel));
  function play(r: Row) {
    const on = playing(r);
    if (on) return sound.stop(on.key);
    if (r.list) sound.toggleList(r.key, r.title, r.list, channel);
    else sound.toggleTrack(r.track!, channel);
  }
  function menu(e: MouseEvent, r: Row) {
    const loop = sound.pref(r.key).loop;
    showMenu(e, [
      { head: r.full, icon: 'music' },
      { label: playing(r) ? 'Stop' : 'Play', icon: playing(r) ? 'square' : 'play', run: () => play(r) },
      { label: 'Loop', icon: 'repeat', on: loop, run: () => sound.setLoop(r.key, !loop) },
      ...(r.track && soundbar.isAdded(r.track) ? [{ sep: true as const }, { label: 'Remove song', icon: 'trash-2', danger: true, confirm: true, run: () => soundbar.removeSong(r.track!) }] : []),
    ]);
  }
  const shows = (part: string) => app.prefs.soundParts.includes(part);
  const level = $derived(sound.levelled(channel));
</script>

<section class="deck" class:music aria-label={title}>
  <header>
    <div class="name">
      <h3>{wanted ? (music ? 'Songs found' : 'Sounds found') : title}</h3>
      {#if star}<button class="star" class:lit={fav} aria-pressed={fav} title={fav ? 'Remove from favourites' : 'Add to favourites'} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} onclick={() => soundbar.setFavourite(chosen, !fav)}><Icon name="star" size={16} stroke={2} /></button>{/if}
      {#if both}
        <div class="sides" role="group" aria-label="Calm or combat songs">
          <button class:on={soundbar.side === 'calm'} aria-pressed={soundbar.side === 'calm'} onclick={() => soundbar.choose('background', chosen, 'calm')}>Calm</button>
          <button class:on={soundbar.side === 'combat'} aria-pressed={soundbar.side === 'combat'} onclick={() => soundbar.choose('background', chosen, 'combat')}>Combat</button>
        </div>
      {/if}
    </div>
    <div class="vol">
      <label>Volume<input type="range" aria-label={title + ' volume'} min="0" max="1" step="0.01" value={sound.volumes[channel]} oninput={(e) => sound.setVolume(channel, e.currentTarget.valueAsNumber)} /></label>
      <button class="level" class:on={level} aria-pressed={level} aria-label={'Level ' + title.toLowerCase()} title={level ? 'Every track plays at the same loudness. Click to turn off.' : 'Tracks play at their own loudness. Click to level them.'}
        onclick={() => sound.setLevelled(channel, !level).catch(() => app.notify('Could not save that setting.', 'error'))}>Level</button>
    </div>
  </header>
  <div class="rows" bind:this={box} bind:clientHeight={height} onscroll={(e) => (top = e.currentTarget.scrollTop)}>
    {#if !rows.length}
      <p>{wanted ? 'Nothing here matches.' : music ? 'No songs here yet. “Add music” is just above.' : 'No ambience yet. Add some with “Add music”, or mark a folder as Ambience there.'}</p>
    {:else}
      <div style:height={rows.length * ROW + 'px'} style:padding-top={from * ROW + 'px'}>
        {#each drawn as r (r.key)}
          {@const on = playing(r)}
          {@const pref = sound.pref(r.key)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="row" class:on oncontextmenu={(e) => menu(e, r)}>
            <button class="go" title={(on ? 'Stop ' : 'Play ') + r.title} aria-label={(on ? 'Stop ' : 'Play ') + r.title} onclick={() => play(r)}><Icon name={on ? 'square' : 'play'} size={on ? 11 : 13} /></button>
            <button class="what" tabindex="-1" title={r.full} onclick={() => play(r)}><b>{r.title}</b> {#if r.source}<small>{r.source}</small>{/if}</button>
            {#if shows('loop')}<button class="loop" class:lit={pref.loop} aria-pressed={pref.loop} title={r.title + (pref.loop ? ' loops' : ' plays once')} aria-label={'Loop ' + r.title} onclick={() => sound.setLoop(r.key, !pref.loop)}><Icon name="repeat" size={15} stroke={2} /></button>{/if}
            {#if shows('volume')}<input type="range" aria-label={r.title + ' volume'} title="Volume of this one" min="0" max="1" step="0.01" value={pref.volume}
              oninput={(e) => sound.setTrackVolume(r.key, e.currentTarget.valueAsNumber, false)} onchange={(e) => sound.setTrackVolume(r.key, e.currentTarget.valueAsNumber)} />{/if}
            {#if music && shows('length')}<span class="len">{#if r.track}<SongLength track={r.track} />{/if}</span>{/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</section>

<style>
  .deck { flex: 2 1 0; min-height: 142px; display: flex; flex-direction: column; gap: 5px; }
  .deck.music { flex-grow: 3; min-height: 190px; }
  header { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 14px; }
  .name { flex: 10 0 auto; display: flex; align-items: center; gap: 4px; min-width: 0; min-height: 28px; }
  h3 { margin: 0; font: 600 18px/1.2 var(--font-display); color: var(--ink); white-space: nowrap; }
  .star { flex: none; display: grid; place-items: center; width: 28px; height: 28px; color: var(--accent); }
  .star.lit :global(svg) { fill: currentColor; }
  .sides { flex: none; display: flex; margin-left: auto; overflow: hidden; border: 1px solid var(--line-strong); border-radius: var(--radius-sm); }
  .sides button { height: 24px; padding: 0 8px; font-size: 12px; font-weight: 500; color: var(--ink-2); }
  .sides button.on { background: var(--accent); color: var(--accent-ink); }
  /* Drops under the name when a mood's Calm and Combat buttons need the room. */
  .vol { flex: 1 1 200px; display: flex; align-items: center; gap: 9px; }
  .vol label { flex: 1; display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--ink-2); }
  .vol input { flex: 1; min-width: 60px; width: 96px; height: 20px; margin: 0; accent-color: var(--accent); }
  .level { flex: none; height: 26px; padding: 0 10px; border: 1px solid var(--line-strong); border-radius: 13px; font-size: 12px; font-weight: 500; color: var(--ink-2); }
  .level:hover { border-color: var(--accent); }
  .level.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
  .rows { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; border: 1px solid var(--line); border-radius: var(--radius-sm); background: var(--bg-raised); }
  .rows > div { box-sizing: border-box; }
  .rows p { margin: 0; padding: 9px 12px; font-size: 12.5px; color: var(--ink-2); }
  .row { box-sizing: border-box; display: flex; align-items: center; gap: 9px; height: 38px; padding: 0 10px 0 6px; border-bottom: 1px solid var(--line); }
  .row:hover { background: color-mix(in srgb, var(--ink) 4%, transparent); }
  .row.on { background: color-mix(in srgb, var(--accent) 15%, transparent); }
  .go { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; color: var(--accent); }
  .go :global(svg) { fill: currentColor; }
  .go:hover { background: color-mix(in srgb, var(--accent) 18%, transparent); }
  .on .go { background: var(--accent); color: var(--accent-ink); }
  .what { flex: 1; min-width: 0; align-self: stretch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
  .what b { font-weight: 450; color: var(--ink); }
  .on .what b { font-weight: 600; }
  .what small { margin-left: 4px; font-size: 12px; color: var(--ink-3); }
  .loop { flex: none; display: grid; place-items: center; width: 26px; height: 26px; color: var(--ink-3); opacity: 0.4; }
  .loop.lit { opacity: 1; }
  .on .loop.lit { color: var(--accent); }
  .row input { flex: none; width: 78px; height: 18px; margin: 0; accent-color: var(--ink-3); opacity: 0.6; }
  .row input:hover, .row input:focus-visible { opacity: 1; }
  .on input { accent-color: var(--accent); opacity: 1; }
  .len { flex: none; width: 34px; text-align: right; font-size: 12px; font-variant-numeric: tabular-nums; color: var(--ink-3); }
  @container soundbar (max-width: 430px) {
    .row:not(.on) input { display: none; }
    .row input { width: 60px; }
  }
</style>
