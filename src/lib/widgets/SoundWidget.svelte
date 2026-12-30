<script lang="ts">
  import { sound } from '../tools/audio.svelte';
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

  const uid = $props.id();
  const NAMES: Record<Channel, string> = { background: 'background', ambience: 'ambience' };
  const CHANNELS: Channel[] = ['background', 'ambience'];
  $effect(() => void library.load());
  let view = $state<'lists' | 'playing' | 'sets' | 'setup' | Channel>('lists');
  let q = $state('');
  /** Setting up for the first time: the review ends with Start playing. */
  let first = $state(false);
  let adding = $state.raw<File[]>([]);
  let over = $state(false);
  let picker: HTMLInputElement;

  const empty = $derived(library.status === 'ready' && !library.music.length && !adding.length);
  const picking = $derived(view === 'background' || view === 'ambience' ? view : undefined);
  const show = (next: typeof view) => { view = view === next ? 'lists' : next; if (next === 'ambience' || next === 'background') q = ''; adding = []; };

  function selectChannel(channel: Channel, active: boolean) {
    if (picking && !active) {
      soundbar.browse(channel);
      show(channel);
    } else if (active && view === 'lists') show(channel);
    else browse(channel);
  }

  function browse(channel: Channel) {
    soundbar.browse(channel);
    q = '';
    view = 'lists';
  }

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
      {#each CHANNELS as channel, i}
        {#if i}
          <button class="switcher" title="Switch between background and ambience" aria-label="Switch folder view" onclick={() => browse(soundbar.active === 'background' ? 'ambience' : 'background')}>
            <Icon name="arrow-right-left" size={15}/>
          </button>
        {/if}
        {@const name = soundbar.chosen(channel)}
        {@const active = soundbar.active === channel}
        <div class="pick" class:active>
          <button class="choice" aria-pressed={active} title={active ? 'Choose a folder' : 'Show ' + NAMES[channel]}
            onclick={() => selectChannel(channel,active)}>
            {name === ALL ? 'All ' + NAMES[channel] : name}
          </button>
          <button class="arrow" aria-label={'Choose ' + NAMES[channel] + ' folder'} aria-expanded={view === channel}
            onclick={() => { if (!active) soundbar.browse(channel); show(channel); }}>
            <Icon name="chevron-down" size={14}/>
          </button>
        </div>
      {/each}
    </div>
    {#if picking}
      {#key picking}<MoodPicker channel={picking} close={() => (view = 'lists')} />{/key}
    {:else if view === 'setup'}
      <MusicSetup mode="later" bind:adding folder={() => folder()} songs={() => picker.click()} done={finish} />
    {:else}
      <div class="toolbar">
        <div class="layout" role="group" aria-label="Track layout">
          {#each [true, false] as tiles}
            {@const label = tiles ? 'Tile view' : 'List view'}
            <button aria-label={label} title={label} aria-pressed={soundbar.tiles === tiles} onclick={() => { soundbar.setTiles(tiles); view = 'lists'; }}>
              <Icon name={tiles ? 'layout-grid' : 'list'} size={14}/>
            </button>
          {/each}
        </div>
        <button class="sets" aria-pressed={view === 'sets'} onclick={() => show('sets')}>Set lists</button>
        <button class="btn small primary add" onclick={() => picker.click()}><Icon name="upload" size={14}/>Add audio</button>
        <button class="manage" aria-label="Manage audio folders" title="Manage audio folders" onclick={() => show('setup')}><Icon name="settings-2" size={16}/></button>
      </div>
      <div class="mixer">
        {#each CHANNELS as channel}
          {@const label = channel === 'background' ? 'Background' : 'Ambience'}
          {@const level = sound.levelled(channel)}
          <label for={uid + channel}>{label}</label>
          <input id={uid + channel} type="range" min="0" max="1" step="0.01" aria-label={label + ' volume'}
            value={sound.volumes[channel]} title={Math.round(sound.volumes[channel]*100)+'%'}
            oninput={e => sound.setVolume(channel, e.currentTarget.valueAsNumber)} />
          <button class="level" aria-pressed={level} aria-label={'Level ' + NAMES[channel] + ' volume'}
            title={level ? 'Turn off automatic volume levelling' : 'Match the volume of tracks in this channel'}
            onclick={() => sound.setLevelled(channel, !level).catch(() => app.notify('Could not save volume settings.', 'error'))}>
            <Icon name="scale" size={13}/>Level
          </button>
        {/each}
      </div>
      <div class="actions">
        <button class="btn primary small" disabled={!sound.playing.length} onclick={() => sound.stopAll()}>Stop all</button>
        <button class="btn small" aria-pressed={view === 'playing'} onclick={() => show('playing')}>
          <Icon name="audio-lines" size={15}/>Now playing{sound.playing.length ? ' (' + sound.playing.length + ')' : ''}
        </button>
      </div>
      {#if view === 'sets' || view === 'playing'}
        <div class="drawer">
          <button class="back" onclick={() => (view = 'lists')}><Icon name="arrow-left" size={14}/>Back to tracks</button>
          {#if view === 'sets'}<SetLists />{:else}<SoundStage />{/if}
        </div>
      {:else}
        <SongList channel={soundbar.active} bind:find={q} tiles={soundbar.tiles} />
      {/if}
    {/if}
  {/if}
</div>

<style>
  .snd { container: soundbar / inline-size; display:flex; flex-direction:column; gap:8px; height:100%; min-height:0; font:13px/1.35 var(--font-ui); color:var(--ink); }
  .over { outline:2px dashed var(--accent); outline-offset:3px; }
  .picks, .toolbar, .actions, .mixer { flex:none; display:flex; align-items:center; gap:6px; }
  .picks { display:grid; grid-template-columns:minmax(0,1fr) 24px minmax(0,1fr); gap:5px; }
  button { display:inline-flex; align-items:center; justify-content:center; color:var(--ink-2); gap:5px; min-height:26px; font-size:12px; }
  button:hover:not(:disabled), button[aria-pressed=true] { color:var(--accent); }
  .pick { display:flex; min-width:0; background:var(--bg-input); border:1px solid var(--line-strong); border-radius:var(--radius-sm); }
  .pick.active { border-color:var(--accent); box-shadow:inset 0 0 0 1px var(--accent); }
  .choice { display:block; text-align:left; padding:0 0 0 9px; color:var(--ink); min-width:0; height:30px; flex:1; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; font-size:13px; }
  .arrow[aria-expanded=true] :global(svg){transform:rotate(180deg)}
  .arrow, .manage { width:26px; flex:none; }
  .layout { display:flex; gap:2px; padding:2px; border:1px solid var(--line); border-radius:var(--radius-sm); }
  .layout button { width:28px; min-height:22px; }
  .layout button[aria-pressed=true], .sets[aria-pressed=true], .actions button[aria-pressed=true] { background:var(--accent-soft); box-shadow:inset 0 0 0 1px var(--line-strong); border-radius:var(--radius-sm); }
  .sets { padding:0 6px; margin-right:auto; }
  .btn.small { height:27px; padding:0 10px; font-size:12px; }
  .btn.primary, .btn.primary:hover:not(:disabled) { color:var(--accent-ink); }
  .mixer { display:grid; grid-template-columns:auto minmax(0,1fr) auto; gap:5px 12px; padding:8px 10px; border:1px solid var(--line); background:var(--bg-input); border-radius:var(--radius-sm); }
  label { font-weight:550; font-size:12px; }
  input[type=range] { width:100%; margin:0; min-width:0; accent-color:var(--accent); cursor:pointer; }
  .snd :global(:is(.mixer,.controls) input[type=range]) { appearance:none; background:transparent; height:20px; }
  .snd :global(:is(.mixer,.controls) input[type=range]::-webkit-slider-runnable-track) { height:2px; background:color-mix(in srgb,var(--ink) 48%,transparent); }
  .snd :global(:is(.mixer,.controls) input[type=range]::-webkit-slider-thumb) { appearance:none; height:15px; width:15px; border-radius:50%; margin-top:-6.5px; background:var(--accent); }
  .snd :global(:is(.mixer,.controls) input[type=range]::-moz-range-track) { height:2px; background:var(--line-strong); }
  .snd :global(:is(.mixer,.controls) input[type=range]::-moz-range-thumb) { height:15px; width:15px; border:0; border-radius:50%; background:var(--accent); }
  .level { min-height:22px; padding:0 9px; border-radius:20px; border:1px solid var(--line-strong); font-size:11px; }
  .level[aria-pressed=true] { border-color:var(--accent); background:var(--accent-soft); }
  .actions { justify-content:space-between; }
  .drawer { display:flex; flex-direction:column; flex:1; min-height:125px; gap:6px; overflow:auto; border-top:1px solid var(--line); padding-top:6px; }
  .back { align-self:flex-start; flex:none; }
  @container soundbar (max-width:290px) {
    .choice { padding-left:6px; font-size:12px; }
    .arrow { width:20px; }
    .toolbar { gap:2px; flex-wrap:wrap; }
    .mixer { padding:6px; column-gap:6px; }
    .btn.small { padding:0 6px; }
    .layout button { width:22px; }
  }
</style>
