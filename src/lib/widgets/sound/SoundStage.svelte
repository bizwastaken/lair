<script lang="ts">
  // The stage: leather and brass, with a string for each track. The song's string is its
  // place in the song; an ambience string is its volume.
  import { sound, type Playing } from '../../tools/audio.svelte';
  import { formatTime } from '../../tools/loudness';
  import { splitTitle, type Channel } from '../../tools/moods';
  import { soundbar } from '../../tools/soundbar.svelte';
  import { showMenu } from '../../contextmenu.svelte';
  import Icon from '../../components/Icon.svelte';
  import LuteString from '../LuteString.svelte';

  const TRACKS: { id: Channel; name: string; many: string }[] = [{ id: 'background', name: 'Background', many: 'songs' }, { id: 'ambience', name: 'Ambience', many: 'sounds' }];
  let tick = $state(0);
  /** Volumes while their string is being pulled. */
  let pulled = $state<Record<string, number>>({});
  $effect(() => {
    if (!sound.playing.length) return;
    const t = setInterval(() => tick++, 500);
    return () => clearInterval(t);
  });
  const position = (key: string, _tick: number) => sound.position(key);
  const from = (p: Playing) => {
    const mood = soundbar.home(p.track)?.name;
    return [splitTitle(p.track.name)[1], p.list ? `${p.title}, ${p.list.index + 1} of ${p.list.tracks.length}` : mood].filter(Boolean).join('  ·  ');
  };
  const pull = (p: Playing, v: number, keep: boolean) => { sound.setTrackVolume(p.key, v, keep); if (keep) delete pulled[p.key]; else pulled[p.key] = v; };
  const vol = (p: Playing) => pulled[p.key] ?? p.volume;
  function menu(e: MouseEvent, p: Playing) {
    showMenu(e, [
      { head: p.track.name, icon: 'music' },
      { label: p.paused ? 'Resume' : 'Pause', icon: p.paused ? 'play' : 'pause', run: () => sound.togglePause(p.key) },
      { label: 'Stop', icon: 'square', run: () => sound.stop(p.key) },
      { sep: true },
      { label: 'Loop', icon: 'repeat', on: p.loop, run: () => sound.setLoop(p.key, !p.loop) },
    ]);
  }
</script>

<section class="stage" aria-label="Now playing">
  {#each TRACKS as t (t.id)}
    {@const on = soundbar.playing(t.id)}
    {@const one = on.length === 1 ? on[0] : undefined}
    {@const running = on.some((p) => !p.paused)}
    {@const label = running ? 'Pause' : on.length ? 'Resume' : t.id === 'background' ? 'Play the first song in this mood' : 'Play the first sound here'}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="part" role="group" aria-label={t.name} oncontextmenu={(e) => one && menu(e, one)}>
      <div class="head">
        <button class="play" title={label} aria-label={label} onclick={() => soundbar.toggle(t.id)}><Icon name={running ? 'pause' : 'play'} size={18} /></button>
        <div class="now">
          <small class="track">{t.name}</small>
          {#if one}<strong title={one.track.name}>{splitTitle(one.track.name)[0]}</strong><small class="cut" title={from(one)}>{from(one)}</small>
          {:else if on.length}<strong>{on.length} {t.many} together</strong><small></small>
          {:else}<em>Nothing playing</em><small></small>{/if}
        </div>
        {#if on.length}
          <div class="keys">
            {#if one && t.id === 'background'}
              <button class="loop" class:lit={one.loop} aria-pressed={one.loop} aria-label="Loop" title={one.loop ? 'Loops until you change it' : 'Plays once, then stops'} onclick={() => sound.setLoop(one.key, !one.loop)}><Icon name="repeat" size={17} stroke={2} /></button>
            {/if}
            {#if one}
              <button class="solid" title={t.id === 'background' ? 'Previous song' : 'Previous sound'} aria-label={t.id === 'background' ? 'Previous song' : 'Previous sound'} onclick={() => soundbar.step(one, -1)}><Icon name="skip-back" size={18} /></button>
              <button class="solid" title={t.id === 'background' ? 'Next song' : 'Next sound'} aria-label={t.id === 'background' ? 'Next song' : 'Next sound'} onclick={() => soundbar.step(one, 1)}><Icon name="skip-forward" size={18} /></button>
            {/if}
            <button class="solid" title={'Stop the ' + t.name.toLowerCase()} aria-label={'Stop the ' + t.name.toLowerCase()} onclick={() => soundbar.stop(t.id)}><Icon name="square" size={15} /></button>
          </div>
        {/if}
      </div>
      {#if one && t.id === 'background'}
        {@const at = position(one.key, tick)}
        <div class="line"><span>{formatTime(at.time)}</span>
          <LuteString id={one.key} label={'Position in ' + one.track.name} thick={2.5} value={at.time} max={at.length || 1} step={1} set={(v) => sound.seek(one.key, v)} />
          <span class="end">{at.length ? formatTime(at.length) : ''}</span></div>
      {:else if one}
        <div class="line"><span>Volume</span>
          <LuteString id={one.key} label={one.track.name + ' volume'} thick={2.5} value={one.volume} live={(v) => pull(one, v, false)} set={(v) => pull(one, v, true)} />
          <span class="end">{Math.round(vol(one) * 100)}%</span></div>
      {:else}
        {#each on as p (p.key)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="line layer" class:paused={p.paused} oncontextmenu={(e) => menu(e, p)}><span title={p.track.name}>{splitTitle(p.track.name)[0]}</span>
            <LuteString id={p.key} label={p.track.name + ' volume'} value={p.volume} live={(v) => pull(p, v, false)} set={(v) => pull(p, v, true)} />
            <button class="solid small" title={'Stop ' + p.track.name} aria-label={'Stop ' + p.track.name} onclick={() => sound.stop(p.key)}><Icon name="square" size={13} /></button></div>
        {/each}
      {/if}
    </div>
  {/each}
</section>

<style>
  .stage { flex: none; border: 1px solid color-mix(in srgb, var(--brass) 45%, transparent); border-radius: var(--radius-sm); background: var(--binding); color: var(--on-art); }
  .part { padding: 11px 14px 9px; }
  .part + .part { border-top: 1px solid color-mix(in srgb, var(--brass) 45%, transparent); }
  .head { display: flex; align-items: center; gap: 12px; }
  .play { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--brass); color: var(--binding); }
  .play:hover { filter: brightness(1.1); }
  .play :global(svg), .solid :global(svg) { fill: currentColor; }
  .now { flex: 1; min-width: 0; display: grid; }
  small { min-height: 17px; font-size: 12.5px; line-height: 17px; color: color-mix(in srgb, var(--on-art) 85%, transparent); }
  .track { color: var(--brass); }
  strong, em, .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  strong { font: 600 19px/1.25 var(--font-display); }
  em { font: italic 400 17px/1.4 var(--font-display); }
  .keys { flex: none; display: flex; gap: 2px; }
  .keys button, .small { display: grid; place-items: center; width: 34px; height: 36px; border-radius: 50%; color: var(--on-art); }
  .keys button:hover, .small:hover { background: color-mix(in srgb, var(--on-art) 14%, transparent); }
  .loop { opacity: 0.6; }
  .keys .loop.lit { opacity: 1; color: var(--brass); }
  .small { width: 28px; height: 26px; color: var(--brass); }
  .line { display: grid; grid-template-columns: 46px minmax(0, 1fr) 36px; align-items: center; gap: 10px; margin-top: 3px; font-size: 12px; font-variant-numeric: tabular-nums; color: color-mix(in srgb, var(--on-art) 90%, transparent); }
  .end { text-align: right; }
  .layer { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) 28px; font-size: 13px; }
  .layer span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .paused { opacity: 0.65; }
  .stage button:focus-visible { outline: 2px solid var(--on-art); outline-offset: 1px; }
  @container soundbar (max-width: 430px) {
    .part { padding: 9px 10px 7px; }
    .head { gap: 10px; }
    .keys { gap: 0; }
    .keys button { width: 30px; }
    .keys .loop { display: none; }
  }
</style>
