<script lang="ts">
  // The Soundbar in one line: its two tracks, Background and Ambience, each with play, next and stop.
  import {library} from '../tools/library.svelte';
  import {splitTitle,type Channel} from '../tools/moods';
  import {ALL,soundbar} from '../tools/soundbar.svelte';
  import {showTool} from '../toolkit.svelte';
  import Icon from '../components/Icon.svelte';
  const TRACKS:{id:Channel;name:string;many:string}[]=[{id:'background',name:'Background',many:'songs'},{id:'ambience',name:'Ambience',many:'sounds'}];
  $effect(()=>void library.load());
  const ready=(id:Channel)=>library.music.some(g=>g.channel===id);
</script>
<section class="line" aria-label="Soundbar">
  {#if library.status==='ready'&&!library.music.length}
    <Icon name="music" size={18}/><span class="what"><b>Soundbar</b><small>No music yet</small></span>
    <button class="btn small" onclick={()=>showTool('Soundbar')}>Add your music</button>
  {:else}
    {#each TRACKS as t (t.id)}
      {@const on=soundbar.playing(t.id)}
      {@const one=on.length===1?on[0]:undefined}
      {@const running=on.some(p=>!p.paused)}
      {@const mood=soundbar.chosen(t.id)}
      {@const label=(running?'Pause ':on.length?'Resume ':'Play ')+t.name.toLowerCase()}
      <div class="track">
        <button class="btn icon" class:primary={on.length>0} title={label} aria-label={label} disabled={!on.length&&!ready(t.id)} onclick={()=>soundbar.toggle(t.id)}><Icon name={running?'pause':'play'} size={16}/></button>
        <button class="what" title={one?`${one.track.name}. Open the Soundbar`:'Open the Soundbar'} onclick={()=>showTool('Soundbar')}><small>{t.name}{on.length&&!running?', paused':''}</small>
          <b>{one?splitTitle(one.track.name)[0]:on.length?`${on.length} ${t.many} together`:mood===ALL?'Nothing playing':mood}</b></button>
        {#if one}<button class="btn icon small ghost" title={'Next '+t.many.slice(0,-1)} aria-label={'Next '+t.many.slice(0,-1)} onclick={()=>soundbar.step(one,1)}><Icon name="skip-forward" size={14}/></button>{/if}
        {#if on.length}<button class="btn icon small ghost" title={'Stop '+t.name.toLowerCase()} aria-label={'Stop '+t.name.toLowerCase()} onclick={()=>soundbar.stop(t.id)}><Icon name="square" size={13}/></button>{/if}
      </div>
    {/each}
  {/if}
</section>
<style>
  .line{container-type:inline-size;display:flex;align-items:center;gap:11px;height:100%;padding:0 13px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .line>:global(svg){flex:none;color:var(--accent)}
  .track{flex:1 1 0;display:flex;align-items:center;gap:9px;min-width:0}
  .track+.track{padding-left:11px;border-left:1px solid var(--line)}
  .what{flex:1;min-width:0;display:grid;text-align:left}
  b,small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  b{font:600 15.5px/1.25 var(--font-display);color:var(--ink)}
  small{font-size:12px;color:var(--ink-2)}
  .btn{flex:none}
  /* Too little room for both names: the buttons that are one click away in the Soundbar go first. */
  @container(max-width:430px){.track .ghost{display:none}.track{gap:7px}}
</style>
