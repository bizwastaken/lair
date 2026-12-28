<script lang="ts">
  import { ALL, soundbar } from '../../tools/soundbar.svelte';
  import type { Channel, Mood, MusicGroup } from '../../tools/moods';
  import Icon from '../../components/Icon.svelte';

  let { channel, close }: { channel: Channel; close: () => void } = $props();
  const music = $derived(channel === 'background');
  const chosen = $derived(soundbar.chosen(channel));
  let query = $state('');
  let collapsed = $state<Record<string,boolean>>({});
  const search = $derived(query.trim().toLowerCase());
  const folders = $derived(soundbar.shown.filter(m => music ? m.calm.length || m.combat.length : m.ambience.length));
  const groups = $derived.by(() => {
    const matches = folders.filter(m => m.name.toLowerCase().includes(search));
    if (!music) return [{ name:'Ambience', items:matches }];
    const rest = matches.filter(m => !soundbar.isFavourite(m.name));
    return [
      { name:'Favourites', items:matches.filter(m => soundbar.isFavourite(m.name)) },
      { name:'Background', items:rest.filter(m => m.calm.length) },
      { name:'Combat', items:rest.filter(m => !m.calm.length) }
    ];
  });
  function count(list:MusicGroup[]){
    return list.reduce((n,g)=>n+g.tracks.length+g.playlists.reduce((s,p)=>s+p.tracks.length,0),0);
  }
  const total = $derived(folders.reduce((n,m)=>n+(music?count(m.calm)+count(m.combat):count(m.ambience)),0));
  function pick(m?:Mood, combat=false) {
    soundbar.choose(channel,m?.name??ALL,combat?'combat':'calm');
    close();
  }
  function keys(e:KeyboardEvent){
    if(e.key==='Escape'){e.stopPropagation();close()}
    if(e.key==='Enter'&&search){
      const first=groups.flatMap(g=>g.items)[0];
      if(first)pick(first,music&&!first.calm.length);
    }
  }
</script>

<div class="book">
  <div class="top">
    <label><Icon name="search" size={15}/>
      <!-- svelte-ignore a11y_autofocus -->
      <input type="search" autofocus placeholder="Find a folder" aria-label="Find a folder" bind:value={query} onkeydown={keys}/>
    </label>
    <button class="btn small ghost icon" aria-label="Close folders" title="Close folders" onclick={close}><Icon name="x" size={16}/></button>
  </div>
  {#if !search}
    <button class="row all" aria-pressed={chosen===ALL} onclick={()=>pick()}>
      <Icon name={music?'music':'wind'} size={15}/><span>{music?'All background':'All ambience'}</span><small>{total}</small>
    </button>
  {/if}
  <div class="folders">
    {#each groups as group (group.name)}
      {#if group.items.length}
        {@const open=!!search||!collapsed[group.name]}
        <button class="heading" aria-expanded={open} disabled={!!search} onclick={()=>collapsed[group.name]=open}>
          {#if !search}<Icon name={open?'chevron-down':'chevron-right'} size={13}/>{/if}
          {group.name}<small>{group.items.length}</small>
        </button>
        {#if open}
          {#each group.items as m (m.name)}
            {@const mixed=music&&m.calm.length>0&&m.combat.length>0}
            {@const battle=music&&!m.calm.length}
            {@const active=chosen===m.name}
            {@const tracks=count(music?(battle?m.combat:m.calm):m.ambience)}
            <div class="entry" class:active>
              <button class="row" aria-pressed={active&&(!mixed||soundbar.side==='calm')} title={m.name+' · '+tracks+' tracks'} onclick={()=>pick(m,battle)}>
                <Icon name={active?'folder-open':battle?'swords':'folder'} size={15}/>
                <span>{m.name}</span><small>{tracks}</small>
              </button>
              {#if mixed}
                <button class="combat" title={'Combat tracks in '+m.name} aria-label={'Combat tracks in '+m.name} aria-pressed={active&&soundbar.side==='combat'} onclick={()=>pick(m,true)}>
                  <Icon name="swords" size={14}/>{count(m.combat)}
                </button>
              {/if}
              {#if music}
                {@const favourite=soundbar.isFavourite(m.name)}
                <button class="star" aria-label={'Favourite '+m.name} aria-pressed={favourite} title={favourite?'Remove from favourites':'Add to favourites'} onclick={()=>soundbar.setFavourite(m.name,!favourite)}><Icon name="star" size={14}/></button>
              {/if}
            </div>
          {/each}
        {/if}
      {/if}
    {/each}
    {#if !groups.some(g=>g.items.length)}<p>{search?'No matching folders.':'No folders in this channel.'}</p>{/if}
  </div>
</div>
<style>
  .book{flex:1;min-height:0;display:flex;flex-direction:column;gap:5px}
  .top,label,.entry,button{display:flex;align-items:center}
  .top{gap:6px}
  label{flex:1;gap:8px;padding:0 9px;background:var(--bg-input);border:1px solid var(--line-strong);border-radius:var(--radius-sm);color:var(--ink-3)}
  label:focus-within{border-color:var(--accent)}
  input{background:none;border:0;outline:none;height:30px;color:var(--ink);font:inherit;min-width:0;flex:1}
  .folders{overflow:auto;overscroll-behavior:contain;min-height:0;scrollbar-width:thin}
  button{font:inherit;color:inherit;text-align:left;gap:8px;border-radius:var(--radius-sm)}
  .heading{width:100%;padding:10px 7px 6px;color:var(--ink-2);font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;border-top:1px solid var(--line);border-radius:0}
  .heading:disabled{opacity:1}
  .entry{border-radius:var(--radius-sm)}
  .row{flex:1;min-width:0;padding:7px 10px;min-height:34px}
  .row span{flex:1;overflow-wrap:anywhere}
  .row :global(svg){flex:none;color:var(--ink-2)}
  small,.combat{font-size:12px;font-variant-numeric:tabular-nums;color:var(--ink-2)}
  .all{flex:none;width:100%;font-weight:600}
  .combat,.star{height:28px;justify-content:center}
  .combat{gap:5px;padding:0 8px}
  .star{width:30px;color:var(--ink-3)}
  .star[aria-pressed=true] :global(svg){fill:currentColor}
  .active,.all[aria-pressed=true]{background:color-mix(in srgb,var(--accent) 11%,transparent);box-shadow:inset 2px 0 var(--accent)}
  button:enabled:hover,.combat[aria-pressed=true]{background:color-mix(in srgb,var(--accent) 12%,transparent)}
  button[aria-pressed=true],.row[aria-pressed=true] :global(svg){color:var(--accent)}
  p{color:var(--ink-2);padding:6px}
</style>
