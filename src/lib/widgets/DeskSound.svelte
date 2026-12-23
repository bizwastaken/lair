<script lang="ts">
  // The Soundbar in one line: what is playing, with pause and stop.
  import {sound} from '../tools/audio.svelte';
  import {showTool} from '../toolkit.svelte';
  import Icon from '../components/Icon.svelte';
  const now=$derived(sound.playing.find(p=>p.channel==='background')??sound.playing[0]);
  const others=$derived(sound.playing.length-1);
</script>
<section class="line" aria-label="Soundbar">
  {#if now}
    <button class="btn icon primary" title={now.paused?'Resume':'Pause'} aria-label={now.paused?'Resume':'Pause'} onclick={()=>sound.togglePause(now.key)}><Icon name={now.paused?'play':'pause'} size={16}/></button>
    <button class="what" title="Open the Soundbar" onclick={()=>showTool('Soundbar')}><b>{now.track.name}</b><small>{now.paused?'Paused':'Playing'}{others?`, and ${others} more`:''}</small></button>
    {#if now.list}<button class="btn icon ghost" title="Next song" aria-label="Next song" onclick={()=>sound.skip(now.key,1)}><Icon name="skip-forward" size={15}/></button>{/if}
    <button class="btn icon ghost" title="Stop everything" aria-label="Stop everything" onclick={()=>sound.stopAll()}><Icon name="square" size={14}/></button>
  {:else}
    <Icon name="music" size={18}/><span class="what"><b>Soundbar</b><small>Nothing is playing</small></span>
    <button class="btn small" onclick={()=>showTool('Soundbar')}>Choose music</button>
  {/if}
</section>
<style>
  .line{display:flex;align-items:center;gap:11px;height:100%;padding:0 15px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .line>:global(svg){flex:none;color:var(--accent)}
  .what{flex:1;min-width:0;display:grid;text-align:left}
  b,small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  b{font:600 17px/1.25 var(--font-display);color:var(--ink)}
  small{font-size:12px;color:var(--ink-2)}
  .btn{flex:none}
</style>
