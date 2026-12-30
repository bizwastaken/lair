<script lang="ts">
  // Bringing music in: choose a folder or some songs, then check which folders are calm,
  // combat or ambience. Nothing here moves or renames the user's own files.
  import { app } from '../../store.svelte';
  import { library } from '../../tools/library.svelte';
  import { natural, same, songsOf, type MusicGroup, type Side } from '../../tools/moods';
  import { soundbar } from '../../tools/soundbar.svelte';
  import MusicFolders from './MusicFolders.svelte';

  let { mode, adding = $bindable([]), folder, songs, done = () => {} }:
    { mode: 'empty' | 'first' | 'later'; adding?: File[]; folder: () => void; songs: () => void; done?: () => void } = $props();
  const SIDES: { id: Side; name: string }[] = [{ id: 'calm', name: 'Calm' }, { id: 'combat', name: 'Combat' }, { id: 'ambience', name: 'Ambience' }];

  // Folders to check come first, and stay put once they have been.
  let asked = $state.raw(new Set<string>());
  $effect(() => {
    const fresh = library.music.filter((g) => g.unsure && !asked.has(g.key));
    if (fresh.length) asked = new Set([...asked, ...fresh.map((g) => g.key)]);
  });
  const rows = $derived([...library.music].sort((a, b) => Number(asked.has(b.key)) - Number(asked.has(a.key)) || natural(a.key.split('/').pop()!, b.key.split('/').pop()!)));
  const unsure = $derived(library.music.filter((g) => g.unsure).length);
  const note = (g: MusicGroup) => {
    const n = songsOf(g).length;
    return `${n.toLocaleString()} ${n === 1 ? 'song' : 'songs'}${g.unsure ? '. Check this one' : g.hidden ? '. Hidden from the mood list' : ''}`;
  };

  // Where added songs go. Songs can join any side of any mood, or start a new one.
  const homes = $derived(soundbar.moods.flatMap((m) => SIDES.filter((s) => m[s.id].length).map((s) => ({ id: s.id + '/' + m.name, name: m.name, side: s.id }))));
  let to = $state('');
  let name = $state('');
  let side = $state<Side>('calm');
  $effect(() => { if (adding.length) side = soundbar.active === 'ambience' ? 'ambience' : soundbar.side; });
  let busy = $state(false);
  const target = $derived(homes.find((h) => h.id === to));
  async function add() {
    const mood = target?.name ?? name.trim();
    if (!mood || busy) return;
    busy = true;
    const destination = target?.side ?? side;
    const n = await soundbar.add(adding, mood, destination);
    busy = false;
    if (!n) return;
    adding = [];
    name = '';
    soundbar.choose(destination === 'ambience' ? 'ambience' : 'background', mood, destination === 'combat' ? 'combat' : 'calm');
    done();
    app.notify(`Added ${n === 1 ? 'a song' : n + ' songs'} to ${mood}.`);
  }
  const list = $derived(adding.slice(0, 4).map((f) => f.name.replace(/\.[^.]+$/, '')).join(', ') + (adding.length > 4 ? ` and ${adding.length - 4} more` : ''));
</script>

{#if mode === 'empty'}
  <div class="bring">
    <svg viewBox="0 0 320 90" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 14 Q80 6 160 14 T320 14" stroke-width="1.5" /><path d="M0 44 Q80 34 160 44 T320 44" stroke-width="2" /><path d="M0 74 Q80 66 160 74 T320 74" stroke-width="2.5" />
    </svg>
    <h2>Set up audio</h2>
    <p>Choose a folder to play audio directly from it. Each subfolder becomes a group of tracks in Soundbar.</p>
    <button class="big" onclick={folder}>Choose a music folder</button>
    <button class="big plain" onclick={songs}>Add audio files</button>
    <p class="hint">You can also drop songs anywhere on this panel. MP3, OGG, WAV, FLAC and M4A all work.</p>
  </div>
{:else}
  <div class="top">
    <div class="line"><h2>{!library.music.length ? 'Add audio' : mode === 'first' ? 'Review folders' : 'Audio folders'}</h2>{#if library.music.length}<button class="btn primary" onclick={done}>{mode === 'first' ? 'Open Soundbar' : 'Done'}</button>{/if}</div>
    <p>{#if !library.music.length}A mood is a group of songs, such as Tavern or Boss fight.
      {:else if mode === 'first'}Each folder is now a mood, sorted by its name. {unsure === 1 ? 'One needs a quick check. ' : unsure ? `${unsure} need a quick check. ` : ''}Change anything that looks wrong, or fix it later.
      {:else}Folders with the same name appear together. Changes here leave the original files unchanged.{/if}</p>
    <div class="line"><button class="btn" onclick={songs}>Add audio</button><button class="btn" onclick={folder}>{mode === 'first' && app.device.music?.length ? 'Choose another folder' : 'Add a folder'}</button></div>
  </div>
  {#if adding.length}
    <form class="adding" onsubmit={(e) => { e.preventDefault(); void add(); }}>
      <h3>{adding.length === 1 ? 'Where should this song go?' : `Where should these ${adding.length} songs go?`}</h3>
      <p>{list}. Copies are kept with this campaign, so they travel with it.</p>
      <div class="line wrap">
        <select class="input" aria-label="Mood for the new songs" value={target ? to : ''} onchange={(e) => (to = e.currentTarget.value)}>
          <option value="">A new mood</option>
          {#each homes as h (h.id)}<option value={h.id}>{h.name}{h.side === 'calm' ? '' : ` (${h.side})`}</option>{/each}
        </select>
        {#if !target}
          <input class="input" placeholder="Name the mood" aria-label="Name of the new mood" bind:value={name} />
          <select class="input kind" aria-label="Kind of mood" bind:value={side}>{#each SIDES as s (s.id)}<option value={s.id}>{s.name}</option>{/each}</select>
        {/if}
        <button class="btn primary" disabled={busy || (!target && !name.trim())}>{busy ? 'Adding…' : 'Add'}</button>
        <button type="button" class="btn" disabled={busy} onclick={() => (adding = [])}>Cancel</button>
      </div>
    </form>
  {/if}
  {#if library.music.length}<div class="folders">
    {#each rows as g (g.key)}
      <div class="row" class:unsure={g.unsure} class:hid={g.hidden}>
        <div class="who">
          <input value={g.name} aria-label="Mood name" title="Click to rename" onchange={(e) => { const box = e.currentTarget; if (!box.value.trim() || same(box.value.trim(), '*')) box.value = g.name; else void soundbar.rename(g, box.value); }} onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          <small>{note(g)} <button aria-label={(g.hidden ? 'Show ' : 'Hide ') + g.name} onclick={() => soundbar.hide(g)}>{g.hidden ? 'Show' : 'Hide'}</button></small>
        </div>
        <div class="sides" role="group" aria-label={`Where ${g.name} belongs`}>
          {#each SIDES as s (s.id)}<button class:on={g.side === s.id} aria-pressed={g.side === s.id} onclick={() => soundbar.sort([g], { side: s.id })}>{s.name}</button>{/each}
        </div>
      </div>
    {/each}
    <div class="from"><MusicFolders /></div>
  </div>{/if}
{/if}

<style>
  h2 { flex: 1; margin: 0; font: 600 21px/1.2 var(--font-display); color: var(--ink); }
  p { margin: 0; line-height: 1.5; color: var(--ink-2); }
  .bring { flex: 1 0 auto; display: flex; flex-direction: column; justify-content: center; gap: 14px; padding: 26px 24px; border: 1px solid color-mix(in srgb, var(--brass) 45%, transparent); border-radius: var(--radius-sm); background: var(--binding); }
  .bring svg { width: 100%; height: 80px; }
  .bring path { fill: none; stroke: var(--brass); vector-effect: non-scaling-stroke; }
  .bring h2 { flex: none; font-size: 29px; color: var(--on-art); }
  .bring p { font-size: 14.5px; color: color-mix(in srgb, var(--on-art) 90%, transparent); }
  .bring .hint { font-size: 13px; }
  .big { min-height: 46px; padding: 6px 14px; border: 1px solid var(--brass); border-radius: var(--radius-sm); background: var(--brass); color: var(--binding); font: 600 18px/1.2 var(--font-display); }
  .big.plain { background: none; color: var(--brass); }
  .big:hover { filter: brightness(1.1); }
  .big:focus-visible { outline: 2px solid var(--on-art); outline-offset: 2px; }
  .top { flex: none; display: flex; flex-direction: column; gap: 8px; padding-top: 4px; }
  .line { display: flex; align-items: center; gap: 8px; }
  .top .line:last-child .btn { flex: 1; color: var(--ink); }
  .wrap { flex-wrap: wrap; }
  .adding { flex: none; display: flex; flex-direction: column; gap: 9px; padding: 12px 14px; border: 1px solid var(--accent); border-radius: var(--radius-sm); background: var(--bg-raised); }
  .adding h3 { margin: 0; font: 600 16px var(--font-display); color: var(--ink); }
  .adding p { font-size: 12.5px; overflow-wrap: anywhere; }
  .adding .input { flex: 1 1 130px; min-width: 0; width: auto; }
  .adding .kind { flex: 0 1 110px; }
  .folders { flex: 1; min-height: 170px; overflow: auto; scrollbar-width: thin; border: 1px solid var(--line); border-radius: var(--radius-sm); background: var(--bg-raised); }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 8px 12px; border-bottom: 1px solid var(--line); }
  .row.unsure { background: color-mix(in srgb, var(--accent) 15%, transparent); }
  .who { flex: 1 1 170px; min-width: 0; }
  .who input { box-sizing: border-box; width: 100%; padding: 2px 0; border: 0; border-bottom: 1px solid transparent; outline: 0; background: none; color: var(--ink); font: 600 16px var(--font-display); }
  .who input:hover { border-color: var(--line-strong); }
  .who input:focus { border-color: var(--accent); }
  .hid .who input { color: var(--ink-3); }
  small { font-size: 12.5px; color: var(--ink-2); }
  small button { margin-left: 8px; color: var(--accent); font-weight: 500; }
  small button:hover { text-decoration: underline; }
  .sides { flex: none; display: flex; overflow: hidden; border: 1px solid var(--line-strong); border-radius: var(--radius-sm); }
  .sides button { height: 30px; padding: 0 10px; font-size: 12.5px; font-weight: 500; color: var(--ink-2); }
  .sides button:hover { color: var(--ink); }
  .sides button.on { background: var(--accent); color: var(--accent-ink); }
  .from { padding: 12px; }
</style>
