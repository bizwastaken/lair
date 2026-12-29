<script lang="ts">
  // Adds a Commoner, Guard or other everyday person to the fight in two clicks.
  import Icon from '../components/Icon.svelte';
  import {BASICS,compendium,vitals,type Entry} from './compendium.svelte';
  import {initiative} from './initiative.svelte';
  const id=$props.id();
  let box:HTMLDivElement,button:HTMLButtonElement;
  let count=$state<number|null>(1);
  let open=$state(false);
  // The DM's own version of a creature wins over the built-in one.
  const rows=$derived(BASICS.map(e=>{const entry=compendium.bySlug(e.slug)??e;return {name:e.name,entry,...vitals(entry)}}));
  function place(e:ToggleEvent){
    open=e.newState==='open';
    if(!open)return;
    const at=button.getBoundingClientRect(),size=box.getBoundingClientRect();
    box.style.left=Math.max(8,Math.min(at.right,innerWidth-8)-size.width)+'px';
    box.style.top=Math.max(8,at.top-size.height-6)+'px';
  }
  // Escape closes only this list, not the panel it sits in.
  function escape(e:KeyboardEvent){
    if(e.key!=='Escape'||!open)return;
    e.preventDefault();
    e.stopPropagation();
    box.hidePopover();
    button.focus();
  }
  function add(entry:Entry,name:string){
    // Commoners are bystanders. Everyone else is there to fight.
    initiative.addCreature(entry,count??1,name==='Commoner'?'ally':'foe');
    count=1;
    box.hidePopover();
  }
</script>
<svelte:window onresize={()=>box?.hidePopover()}/>

<button class="btn sm ghost" bind:this={button} popovertarget={id} title="Add basic creature" aria-label="Add basic creature" aria-expanded={open} onkeydown={escape}><Icon name="user-plus" size={15}/></button>
<div class="basics" {id} popover="auto" bind:this={box} ontoggle={place} onkeydown={escape} tabindex="-1" role="dialog" aria-label="Add basic creature">
  <label>Quantity<input class="input" type="number" min="1" max="20" bind:value={count}/></label>
  {#each rows as r (r.name)}
    <button onclick={()=>add(r.entry,r.name)}><span>{r.name}</span><small>AC {r.ac}</small><small>{r.hp} HP</small></button>
  {/each}
</div>

<style>
  .basics{position:fixed;inset:auto;margin:0;width:270px;max-height:calc(100dvh - 16px);overflow:auto;padding:5px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-raised);color:var(--ink);box-shadow:var(--shadow)}
  label{display:flex;align-items:center;justify-content:space-between;padding:3px 4px 6px 8px;margin-bottom:4px;border-bottom:1px solid var(--line);font-size:13px;color:var(--ink-2)}
  label input{width:58px;padding:4px 6px;text-align:right}
  .basics button{display:grid;grid-template-columns:1fr 44px 44px;align-items:baseline;gap:6px;width:100%;padding:6px 8px;border-radius:6px;font-size:13px;text-align:left;color:var(--ink)}
  .basics button:hover,.basics button:focus-visible{background:var(--glass-soft)}
  small{font-size:12px;text-align:right;white-space:nowrap;color:var(--ink-2)}
</style>
