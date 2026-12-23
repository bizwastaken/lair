<script lang="ts">
  // Set lists: what is playing now, saved under a name and brought back in one click.
  import { app } from '../../store.svelte';
  import { sound } from '../../tools/audio.svelte';
  import { library } from '../../tools/library.svelte';
  import { same, songsOf, splitTitle } from '../../tools/moods';
  import { showMenu } from '../../contextmenu.svelte';
  import Icon from '../../components/Icon.svelte';

  type Mix = { name: string; music: string[]; ambience: string[]; musicVol: number; ambienceVol: number };
  let name = $state('');
  const mixes = $derived((app.settings.soundMixes as Mix[] | undefined) ?? []);
  const store = (next: Mix[]) => void app.setSetting('soundMixes', next).catch(() => app.notify('Could not save your set lists.', 'error'));
  const title = (rel: string) => splitTitle(rel.slice(rel.lastIndexOf('/') + 1).replace(/\.[^.]+$/, ''))[0];
  const about = (m: Mix) => {
    const song = m.music.length > 1 ? `${m.music.length} songs` : m.music[0] && title(m.music[0]);
    return [song, m.ambience.map(title).join(', ')].filter(Boolean).join(' with ');
  };
  function save() {
    const called = name.trim();
    if (!called || mixes.some((m) => same(m.name, called))) return app.notify('Choose a new name for this set list.', 'error');
    const music = sound.playing.find((p) => p.channel === 'background');
    // A playlist carries on from the song it had reached.
    const queue = !music ? [] : music.list ? [...music.list.tracks.slice(music.list.index), ...music.list.tracks.slice(0, music.list.index)] : [music.track];
    store([...mixes, { name: called, music: queue.map((t) => t.rel), ambience: sound.playing.filter((p) => p.channel === 'ambience').map((p) => p.track.rel), musicVol: sound.volumes.background, ambienceVol: sound.volumes.ambience }]);
    name = '';
  }
  function recall(mix: Mix) {
    const tracks = new Map(library.music.flatMap(songsOf).map((t) => [t.rel, t]));
    if ([...mix.music, ...mix.ambience].some((rel) => !tracks.has(rel))) return app.notify('A song in this set list is missing. Check your music folders.', 'error');
    const music = mix.music.map((rel) => tracks.get(rel)!);
    // Anything already playing that belongs here carries on.
    const keep = new Set([...mix.ambience, ...(music.length === 1 ? mix.music : [])]);
    for (const p of sound.playing) if (!keep.has(p.key)) sound.stop(p.key);
    sound.setVolume('background', mix.musicVol);
    sound.setVolume('ambience', mix.ambienceVol);
    if (music.length === 1) { if (!sound.isOn(music[0].rel)) sound.toggleTrack(music[0], 'background'); }
    else sound.toggleList('mix/' + mix.name, mix.name, music, 'background');
    for (const rel of mix.ambience) if (!sound.isOn(rel)) sound.toggleTrack(tracks.get(rel)!, 'ambience');
  }
  function menu(e: MouseEvent, mix: Mix) {
    showMenu(e, [
      { head: mix.name, icon: 'music' },
      { label: 'Play', icon: 'play', run: () => recall(mix) },
      { sep: true },
      { label: 'Remove set list', icon: 'trash-2', danger: true, confirm: true, run: () => store(mixes.filter((m) => m !== mix)) },
    ]);
  }
</script>

<div class="sets">
  <h3>Set lists</h3>
  <p>A song and its ambience together, brought back in one click.</p>
  {#each mixes as mix (mix.name)}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="set" oncontextmenu={(e) => menu(e, mix)}>
      <button class="go" onclick={() => recall(mix)}><Icon name="play" size={14} /><span><b>{mix.name}</b><small>{about(mix)}</small></span></button>
      <button class="btn icon ghost" title={'More for ' + mix.name} aria-label={'More for ' + mix.name} onclick={(e) => menu(e, mix)}><Icon name="ellipsis" size={16} /></button>
    </div>
  {/each}
  <form onsubmit={(e) => { e.preventDefault(); save(); }}>
    <input class="input" placeholder="Name what's playing now" aria-label="Set list name" bind:value={name} disabled={!sound.playing.length} />
    <button class="btn" disabled={!name.trim() || !sound.playing.length}>Save</button>
  </form>
  {#if !sound.playing.length}<p>Get a song or some ambience going, then save it here.</p>{/if}
</div>

<style>
  .sets { flex: 1; min-height: 160px; overflow: auto; scrollbar-width: thin; display: flex; flex-direction: column; gap: 6px; }
  h3 { margin: 2px 0 0; font: 600 19px var(--font-display); color: var(--ink); }
  p { margin: 0 0 4px; color: var(--ink-2); }
  .set { flex: none; display: flex; align-items: center; padding-right: 6px; border: 1px solid var(--line-strong); border-radius: var(--radius-sm); background: var(--bg-raised); }
  .set:hover { border-color: var(--accent); }
  .go { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 9px 12px; text-align: left; color: var(--ink); }
  .go :global(svg) { flex: none; fill: currentColor; color: var(--accent); }
  .go span { min-width: 0; display: grid; }
  b { font: 600 16px var(--font-display); }
  b, small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  small { font-size: 12.5px; color: var(--ink-2); }
  form { flex: none; display: flex; gap: 6px; margin-top: 4px; }
  form .input { flex: 1; min-width: 0; }
</style>
