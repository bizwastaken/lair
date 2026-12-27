<script lang="ts">
  import { sound } from '../../tools/audio.svelte';
  import { ALL, soundbar } from '../../tools/soundbar.svelte';
  import { soundPage } from '../../tools/soundPage';
  import type { Channel } from '../../tools/moods';
  import Icon from '../../components/Icon.svelte';
  import SoundRow from './SoundRow.svelte';

  let { channel, find = $bindable(''), tiles }: { channel: Channel; find: string; tiles: boolean } = $props();
  const music = $derived(channel === 'background');
  const title = $derived(music ? 'Background' : 'Ambience');
  const chosen = $derived(soundbar.chosen(channel));
  const mood = $derived(chosen === ALL ? undefined : soundbar.shown.find(m => m.name === chosen));
  const fav = $derived(soundbar.isFavourite(chosen));
  const both = $derived(music && !!mood?.calm.length && !!mood.combat.length);
  const groups = $derived(soundbar.groups(channel));
  const scope = $derived([channel,chosen,soundbar.side,find].join('\n'));
  let cursor = $state({ scope:'', index:0 });
  const result = $derived(soundPage(groups, find, cursor.scope === scope ? cursor.index : 0));
  let box: HTMLDivElement;
  $effect(() => {
    void scope;
    void result.page;
    if (box) box.scrollTop = 0;
  });
</script>

<div class="find">
  <input class="input" type="search" placeholder="Find music in this view" aria-label="Find music in this view" bind:value={find} />
  <div class="pages">
    <button aria-label="Previous page" disabled={!result.page} onclick={() => cursor = { scope, index: result.page - 1 }}><Icon name="chevron-left" size={14}/></button>
    <span aria-live="polite">{result.count ? (result.start+1)+'–'+result.end+' of '+result.count : '0 results'}</span>
    <button aria-label="Next page" disabled={result.end === result.count} onclick={() => cursor = { scope, index: result.page + 1 }}><Icon name="chevron-right" size={14}/></button>
  </div>
</div>
<div class="scroll" bind:this={box}>
  <section aria-label={title}>
    <header>
      <Icon name={music ? 'music' : 'wind'} size={16}/><h3>{title}</h3>
      {#if music && mood}
        <button class="star" aria-pressed={fav} title={fav ? 'Remove from favourites' : 'Add to favourites'}
          aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} onclick={() => soundbar.setFavourite(chosen, !fav)}><Icon name="star" size={15}/></button>
      {/if}
      <button class="btn small" disabled={!soundbar.playing(channel).length} onclick={() => soundbar.stop(channel)}>Stop {title.toLowerCase()}</button>
    </header>
    {#if both}
      <div class="sides" role="group" aria-label="Calm or combat songs">
        {#each ['calm','combat'] as side}
          <button aria-pressed={soundbar.side === side} onclick={() => soundbar.choose('background', chosen, side === 'combat' ? 'combat' : 'calm')}>{side === 'combat' ? 'Combat' : 'Calm'}</button>
        {/each}
      </div>
    {/if}
    {#each result.sections as section (section.group.key)}
      {@const g = section.group}
      <div class="folder">
        <Icon name="folder-open" size={14}/><span title={g.name}>{g.name}{g.side === 'combat' && !both ? ' · Combat' : ''}</span><small>{section.total}</small>
      </div>
      <div class="rows" class:tiles>
        {#each section.rows as row (row.key)}
          <SoundRow {row} {channel} {tiles} />
        {/each}
      </div>
    {:else}
      {#if find.trim()}
        <p>No matching tracks in this view. <button class="clear" onclick={() => find = ''}>Clear search</button></p>
      {:else}
        <p>Use Add audio to add {music ? 'background music' : 'ambient sounds'}, or choose another folder.</p>
      {/if}
    {/each}
  </section>
</div>

<style>
  .find, .pages, header, .folder, .sides { display:flex; align-items:center; gap:7px; }
  .find { flex:none; flex-wrap:wrap; border-bottom:1px solid var(--line); padding-bottom:10px; }
  .find input { height:30px; flex:1 1 120px; width:0; min-width:105px; max-width:330px; padding:4px 8px; font-size:12px; }
  .pages { gap:2px; font-size:12px; color:var(--ink-2); font-variant-numeric:tabular-nums; }
  button { display:inline-flex; align-items:center; justify-content:center; min-height:25px; min-width:24px; color:var(--ink-2); }
  button:disabled { opacity:.45; }
  button:enabled:hover, .clear { color:var(--accent); }
  .scroll { min-height:144px; flex:1; overflow:auto; overscroll-behavior:contain; padding:6px 2px 0; }
  section { border:1px solid var(--line); padding:10px; background:var(--bg-note); border-radius:var(--radius-sm); }
  header { color:var(--accent); flex-wrap:wrap; }
  h3 { font:600 17px/1.2 var(--font-display); margin:2px 0 0; color:var(--ink); }
  header .btn.small { margin-left:auto; font-size:11.5px; padding:0 9px; height:26px; }
  .star[aria-pressed=true] :global(svg) { fill:var(--accent); color:var(--accent); }
  .sides { margin-top:9px; gap:4px; }
  .sides button { flex:1; font-size:12px; border:1px solid var(--line); border-radius:var(--radius-sm); }
  .sides button[aria-pressed=true] { color:var(--accent-ink); background:var(--accent); }
  .folder { font-size:12px; font-weight:550; margin:15px 0 7px; color:var(--ink-2); }
  .folder span { min-width:0; text-overflow:ellipsis; overflow:hidden; white-space:nowrap; }
  .folder small { color:var(--ink-3); font-size:11px; }
  .rows { display:grid; grid-template-columns:minmax(0,1fr); gap:5px; }
  .tiles { grid-template-columns:repeat(auto-fill,minmax(min(100%,182px),1fr)); gap:8px; }
  p { color:var(--ink-2); margin:14px 0 4px; }
  .clear { text-decoration:underline; }
  @container soundbar (max-width:310px) {
    section { padding:7px; }
    .find { gap:2px; }
    .pages button { min-width:20px; }
  }
</style>
