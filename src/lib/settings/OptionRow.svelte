<script lang="ts">
  import {app} from '../store.svelte';
  import {prefDefaults,prefLimits,type Prefs} from '../prefs';
  import Icon from '../components/Icon.svelte';
  import Row from './Row.svelte';
  import Switch from './Switch.svelte';
  import type {Option} from './options';
  let {option}:{option:Option}=$props();
  const value=$derived(app.prefs[option.key]);
  const limits=$derived((prefLimits as unknown as Record<string,[number,number,number]>)[option.key]);
  async function set(next:unknown){
    const before=$state.snapshot(app.settings.prefsV1);
    try{await app.setPref(option.key,next as Prefs[typeof option.key])}
    catch{app.settings.prefsV1=before;app.notify('Could not save that setting.','error')}
  }
</script>
<Row label={option.label} hint={option.hint}>
  {#if option.key==='newNoteType'}
    <select class="input" aria-label={option.label} value={app.noteType} onchange={e=>set(e.currentTarget.value)}>
      {#each app.types as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
    </select>
  {:else if option.choices}
    <div class="segments" role="group" aria-label={option.label}>
      {#each option.choices as [id,label]}<button aria-pressed={value===id} onclick={()=>set(id)}>{label}</button>{/each}
    </div>
  {:else if limits}
    <button class="btn small ghost icon" title={'Reset '+option.label.toLowerCase()} disabled={value===prefDefaults[option.key]} onclick={()=>set(prefDefaults[option.key])}><Icon name="rotate-ccw" size={13}/></button>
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
  output{min-width:52px;text-align:right;font-size:13px;font-variant-numeric:tabular-nums;color:var(--ink-2)}
  input[type=range]{width:150px}
</style>
