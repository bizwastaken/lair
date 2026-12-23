<script lang="ts">
  // The moods for one channel: everything first, then favourites, then plain names.
  import { ALL, soundbar } from '../../tools/soundbar.svelte';
  import type { Channel, Mood } from '../../tools/moods';
  import Icon from '../../components/Icon.svelte';
  let { channel, close }: { channel: Channel; close: () => void } = $props();
  const music = $derived(channel === 'background');
  const chosen = $derived(soundbar.chosen(channel));
  const calm = $derived(soundbar.shown.filter((m) => m.calm.length));
  const battle = $derived(soundbar.shown.filter((m) => m.combat.length && !m.calm.length));
  const places = $derived(soundbar.shown.filter((m) => m.ambience.length));
  const groups = $derived((music
    ? [{ name: 'Favourites', moods: soundbar.favourites, tile: true }, { name: 'Moods', moods: calm, tile: false }, { name: 'Just for battle', moods: battle, tile: false }]
    : [{ name: 'Places', moods: places, tile: false }]).filter((g) => g.moods.length));
  const count = (m: Mood) => (music ? [...m.calm, ...m.combat] : m.ambience).reduce((n, g) => n + g.tracks.length + g.playlists.reduce((s, p) => s + p.tracks.length, 0), 0);
  function pick(name: string, m?: Mood) {
    soundbar.choose(channel, name, m && !m.calm.length ? 'combat' : 'calm');
    close();
  }
</script>

<div class="book">
  <button class="mood tile all" class:on={chosen === ALL} onclick={() => pick(ALL)}><span>{music ? 'All background' : 'All ambience'}</span></button>
  {#each groups as g, i (g.name)}
    <div class="head"><h3>{g.name}</h3>{#if !i}<button class="lnk" onclick={close}>Close</button>{/if}</div>
    <div class="moods" class:tiles={g.tile}>
      {#each g.moods as m (m.name)}
        <button class="mood" class:tile={g.tile} class:on={chosen === m.name} title={`${m.name}, ${count(m)} ${count(m) === 1 ? 'song' : 'songs'}`} onclick={() => pick(m.name, m)}>
          <span>{m.name}</span>{#if music && m.calm.length && m.combat.length}<Icon name="swords" size={13} stroke={2} />{/if}
        </button>
      {/each}
    </div>
  {/each}
  {#if music && calm.some((m) => m.combat.length)}<p>Crossed swords mean the mood has battle songs too.</p>{/if}
</div>

<style>
  .book { flex: 1; min-height: 160px; overflow: auto; scrollbar-width: thin; padding: 2px; }
  .head { display: flex; align-items: baseline; gap: 8px; margin: 14px 0 5px; }
  h3 { flex: 1; margin: 0; font: 600 19px var(--font-display); color: var(--ink); }
  .lnk { padding: 4px; font-size: 13px; font-weight: 500; color: var(--accent); }
  .lnk:hover { text-decoration: underline; }
  .moods { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 4px; }
  .moods.tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .mood { display: flex; align-items: center; gap: 6px; min-width: 0; height: 34px; padding: 0 8px; border-radius: var(--radius-sm); font: 500 15px var(--font-display); color: var(--ink); text-align: left; }
  .mood span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mood :global(svg) { flex: none; opacity: 0.7; }
  .mood:hover { background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .tile { height: 42px; padding: 0 12px; border: 1px solid var(--line-strong); background: var(--bg-raised); font-weight: 600; }
  .tile:hover { border-color: var(--accent); }
  .all { width: 100%; }
  .mood.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
  p { margin: 14px 0 0; font-size: 12.5px; color: var(--ink-2); }
  @container soundbar (max-width: 430px) { .moods { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
