<script lang="ts">
  let {edge,label,value,min,max,change,reset,scale=1}:{
    edge:'left'|'right'|'bottom';label:string;value:number;min:number;max:number;
    change:(n:number)=>void;reset:()=>void;scale?:number
  }=$props();
  const horizontal=$derived(edge==='bottom');
  const direction=$derived(edge==='left'?-1:1);
  let drag=$state<{start:number;value:number}>();
  function update(next:number){
    change(Math.max(min,Math.min(max,Math.round(next))));
  }
  function start(e:PointerEvent){
    if(e.button!==0)return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag={start:horizontal?e.clientY:e.clientX,value};
  }
  function keyboard(e:KeyboardEvent){
    const step=(horizontal?3:12)*direction;
    if(e.key===(horizontal?'ArrowUp':'ArrowLeft'))update(value-step);
    else if(e.key===(horizontal?'ArrowDown':'ArrowRight'))update(value+step);
    else if(e.key==='Home')update(min);
    else if(e.key==='End')update(max);
    else if(e.key==='Enter')reset();
    else return;
    e.preventDefault();e.stopPropagation();
  }
</script>
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div role="separator" tabindex="0" class={edge} class:active={!!drag}
  aria-label={label} title={label+' · Double-click to reset'}
  aria-orientation={horizontal?'horizontal':'vertical'}
  aria-valuenow={value} aria-valuemin={min} aria-valuemax={max}
  onpointerdown={start} onlostpointercapture={()=>drag=undefined}
  onpointermove={e=>{if(drag)update(drag.value+direction*scale*((horizontal?e.clientY:e.clientX)-drag.start))}}
  onkeydown={keyboard} ondblclick={reset}></div>
<style>
  div{position:absolute;z-index:30;top:0;bottom:0;width:9px;cursor:col-resize;touch-action:none;user-select:none}
  .left{left:-5px}.right{right:-4px}
  div::after{content:"";position:absolute;inset:0 3px;background:transparent}
  .bottom{top:auto;bottom:-6px;left:6px;width:calc(100% - 6px);height:12px;cursor:row-resize}
  .bottom::after{inset:5px 0;background:var(--line-strong)}
  .bottom::before{content:"";position:absolute;inset:4px 45%;background:var(--brass);border-radius:3px;z-index:1}
  div:hover::after,div:focus-visible::after,.active::after{background:var(--brass)}
</style>
