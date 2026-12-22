<script lang="ts">
  // The party at a glance: one short row, so the rest of the Dashboard stays in view.
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {partyStat} from '../party';
  import type {Page,PageSummary} from '../types';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import Icon from './Icon.svelte';

  let {members,typeId}:{members:PageSummary[];typeId:string}=$props();
  let notes=$state.raw<Page[]>([]);
  $effect(()=>{
    let live=true;
    Promise.all(members.map(p=>api.getPage(p.id))).then(list=>{
      if(live)notes=list.filter((p):p is Page=>!!p);
    }).catch(()=>{});
    return ()=>{live=false};
  });
  const show=(p:Page,key:string)=>String(partyStat(p.props,key)??'–');
  const signed=(value:string)=>/^\d+$/.test(value)?'+'+value:value;
  function health(p:Page){
    const max=Number(partyStat(p.props,'hp_max')),hp=Number(partyStat(p.props,'hp')??max);
    return max>0&&hp>=0?{hp,max,part:Math.min(100,hp/max*100)}:null;
  }
</script>

<div class="party">
  {#each notes as p (p.id)}
    {@const hp=health(p)}
    <button class="member" data-page data-preview={p.id} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
      <span class="face" style:background-image={p.banner?'url("'+app.asset(p.banner)+'")':undefined}>
        {#if !p.banner}<Icon name="user-round" size={24} stroke={1.3}/>{/if}
      </span>
      <span class="who">
        <b>{p.title}</b>
        <small>{partyStat(p.props,'player')??''}</small>
        {#if hp}<span class="hp"><span><span style:width={hp.part+'%'}></span></span>{hp.hp}/{hp.max}</span>{/if}
      </span>
      <span class="stats">
        <span title="Armour class"><small>AC</small>{show(p,'ac')}</span>
        <span title="Initiative"><small>Init</small>{signed(show(p,'init'))}</span>
        <span title="Passive Perception"><small>PP</small>{show(p,'pp')}</span>
      </span>
    </button>
  {/each}
  <button class="add" title="Add party member" onclick={()=>app.newPage(typeId,'',{subtype:'Party member'})}>
    <Icon name="plus" size={17}/>{#if !members.length}Add your first party member{/if}
  </button>
</div>

<style>
  .party{display:flex;gap:10px;flex-wrap:wrap}
  .member{display:flex;align-items:center;gap:12px;flex:1 1 222px;max-width:420px;min-width:0;padding:8px 12px 8px 8px;text-align:left;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .member:hover{border-color:var(--accent)}
  .face{width:58px;height:58px;flex:none;display:grid;place-items:center;color:var(--ink-3);background:var(--bg-input) center 20%/cover;border:1px solid var(--accent);border-radius:var(--radius-sm)}
  .who{flex:1;min-width:0;display:grid;gap:1px}
  b{font:600 18px/1.15 var(--font-display);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  small{font-size:11.5px;color:var(--ink-2)}
  .hp{display:flex;align-items:center;gap:8px;font-size:11.5px;font-variant-numeric:tabular-nums;color:var(--ink-2)}
  .hp>span{flex:1;height:4px;background:color-mix(in srgb,var(--ink) 12%,transparent);border-radius:2px;overflow:hidden}
  .hp>span>span{display:block;height:100%;background:var(--accent)}
  .stats{display:flex;gap:11px;flex:none}
  .stats span{display:grid;justify-items:center;font:600 15px/1.2 var(--font-ui);color:var(--ink);font-variant-numeric:tabular-nums}
  .stats small{font-weight:500;font-size:10.5px}
  .add{display:flex;align-items:center;justify-content:center;gap:8px;min-width:44px;min-height:44px;padding:0 13px;font-size:13px;color:var(--ink-2);border:1px dashed var(--line-strong);border-radius:var(--radius)}
  .add:hover{color:var(--accent);border-color:var(--accent)}
</style>
