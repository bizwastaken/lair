<script lang="ts">
  // One named timer on the Dashboard. The counting is in deskTimers, so it goes on while you look elsewhere.
  import {clock,deskTimers} from '../deskTimers.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import type {Placed} from '../deskLayout';
  let {item,change,named=true}:{named?:boolean;item:Placed;change:(c:Partial<Placed>)=>void}=$props();
  const total=$derived(item.secs??300);
  const left=$derived(deskTimers.left(item.id,total));
  const running=$derived(deskTimers.running(item.id));
  function length(secs:number){deskTimers.reset(item.id);change({secs})}
  /** Before it starts, the buttons set its length. After that they add or take a minute. */
  function nudge(by:number){
    if(running||left!==total)deskTimers.nudge(item.id,by);
    else length(Math.max(60,total+by));
  }
  function press(){
    if(running)deskTimers.pause(item.id);
    else if(!left)deskTimers.reset(item.id);
    else deskTimers.start(item.id,total,item.name??'');
  }
  function menu(e:MouseEvent){
    showMenu(e,[
      {head:item.name||'Timer',icon:'hourglass'},
      {label:'Reset',icon:'rotate-ccw',disabled:left===total&&!running,run:()=>deskTimers.reset(item.id)},
      {sep:true},
      ...[1,3,5,10,15,30,60].map(m=>({label:m===60?'1 hour':m+(m===1?' minute':' minutes'),on:total===m*60,run:()=>length(m*60)})),
    ]);
  }
</script>
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="timer" class:over={!left} aria-label={item.name||'Timer'} oncontextmenu={menu}>
  {#if named}<input aria-label="Timer name" placeholder="Name this timer" value={item.name??''} onchange={e=>change({name:e.currentTarget.value.trim()})} onkeydown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>{:else}
    <div class="durations">{#each [1,3,5,10] as m}<button onclick={()=>length(m*60)} aria-pressed={total===m*60}>{m}m</button>{/each}</div>
  {/if}
  <strong role="timer" title="Right-click to choose a length">{left?clock(left):"Time's up"}</strong>
  <div>
    <button class="btn small" aria-label="One minute less" title="One minute less" onclick={()=>nudge(-60)}>−</button>
    <button class="btn small primary" onclick={press}>{running?'Pause':left?left===total?'Start':'Resume':'Reset'}</button>
    <button class="btn small" aria-label="One minute more" title="One minute more" onclick={()=>nudge(60)}>+</button>
  </div>
</section>
<style>
  .timer{display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:6px;height:100%;padding:12px 10px 14px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .durations button{font-size:12px;padding:3px 7px;border-radius:var(--radius-sm);color:var(--ink-2)}
  .durations button:hover,.durations button[aria-pressed=true]{color:var(--accent-ink);background:var(--accent)}
  .over{border-color:var(--accent)}
  input{width:100%;min-width:0;padding:3px 4px;border:0;border-radius:var(--radius-sm);background:none;color:var(--ink);font:600 14px var(--font-ui);text-align:center;text-overflow:ellipsis}
  input:hover{background:color-mix(in srgb,var(--ink) 5%,transparent)}
  input::placeholder{color:var(--ink-3);font-weight:400}
  strong{font:500 36px/1 var(--font-ui);font-variant-numeric:tabular-nums;color:var(--ink);white-space:nowrap}
  .over strong{font-size:25px;color:var(--accent)}
  div{display:flex;gap:5px}
  .btn{min-width:30px;justify-content:center}
</style>
