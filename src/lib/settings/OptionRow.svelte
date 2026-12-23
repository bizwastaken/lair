<script lang="ts">
  import {app} from '../store.svelte';
  import {changed,limitsOf,readOption,saveOptions,usualOf} from './optionStore.svelte';
  import Icon from '../components/Icon.svelte';
  import Row from './Row.svelte';
  import Switch from './Switch.svelte';
  import TimerButtons from './TimerButtons.svelte';
  import {playTimerSound} from '../timerSound';
  import type {TimerButton} from '../timer';
  import type {Option} from './options';
  let {option}:{option:Option}=$props();
  const value=$derived(readOption(option));
  const limits=$derived(limitsOf(option));
  async function set(next:unknown){
    await saveOptions([[option,next]]);
    if(option.key==='timerSound'||option.key==='timerVolume')hear();
  }
  const hear=()=>playTimerSound(app.prefs.timerSound,app.prefs.timerVolume);
  function flip(id:string){
    const on=value as string[];
    void set(option.choices!.map(c=>c[0]).filter(c=>c===id?!on.includes(id):on.includes(c)));
  }
</script>
<Row label={option.label} hint={option.hint}>
  {#if option.key==='newNoteType'}
    <select class="input" aria-label={option.label} value={app.noteType} onchange={e=>set(e.currentTarget.value)}>
      {#each app.types as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
    </select>
  {:else if option.key==='timerButtons'}
    <TimerButtons value={value as TimerButton[]} change={set}/>
  {:else if option.many}
    <div class="many" role="group" aria-label={option.label}>
      {#each option.choices??[] as [id,label]}{@const on=(value as string[]).includes(id)}<button aria-pressed={on} onclick={()=>flip(id)}>{#if on}<Icon name="check" size={12}/>{/if}{label}</button>{/each}
    </div>
  {:else if option.choices&&option.choices.length>4}
    {#if option.key==='timerSound'}<button class="btn small ghost" disabled={value==='off'} onclick={hear}>Play</button>{/if}
    <select class="input" aria-label={option.label} value={value} onchange={e=>set(e.currentTarget.value)}>{#each option.choices as [id,label]}<option value={id}>{label}</option>{/each}</select>
  {:else if option.choices}
    <div class="segments" role="group" aria-label={option.label}>
      {#each option.choices as [id,label]}<button aria-pressed={value===id} onclick={()=>set(id)}>{label}</button>{/each}
    </div>
  {:else if limits}
    <button class="btn small ghost icon" title={'Reset '+option.label.toLowerCase()} disabled={!changed(option)} onclick={()=>set(usualOf(option))}><Icon name="rotate-ccw" size={13}/></button>
    <input type="range" aria-label={option.label} min={limits[0]} max={limits[1]} step={limits[2]} value={value as number} onchange={e=>set(e.currentTarget.valueAsNumber)}/>
    <output>{value}{option.unit??''}</output>
  {:else}
    <Switch on={value as boolean} label={option.label} change={set}/>
  {/if}
</Row>
<style>
  select{width:auto;min-width:170px}
  .segments{display:flex;border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden}
  .segments button{padding:7px 13px;font:500 13px var(--font-ui);color:var(--ink-2);white-space:nowrap}
  .segments button[aria-pressed=true]{background:var(--accent);color:var(--accent-ink)}
  .segments button[aria-pressed=false]:hover{background:var(--accent-soft)}
  .many{display:flex;flex-wrap:wrap;gap:6px}
  .many button{display:flex;align-items:center;gap:5px;padding:5px 11px;border:1px solid var(--line-strong);border-radius:20px;font:500 12.5px var(--font-ui);color:var(--ink-2)}
  .many button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
  .many button[aria-pressed=false]:hover{background:var(--accent-soft)}
  output{min-width:52px;text-align:right;font-size:13px;font-variant-numeric:tabular-nums;color:var(--ink-2)}
  input[type=range]{width:150px}
</style>
