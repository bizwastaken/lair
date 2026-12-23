<script lang="ts">
  // The Soundbar: a background track and an ambience track on a small stage, a mood for
  // each, and both song lists open underneath. Setting it up happens in the same panel.
  import { app } from '../store.svelte';
  import { ALL, AUDIO, soundbar } from '../tools/soundbar.svelte';
  import { library } from '../tools/library.svelte';
  import type { Channel } from '../tools/moods';
  import Icon from '../components/Icon.svelte';
  import MoodPicker from './sound/MoodPicker.svelte';
  import MusicSetup from './sound/MusicSetup.svelte';
  import SetLists from './sound/SetLists.svelte';
  import SongList from './sound/SongList.svelte';
  import SoundStage from './sound/SoundStage.svelte';

  const NAMES: Record<Channel, string> = { background: 'background', ambience: 'ambience' };
  const CHANNELS: Channel[] = ['background', 'ambience'];
  $effect(() => void library.load());
  let view = $state<'lists' | 'sets' | 'setup' | Channel>('lists');
  let q = $state('');
  /** Setting up for the first time: the review ends with Start playing. */
  let first = $state(false);
  let adding = $state.raw<File[]>([]);
  let over = $state(false);
  let picker: HTMLInputElement;

  const empty = $derived(library.status === 'ready' && !library.music.length && !adding.length);
  const picking = $derived(view === 'background' || view === 'ambience' ? view : undefined);
  const show = (next: typeof view) => { view = view === next ? 'lists' : next; q = ''; adding = []; };

  async function folder(instead = false) {
    const fresh = !library.music.length;
    if (!(await soundbar.chooseFolder(instead))) return;
    first ||= fresh;
    view = 'setup';
  }
  function offer(files: File[]) {
    const songs = files.filter((f) => AUDIO.test(f.name));
    if (songs.length < files.length) app.notify(songs.length ? 'Some of those are not songs, so they were left out.' : 'MP3, OGG, WAV, FLAC and M4A songs work here.', songs.length ? undefined : 'error');
    if (!songs.length) return;
    adding = songs;
    q = '';
    view = 'setup';
  }
  function drop(e: DragEvent) {
    over = false;
    const data = e.dataTransfer;
    if (!data?.types.includes('Files')) return;
    e.preventDefault();
    if ([...data.items].some((i) => i.webkitGetAsEntry?.()?.isDirectory)) return app.notify('To bring a whole folder, use the “Add a folder” button. It then plays from where it is.');
    offer([...data.files]);
  }
  function finish() {
    soundbar.settle();
    first = false;
    adding = [];
    view = 'lists';
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="snd" class:over
  ondragover={(e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); over = true; } }}
  ondragleave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) over = false; }}
  ondrop={drop}>
  <input bind:this={picker} type="file" multiple accept=".mp3,.ogg,.wav,.flac,.m4a,.opus,.webm" hidden onchange={(e) => { offer([...(e.currentTarget.files ?? [])]); e.currentTarget.value = ''; }} />
  {#if library.status !== 'ready'}
    <p class="muted">Reading your music…</p>
  {:else if empty}
    <MusicSetup mode="empty" folder={() => folder()} songs={() => picker.click()} />
  {:else if view === 'setup' && (first || !library.music.length)}
    <MusicSetup mode="first" bind:adding folder={() => folder(true)} songs={() => picker.click()} done={finish} />
  {:else}
    <div class="picks">
      {#each CHANNELS as c (c)}
        {@const name = soundbar.chosen(c)}
        <button class="pick" class:open={view === c} aria-expanded={view === c} title={c === 'background' ? 'Choose the background mood' : 'Choose the ambience'} onclick={() => show(c)}>
          <span>{name === ALL ? 'All ' + NAMES[c] : name}</span><Icon name="chevron-down" size={16} stroke={2.5} />
        </button>
      {/each}
    </div>
    {#if picking}
      <MoodPicker channel={picking} close={() => (view = 'lists')} />
    {:else}
      <SoundStage />
      <div class="tools">
        <label class="find"><Icon name="search" size={15} /><input type="search" placeholder="Find a song or sound" aria-label="Find a song or sound" bind:value={q} oninput={() => (view = 'lists')} /></label>
        <button class="btn" class:on={view === 'sets'} aria-expanded={view === 'sets'} onclick={() => show('sets')}>Set lists</button>
        <button class="btn" class:on={view === 'setup'} aria-expanded={view === 'setup'} title="Add songs, and choose what's calm, combat or ambience" onclick={() => show('setup')}>Add music</button>
      </div>
      {#if view === 'sets'}<SetLists />
      {:else if view === 'setup'}<MusicSetup mode="later" bind:adding folder={() => folder()} songs={() => picker.click()} done={finish} />
      {:else}
        <SongList channel="background" find={q} />
        <SongList channel="ambience" find={q} />
      {/if}
    {/if}
  {/if}
</div>

<style>
  .snd { container: soundbar / inline-size; display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; font-size: 13.5px; color: var(--ink); }
  .over { outline: 2px dashed var(--accent); outline-offset: 3px; border-radius: var(--radius-sm); }
  p { margin: 0; }
  .picks { flex: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .pick { display: flex; align-items: center; gap: 8px; min-width: 0; height: 42px; padding: 0 12px; border: 1px solid var(--line-strong); border-radius: var(--radius-sm); background: var(--bg-input); color: var(--ink); font: 600 16px var(--font-display); text-align: left; }
  .pick span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pick :global(svg) { flex: none; color: var(--accent); transition: transform 0.15s ease; }
  .pick:hover, .pick.open { border-color: var(--accent); }
  .pick.open { box-shadow: inset 0 0 0 1px var(--accent); }
  .pick.open :global(svg) { transform: rotate(180deg); }
  .tools { flex: none; display: flex; flex-wrap: wrap; gap: 8px; }
  .find { flex: 1 1 0; display: flex; align-items: center; gap: 8px; min-width: 0; height: 34px; padding: 0 10px; border: 1px solid var(--line-strong); border-radius: var(--radius-sm); background: var(--bg-input); color: var(--ink-3); }
  .find:focus-within { border-color: var(--accent); }
  .find input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--ink); font: inherit; }
  .tools .btn { height: 34px; font-size: 13px; color: var(--ink); }
  .tools .btn.on { border-color: var(--accent); color: var(--accent); }
  @container soundbar (max-width: 430px) {
    .find { flex-basis: 100%; }
    .tools .btn { flex: 1; }
  }
</style>
