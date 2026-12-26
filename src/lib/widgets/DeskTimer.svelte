<script lang="ts">
  // The Dashboard's timer. The counting is in deskTimers, so it goes on while you look elsewhere.
  import {app} from '../store.svelte';
  import {deskTimers} from '../deskTimers.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {clock,MAX_SECS,readTime} from '../timer';
  import Icon from '../components/Icon.svelte';
  const ID='campaign-clock',MINUTES=[1,3,5,10];
  const total=$derived(Number(app.settings.deskTimerSeconds)||60);
  const left=$derived(deskTimers.left(ID,total));
  const running=$derived(deskTimers.running(ID));
  const fresh=$derived(left===total&&!running);
  let typing=$state(false);
  async function length(secs:number){
    deskTimers.reset(ID);
    try{await app.setSetting('deskTimerSeconds',secs)}
    catch{app.notify('Could not save the timer.','error')}
  }
  /** Before it starts, these set its length. After that they add or take a minute. */
  function nudge(by:number){
    if(fresh)void length(Math.min(MAX_SECS,Math.max(Math.min(total,60),total+by)));
    else deskTimers.nudge(ID,by);
  }
  function press(){
    if(!left)deskTimers.reset(ID);
    else if(running)deskTimers.pause(ID);
    else deskTimers.start(ID,total);
  }
  /** While it counts, a typed time is what is left. Otherwise it is a new length. */
  function typed(text:string){
    if(!typing)return;
    typing=false;
    if(!text.trim())return;
    const secs=readTime(text);
    if(!secs)app.notify('Type a time such as 5 for five minutes, 2:30 or 45s.','error');
    else if(running)deskTimers.set(ID,secs);
    else if(secs!==left)void length(secs);
  }
  function menu(e:MouseEvent){
    showMenu(e,[
      {head:'Timer',icon:'hourglass'},
      {label:'Type a time',icon:'pencil',run:()=>void(typing=true)},
      {label:'Reset',icon:'rotate-ccw',disabled:fresh,run:()=>deskTimers.reset(ID)},
    ]);
  }
  const focus=(el:HTMLInputElement)=>{el.focus();el.select()};
</script>
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="timer" class:over={!left} aria-label="Timer" oncontextmenu={menu}>
  <div class="durations">
    {#each MINUTES as m}<button onclick={()=>length(m*60)} aria-pressed={!typing&&total===m*60}>{m}m</button>{/each}
    <button title="Type your own time" onclick={()=>typing=true} aria-pressed={typing||!MINUTES.includes(total/60)}>Custom</button>
  </div>
  {#if typing}
    <input class="face" aria-label="Time" title="Type 5 for five minutes, 2:30 or 45s" value={clock(left||total)} {@attach focus} onblur={e=>typed(e.currentTarget.value)}
      onkeydown={e=>{if(e.key==='Enter')e.currentTarget.blur();else if(e.key==='Escape'){e.stopPropagation();typing=false}}}/>
  {:else}
    <button class="face" title="Click to type a time" onclick={()=>typing=true}><span role="timer">{left?clock(left):"Time's up"}</span></button>
  {/if}
  <div class="controls">
    <button class="btn small" aria-label="One minute less" title="One minute less" onclick={()=>nudge(-60)}>−</button>
    <button class="btn small primary" onclick={press}>{!left?'Reset':running?'Pause':fresh?'Start':'Resume'}</button>
    <button class="btn small" aria-label="One minute more" title="One minute more" onclick={()=>nudge(60)}>+</button>
    {#if !fresh&&left}<button class="btn small ghost reset" aria-label="Reset" title="Reset" onclick={()=>deskTimers.reset(ID)}><Icon name="rotate-ccw" size={13}/></button>{/if}
  </div>
</section>
<style>
  .timer{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:15px;min-height:106px;flex:1}
  .durations{display:flex;flex-wrap:wrap;justify-content:center;gap:5px}
  .durations button{font-size:12px;padding:3px 7px;border-radius:var(--radius-sm);color:var(--ink-2)}
  .durations button:hover,.durations button[aria-pressed=true]{color:var(--accent-ink);background:var(--accent)}
  .face{width:auto;max-width:100%;height:44px;padding:0 8px;border:0;border-radius:var(--radius-sm);background:none;font:600 40px/44px var(--font-display);font-variant-numeric:tabular-nums;color:var(--ink);text-align:center;white-space:nowrap}
  button.face:hover{background:color-mix(in srgb,var(--ink) 5%,transparent)}
  input.face{width:190px;background:color-mix(in srgb,var(--ink) 5%,transparent)}
  .over .face{color:var(--accent)}
  .controls{position:relative;display:flex;gap:5px}
  .btn{min-width:30px;justify-content:center}
  /* Beside the row, so the other buttons stay where they are when it appears. */
  .reset{position:absolute;left:calc(100% + 5px)}
</style>
