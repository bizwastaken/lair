<script lang="ts">
  // An encounter saved with levels alone does not say who is fighting.
  import {onMount} from 'svelte';
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {initiative} from './initiative.svelte';
  import {sameLevels} from './tableMath';
  let {levels,start,cancel}:{levels:number[];start:(members:string[])=>void;cancel:()=>void}=$props();
  let people=$state.raw<{id:string;title:string;level:number}[]>();
  let chosen=$state<string[]>([]);
  const waiting=(id:string)=>initiative.combat.list.some(c=>c.page===id);
  const joining=$derived(people?.filter(p=>chosen.includes(p.id)||waiting(p.id))??[]);
  const matched=$derived(sameLevels(levels,joining.map(p=>p.level)));
  const list=(values:number[])=>values.length?values.length+(values.length===1?' character':' characters')+' · level '+values.join(', '):'no characters';
  onMount(()=>{
    let active=true;
    const members=app.pages.filter(p=>p.subtype==='Party member');
    Promise.all(members.map(p=>api.getPage(p.id))).then(pages=>{
      if(!active)return;
      const found=members.map((p,i)=>({id:p.id,title:p.title,level:Math.min(20,Math.max(1,Math.trunc(Number(pages[i]?.props.level))||1))}));
      if(sameLevels(levels,found.map(p=>p.level)))return start(found.map(p=>p.id));
      chosen=found.map(p=>p.id);
      people=found;
    }).catch(()=>{if(active){app.notify('Could not read the campaign party.','error');cancel()}});
    return ()=>{active=false};
  });
  function toggle(id:string){chosen=chosen.includes(id)?chosen.filter(v=>v!==id):[...chosen,id]}
</script>
{#if people}
  <section aria-label="Choose who joins">
    <strong>{matched?'The party matches this budget':'The party does not match this budget'}</strong>
    <p>Budget: {list(levels)}<br/>Joining: {list(joining.map(p=>p.level))}</p>
    {#each people as p (p.id)}
      <label><input type="checkbox" checked={chosen.includes(p.id)||waiting(p.id)} disabled={waiting(p.id)} onchange={()=>toggle(p.id)}/>
        {p.title}<small>{waiting(p.id)?'Already in Initiative':'Level '+p.level}</small></label>
    {/each}
    <footer>
      <button type="button" class="btn small primary" onclick={()=>start(chosen)}>{joining.length?'Start Combat with '+joining.length:'Start Combat with foes only'}</button>
      <button type="button" class="btn small ghost" onclick={cancel}>Cancel</button>
    </footer>
  </section>
{/if}
<style>
  section{display:grid;gap:8px;border:1px solid var(--line);border-left:3px solid var(--accent);background:var(--bg-raised);padding:12px;font-size:13px}
  strong{color:var(--accent)}
  p{margin:0;color:var(--ink-2);font-size:12px}
  label{display:flex;align-items:center;gap:7px}
  input{accent-color:var(--accent)}
  small{margin-left:auto;color:var(--ink-2);font-size:12px}
  footer{display:flex;flex-wrap:wrap;gap:7px}
</style>
