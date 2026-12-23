<script lang="ts">
  // Type part of a name, pick a note.
  import {app} from '../store.svelte';
  import type {PageSummary} from '../types';
  import Icon from '../components/Icon.svelte';
  let {pages,placeholder='Find a note',onpick}:{pages:PageSummary[];placeholder?:string;onpick:(id:string)=>void}=$props();
  let query=$state(''),at=$state(0),open=$state(false);
  const hits=$derived.by(()=>{
    const q=query.trim().toLowerCase();
    if(!q)return [];
    const rank=(p:PageSummary)=>{const t=p.title.toLowerCase();return t.startsWith(q)?0:t.includes(' '+q)?1:2};
    return pages.filter(p=>p.title.toLowerCase().includes(q)).sort((a,b)=>rank(a)-rank(b)||a.title.length-b.title.length).slice(0,8);
  });
  function pick(p?:PageSummary){if(!p)return;query='';open=false;onpick(p.id)}
  function key(e:KeyboardEvent){
    if(e.key==='ArrowDown')at=Math.min(hits.length-1,at+1);
    else if(e.key==='ArrowUp')at=Math.max(0,at-1);
    else if(e.key==='Enter')pick(hits[at]);
    else if(e.key==='Escape'&&query)query='';
    else return;
    e.preventDefault();e.stopPropagation();
  }
</script>
<div class="find">
  <Icon name="search" size={14}/>
  <input class="input" {placeholder} aria-label={placeholder} bind:value={query} oninput={()=>{at=0;open=true}} onfocus={()=>open=true} onblur={()=>open=false} onkeydown={key}/>
  {#if open&&query.trim()}
    <div class="hits">
      {#each hits as p,i (p.id)}
        {@const t=app.typeById.get(p.type_id)}
        <button class:at={i===at} onpointerdown={e=>{e.preventDefault();pick(p)}}><i style:background={t?.color}></i><span>{p.title}</span><small>{p.subtype||t?.name}</small></button>
      {:else}<p>No note by that name.</p>{/each}
    </div>
  {/if}
</div>
<style>
  .find{position:relative;width:230px}
  .find>:global(svg){position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--ink-3);pointer-events:none}
  .input{width:100%;height:32px;padding-left:31px;font-size:13px}
  .hits{position:absolute;top:calc(100% + 5px);left:0;width:320px;padding:4px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius-sm);z-index:9}
  .hits button{display:flex;align-items:center;gap:8px;width:100%;padding:6px 8px;text-align:left;color:var(--ink);font-size:13px;border-radius:3px}
  .hits button.at,.hits button:hover{background:color-mix(in srgb,var(--accent) 14%,transparent)}
  .hits i{width:8px;height:8px;border-radius:50%;flex:none}
  .hits span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .hits small{color:var(--ink-3);font-size:11.5px}
  p{margin:6px 8px;font-size:12.5px;color:var(--ink-2)}
</style>
