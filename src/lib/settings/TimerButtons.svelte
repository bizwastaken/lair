<script lang="ts">
  // The timer's ready-made lengths: a name if you want one, and a time.
  import {app} from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import {MAX_BUTTONS,readTime,shortTime,type TimerButton} from '../timer';
  let {value,change}:{value:TimerButton[];change:(next:TimerButton[])=>unknown}=$props();
  const edit=(i:number,patch:Partial<TimerButton>)=>change(value.map((b,n)=>n===i?{...b,...patch}:b));
  function time(i:number,el:HTMLInputElement){
    const secs=readTime(el.value);
    if(secs)void edit(i,{secs});
    else app.notify('Type a time such as 5 for five minutes, 2:30 or 45s.','error');
    el.value=shortTime(secs??value[i].secs);
  }
  /** One that isn't there yet. */
  const next=()=>[2,15,20,30,60,1,3,5,10].map(m=>m*60).find(s=>!value.some(b=>b.secs===s))??60;
  const leave=(e:KeyboardEvent&{currentTarget:HTMLInputElement})=>{if(e.key==='Enter')e.currentTarget.blur()};
</script>
<div class="list">
  {#each value as b,i}
    <div>
      <input class="input" aria-label={'Name of button '+(i+1)} placeholder="Name (optional)" maxlength="24" value={b.name} onchange={e=>edit(i,{name:e.currentTarget.value.trim()})} onkeydown={leave}/>
      <input class="input time" aria-label={'Time of button '+(i+1)} value={shortTime(b.secs)} onchange={e=>time(i,e.currentTarget)} onkeydown={leave}/>
      <button class="btn small ghost icon" title="Remove" aria-label={'Remove '+(b.name||shortTime(b.secs))} onclick={()=>change(value.filter((_,n)=>n!==i))}><Icon name="x" size={13}/></button>
    </div>
  {/each}
  <button class="btn small" disabled={value.length>=MAX_BUTTONS} onclick={()=>change([...value,{name:'',secs:next()}])}><Icon name="plus" size={13}/>Add a button</button>
</div>
<style>
  .list{display:flex;flex-direction:column;align-items:flex-start;gap:6px}
  .list div{display:flex;align-items:center;gap:6px}
  .input{width:150px;min-width:0}
  .time{width:76px;text-align:center}
</style>
