<script lang="ts">
  // The Dashboard's timer. The counting is in deskTimers, so it goes on while you look elsewhere. Its options are the Timer module's.
  import {app} from '../store.svelte';
  import {deskTimers} from '../deskTimers.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import {clock,longTime,MAX_BUTTONS,readTime,shortTime,type TimerButton} from '../timer';
  import Icon from '../components/Icon.svelte';
  const ID='campaign-clock';
  const total=$derived(Number(app.settings.deskTimerSeconds)||60);
  const name=$derived(String(app.settings.deskTimerName??''));
  const buttons=$derived(app.prefs.timerButtons);
  const exact=$derived(buttons.find(b=>b.secs===total&&b.name===name));
  const step=$derived(Number(app.prefs.timerStep));
  const left=$derived(deskTimers.left(ID,total));
  const running=$derived(deskTimers.running(ID));
  const fresh=$derived(left===total&&!running);
  /** Counting past the end. */
  const past=$derived(left<0);
  const soon=$derived(left>0&&!fresh&&left<=app.prefs.timerWarn);
  let typing=$state(false);
  async function length(secs:number,label=''){
    deskTimers.reset(ID);
    try{await app.setSetting('deskTimerSeconds',secs);await app.setSetting('deskTimerName',label)}
    catch{app.notify('Could not save the timer.','error')}
  }
  /** Before it starts, these set its length. After that they add or take time. */
  function nudge(by:number){
    if(fresh)void length(Math.min(86400,Math.max(Math.min(total,step),total+by)));
    else deskTimers.nudge(ID,by);
  }
  function press(){
    if(left<=0)deskTimers.reset(ID);
    else if(running)deskTimers.pause(ID);
    else deskTimers.start(ID,total,name);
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
  const on=(b:TimerButton)=>b.secs===total&&(b===exact||!exact);
  const words=(b:TimerButton)=>b.name||longTime(b.secs);
  function menu(e:MouseEvent){
    showMenu(e,[
      {head:name||'Timer',icon:'hourglass',hint:shortTime(total)},
      {label:'Set a time',icon:'hourglass',run:()=>void(typing=true)},
      {label:'Reset',icon:'rotate-ccw',disabled:fresh,run:()=>deskTimers.reset(ID)},
      ...(exact||buttons.length>=MAX_BUTTONS?[]:[{label:'Add a button for '+shortTime(total),icon:'plus',run:()=>app.setPref('timerButtons',[...buttons,{name:'',secs:total}])}]),
      ...(buttons.length?[{sep:true}]:[]),
      ...buttons.map(b=>({label:words(b),hint:b.name?shortTime(b.secs):undefined,on:on(b),run:()=>length(b.secs,b.name)})),
      {sep:true},
      {label:'Options',icon:'sliders-horizontal',run:()=>app.go({name:'settings',tab:'core:timer'})},
    ]);
  }
  const focus=(el:HTMLInputElement)=>{el.focus();el.select()};
</script>
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="timer" class:over={left<=0} class:soon aria-label={name||'Timer'} oncontextmenu={menu}>
  {#if buttons.length}
    <div class="durations">{#each buttons as b}<button title={b.name?b.name+', '+longTime(b.secs):longTime(b.secs)} onclick={()=>length(b.secs,b.name)} aria-pressed={on(b)}>{b.name||shortTime(b.secs)}</button>{/each}</div>
  {/if}
  {#if typing}
    <input class="face" aria-label="Time" value={clock(Math.max(0,left)||total)} {@attach focus} onblur={e=>typed(e.currentTarget.value)}
      onkeydown={e=>{if(e.key==='Enter')e.currentTarget.blur();else if(e.key==='Escape'){e.stopPropagation();typing=false}}}/>
  {:else}
    <button class="face" title="Click to type a time" onclick={()=>typing=true}><span role="timer">{left?clock(left):"Time's up"}</span></button>
  {/if}
  {#if app.prefs.timerBar}<div class="bar" aria-hidden="true"><i style:width={Math.min(100,Math.max(0,left/total*100))+'%'}></i></div>{/if}
  <div class="controls">
    <button class="btn small" aria-label={longTime(step)+' less'} title={longTime(step)+' less'} onclick={()=>nudge(-step)}>−</button>
    <button class="btn small primary" onclick={press}>{left<=0?'Reset':running?'Pause':fresh?'Start':'Resume'}</button>
    <button class="btn small" aria-label={longTime(step)+' more'} title={longTime(step)+' more'} onclick={()=>nudge(step)}>+</button>
    {#if !fresh&&!past&&left}<button class="btn small ghost reset" aria-label="Reset" title="Reset" onclick={()=>deskTimers.reset(ID)}><Icon name="rotate-ccw" size={13}/></button>{/if}
  </div>
</section>
<style>
  .timer{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:15px;min-height:106px;flex:1}
  .durations{display:flex;flex-wrap:wrap;justify-content:center;gap:5px}
  .durations button{max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;padding:3px 7px;border-radius:var(--radius-sm);color:var(--ink-2)}
  .durations button:hover,.durations button[aria-pressed=true]{color:var(--accent-ink);background:var(--accent)}
  .face{width:auto;max-width:100%;height:44px;padding:0 8px;border:0;border-radius:var(--radius-sm);background:none;font:600 40px/44px var(--font-display);font-variant-numeric:tabular-nums;color:var(--ink);text-align:center;white-space:nowrap}
  button.face:hover{background:color-mix(in srgb,var(--ink) 5%,transparent)}
  input.face{width:190px;background:color-mix(in srgb,var(--ink) 5%,transparent)}
  .soon .face,.over .face{color:var(--accent)}
  .bar{width:min(100%,200px);height:4px;border-radius:2px;overflow:hidden;background:color-mix(in srgb,var(--ink) 12%,transparent)}
  .bar i{display:block;height:100%;background:var(--accent)}
  .controls{position:relative;display:flex;gap:5px}
  .btn{min-width:30px;justify-content:center}
  /* Beside the row, so the other buttons stay where they are when it appears. */
  .reset{position:absolute;left:calc(100% + 5px)}
</style>
