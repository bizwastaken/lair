<script lang="ts">
  // The players on the Dashboard: portrait cards, like the characters on Wayfarer, or a list with one line
  // each (preference `partyView`). Adding one is a button in the banner, so only players take up room here.
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {partyStat} from '../party';
  import {initiative} from '../tools/initiative.svelte';
  import {wayfarer} from '../tools/wayfarer.svelte';
  import {cardProps} from '../tools/webParty';
  import type {Page,PageSummary} from '../types';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import Icon from './Icon.svelte';

  let {members}:{members:PageSummary[]}=$props();
  let notes=$state.raw<Page[]>([]);
  $effect(()=>{
    let live=true;
    Promise.all(members.map(p=>api.getPage(p.id))).then(list=>{
      if(live)notes=list.filter((p):p is Page=>!!p);
    }).catch(()=>{});
    return ()=>{live=false};
  });
  const list=$derived(app.prefs.partyView==='list');
  // Portraits stay on one row. When they no longer fit, for a big party or a small screen, every card
  // becomes a short one with the picture at its side, so the calendar and threads stay in view.
  const GAP=12,PORTRAIT=148,ROOMY=180;
  let width=$state(0);
  const each=$derived((width+GAP)/Math.max(1,members.length)-GAP);
  const short=$derived(!list&&width>0&&each<PORTRAIT);
  const snug=$derived(!list&&!short&&each<ROOMY);
  // A player linked to Wayfarer shows their sheet's numbers. Anyone else shows what their note says.
  const characters=$derived(new Map(wayfarer.party.length?initiative.players.map(p=>[p.id,p.character]):[]));
  const numbers=(p:Page)=>cardProps(p.props,wayfarer.party.find(m=>m.characterId===characters.get(p.id)));
  const show=(p:Page,key:string)=>String(partyStat(numbers(p),key)??'–');
  const signed=(value:string)=>/^\d+$/.test(value)?'+'+value:value;
  function health(p:Page){
    const props=numbers(p),max=Number(partyStat(props,'hp_max')),hp=Number(partyStat(props,'hp')??max);
    return max>0&&hp>=0?{hp,max,part:Math.min(100,hp/max*100)}:null;
  }
</script>

<div class="party" bind:clientWidth={width} class:list class:short class:snug>
  {#if !notes.length}
    <!-- Holds the space until the notes are read, so nothing jumps. -->
    {#each members as p (p.id)}
      <div class="member waiting"><span class="face"></span><span class="who"><b>&nbsp;</b><small></small></span><span class="stats"><span><small>&nbsp;</small>&nbsp;</span></span></div>
    {/each}
  {/if}
  {#each notes as p (p.id)}
    {@const hp=health(p)}
    <button class="member" data-page data-preview={p.id} title={short?[p.title,partyStat(p.props,'player')].filter(Boolean).join(' · '):undefined} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
      <span class="face" style:background-image={p.banner?'url("'+app.asset(p.banner)+'")':undefined}>
        {#if !p.banner}<Icon name="user-round" size={list?20:46} stroke={list?1.5:1}/>{/if}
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
</div>

<style>
  .party{display:flex;gap:12px;flex-wrap:wrap}
  .member{display:flex;flex-direction:column;flex:1 1 0;max-width:236px;min-width:0;text-align:left;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);overflow:hidden;box-shadow:0 10px 22px -10px color-mix(in srgb,var(--binding) 55%,transparent)}
  .member:hover{border-color:var(--accent)}
  .face{aspect-ratio:1;display:grid;place-items:center;color:var(--ink-3);background:var(--bg-input) center 20%/cover;border-bottom:1px solid var(--line-strong)}
  .waiting{visibility:hidden}
  /* A short window keeps the calendar in view. */
  @media(max-height:820px){.face{aspect-ratio:3/2}}
  .who{min-width:0;display:grid;gap:3px;padding:11px 13px 0}
  b{padding-bottom:2px;font:600 18px/1.2 var(--font-display);color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  small{font-size:11.5px;color:var(--ink-2)}
  .hp{display:flex;align-items:center;gap:8px;font-size:11.5px;font-variant-numeric:tabular-nums;color:var(--ink-2)}
  .hp>span{flex:1;height:4px;background:color-mix(in srgb,var(--ink) 12%,transparent);border-radius:2px;overflow:hidden}
  .hp>span>span{display:block;height:100%;background:var(--accent)}
  .stats{display:flex;gap:16px;margin-top:auto;padding:7px 13px 11px}
  .stats span{display:flex;align-items:baseline;gap:5px;font:600 15px/1.2 var(--font-ui);color:var(--ink);font-variant-numeric:tabular-nums}
  .stats small{font-weight:500;font-size:10.5px}
  .snug .who{padding:9px 10px 0}
  .snug .stats{gap:4px;justify-content:space-between;padding:6px 10px 9px}
  .snug .stats span{gap:3px;font-size:13.5px}
  .snug b{font-size:16.5px}
  .short{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(204px,100%),1fr));gap:8px}
  .short .member{display:grid;grid-template:1fr auto/62px minmax(0,1fr);max-width:none;box-shadow:0 5px 12px -7px color-mix(in srgb,var(--binding) 55%,transparent)}
  .short .face{grid-row:1/3;aspect-ratio:auto;height:100%;min-height:68px;border:0;border-right:1px solid var(--line-strong)}
  .short .who{padding:6px 10px 0;gap:2px}
  .short .who>small{display:none}
  .short b{font-size:16px;padding-bottom:0}
  .short .stats{gap:10px;padding:3px 10px 6px}
  .short .stats span{gap:3px;font-size:13px}
  /* The list is one sheet. Every line has the same columns: picture, name, player, hit points, numbers. */
  .list{display:block;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);overflow:hidden;container-type:inline-size;box-shadow:0 10px 22px -10px color-mix(in srgb,var(--binding) 55%,transparent)}
  .list .member{display:grid;grid-template-columns:48px minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr) 210px;align-items:center;column-gap:16px;width:100%;max-width:none;height:48px;padding-right:16px;border:0;border-radius:0;background:none;box-shadow:none}
  .list .member+.member{border-top:1px solid var(--line)}
  .list .member:hover{background:var(--accent-soft)}
  .list .face{align-self:stretch;aspect-ratio:auto;border:0;border-right:1px solid var(--line)}
  .list .who{display:contents}
  .list b{padding:0;font-size:17px}
  .list .who>small{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .list .hp{grid-column:4;font-size:13px}
  .list .stats{grid-column:5;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0;padding:0}
  @container(max-width:760px){
    .list .member{grid-template-columns:44px minmax(0,1.2fr) minmax(0,1fr) 168px;column-gap:12px;padding-right:12px}
    .list .who>small{display:none}
    .list .hp{grid-column:3}
    .list .stats{grid-column:4}
  }
</style>
