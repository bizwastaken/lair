<script lang="ts">
  // The party as portrait cards, like the characters on Wayfarer. In a small widget, one line each.
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {partyStat} from '../party';
  import type {Page,PageSummary} from '../types';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import Icon from './Icon.svelte';

  let {members,typeId,compact=false,pairs=false}:{members:PageSummary[];typeId:string;/** One line each, in a small widget. */compact?:boolean;/** Two to a row. */pairs?:boolean}=$props();
  let notes=$state.raw<Page[]>([]);
  $effect(()=>{
    let live=true;
    Promise.all(members.map(p=>api.getPage(p.id))).then(list=>{
      if(live)notes=list.filter((p):p is Page=>!!p);
    }).catch(()=>{});
    return ()=>{live=false};
  });
  // Portraits stay on one row. When they no longer fit, for a big party or a small screen, every card
  // becomes a short one with the picture at its side, so the calendar and threads stay in view.
  const GAP=12,ADD=44,PORTRAIT=148,ROOMY=180;
  let width=$state(0);
  const each=$derived((width-ADD)/Math.max(1,members.length)-GAP);
  const short=$derived(!compact&&!pairs&&width>0&&members.length>0&&each<PORTRAIT);
  const snug=$derived(!short&&each<ROOMY);
  const show=(p:Page,key:string)=>String(partyStat(p.props,key)??'–');
  const signed=(value:string)=>/^\d+$/.test(value)?'+'+value:value;
  function health(p:Page){
    const max=Number(partyStat(p.props,'hp_max')),hp=Number(partyStat(p.props,'hp')??max);
    return max>0&&hp>=0?{hp,max,part:Math.min(100,hp/max*100)}:null;
  }
</script>

<!-- What a card holds before anything is filled in, so an empty one is exactly as tall. -->
{#snippet blank()}
  <span class="who" aria-hidden="true"><b>&nbsp;</b><small></small></span>
  <span class="stats" aria-hidden="true"><span><small>&nbsp;</small>&nbsp;</span></span>
{/snippet}

<div class="party" bind:clientWidth={width} class:compact class:pairs class:short class:snug={snug&&!compact&&!pairs}>
  {#if !notes.length&&!compact}
    <!-- Holds the space until the notes are read, so nothing jumps. -->
    {#each members as p (p.id)}<div class="member waiting"><span class="face"></span>{@render blank()}</div>{/each}
  {/if}
  {#each notes as p (p.id)}
    {@const hp=health(p)}
    <button class="member" data-page data-preview={p.id} title={short?[p.title,partyStat(p.props,'player')].filter(Boolean).join(' · '):undefined} onclick={e=>app.openPage(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
      <span class="face" style:background-image={p.banner?'url("'+app.asset(p.banner)+'")':undefined}>
        {#if !p.banner}<Icon name="user-round" size={46} stroke={1}/>{/if}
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
  {#if !members.length&&!compact}
    <!-- A short card in the look of the filled ones, so an empty party never leaves a tall blank box. -->
    <button class="member first" onclick={()=>app.newPartyMember(typeId)}>
      <span class="face"><Icon name="user-round" size={34} stroke={1.2}/></span>
      <span class="who"><b>Add a party member</b><small>Their picture and stats will show here.</small></span>
      <span class="plus"><Icon name="plus" size={18}/></span>
    </button>
  {:else}
    <button class="add" title="Add party member" aria-label="Add party member" onclick={()=>app.newPartyMember(typeId)}>
      <Icon name="plus" size={17}/>{#if !members.length}Add your first party member{/if}
    </button>
  {/if}
</div>

<style>
  .party{display:flex;gap:12px;flex-wrap:wrap}
  .member{display:flex;flex-direction:column;flex:1 1 0;max-width:236px;min-width:0;text-align:left;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);overflow:hidden;box-shadow:0 10px 22px -10px color-mix(in srgb,var(--binding) 55%,transparent)}
  .member:hover{border-color:var(--accent)}
  .face{aspect-ratio:1;display:grid;place-items:center;color:var(--ink-3);background:var(--bg-input) center 20%/cover;border-bottom:1px solid var(--line-strong)}
  .waiting{visibility:hidden}
  .first{flex:0 1 440px;max-width:none;flex-direction:row;align-items:center;min-height:84px}
  .first .face{align-self:stretch;flex:none;width:84px;aspect-ratio:auto;border-bottom:0;border-right:1px solid var(--line-strong)}
  .first .who{flex:1;padding:10px 4px 10px 16px}
  .first b{white-space:normal}
  .first small{font-size:12.5px;line-height:1.35}
  .plus{flex:none;display:grid;place-items:center;width:34px;height:34px;margin:0 14px 0 8px;color:var(--accent-ink);background:var(--accent);border-radius:var(--radius-sm)}
  .first:hover .plus{background:var(--accent-lite)}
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
  .short{position:relative;padding-right:52px;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(204px,100%),1fr));gap:8px}
  .short .member{display:grid;grid-template:1fr auto/62px minmax(0,1fr);max-width:none;box-shadow:0 5px 12px -7px color-mix(in srgb,var(--binding) 55%,transparent)}
  .short .face{grid-row:1/3;aspect-ratio:auto;height:100%;min-height:68px;border:0;border-right:1px solid var(--line-strong)}
  .short .who{padding:6px 10px 0;gap:2px}
  .short .who>small{display:none}
  .short b{font-size:16px;padding-bottom:0}
  .short .stats{gap:10px;padding:3px 10px 6px}
  .short .stats span{gap:3px;font-size:13px}
  /* At the side, so it never takes a row of its own. */
  .short .add{position:absolute;right:0;bottom:0}
  .pairs .member{flex-basis:max(222px,calc(50% - 5px));max-width:none}
  .pairs .member~.add{display:none}
  .compact{flex-direction:column;flex-wrap:nowrap;gap:0;height:100%;overflow:auto;padding:4px 14px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .compact .member{flex-direction:row;align-items:center;gap:12px;box-shadow:none;flex:1 0 34px;max-width:none;padding:2px 0;border:0;border-top:1px solid var(--line);border-radius:0;background:none}
  .compact .member:first-child{border-top:0}
  .compact .member:hover b{color:var(--link)}
  .compact :is(.face,small){display:none}
  .compact .stats{margin:0;padding:0}
  .compact .who{padding:0;flex:1;display:flex;align-items:center;gap:10px}
  .compact b{flex:1;font-size:15.5px}
  .compact .hp{flex:0 1 48%}
  .compact .stats span:not(:first-child){display:none}
  .compact .stats span{display:inline;font-size:13.5px}
  .compact .stats small{display:inline;margin-right:4px}
  .compact .add{flex:none;align-self:stretch;width:auto;height:30px;margin:4px 0;border:0;box-shadow:none}
  .compact .member~.add{display:none}
  /* A small button at the foot of the cards, whatever their height. */
  .add{flex:none;align-self:flex-end;display:flex;align-items:center;justify-content:center;gap:8px;width:44px;height:44px;font-size:13px;color:var(--accent);background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:0 5px 12px -7px color-mix(in srgb,var(--binding) 55%,transparent)}
  .add:hover{color:var(--accent);border-color:var(--accent)}
</style>
