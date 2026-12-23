<script lang="ts">
  // The battlemap library: every map in the campaign as a card, with search, pins and groups.
  // It works like the Modules panel (ModulesPanel.svelte), in the page's colours.
  import {app} from '../../lib/store.svelte';
  import {menu,showMenu,type MenuItem} from '../../lib/contextmenu.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import type {BattleMap} from '../../lib/types';
  import {groundImage,grounds,type Ground} from './grounds';
  import {mapPicture,thumb} from './picture';
  import type {Scene} from './scene';
  import {forget,group,groupNames,pin,readShelf,renameGroup,sections,type Shelf} from './shelf';
  let {maps,id,busy,choose,rename,duplicate,remove,addPictures,addGround}:{
    maps:BattleMap[];id:string;busy:boolean;choose:(id:string)=>void;rename:(map:BattleMap,name:string)=>void;
    duplicate:(map:BattleMap)=>Promise<BattleMap|undefined>;/** True once it is gone. */ remove:(map:BattleMap)=>Promise<boolean>;addPictures:()=>void;addGround:(kind:Ground)=>void;
  }=$props();
  const KEY='battleShelfV1';
  const shelf=$derived(readShelf(app.settings[KEY]));
  const current=$derived(maps.find(m=>m.id===id));
  let find=$state(''),open=$state(false);
  /** What is being typed: a map's name, a new group for a map, or a group's own name. */
  let edit=$state.raw<{of:string;what:'name'|'group'|'heading';value:string}>();
  let panel:HTMLDivElement,trigger:HTMLButtonElement;
  let search=$state<HTMLInputElement>();
  const shown=$derived(sections(maps,shelf,find));
  const wanted=$derived(find.trim().toLowerCase());
  const plain=$derived([['','Blank mat'],...Object.entries(grounds).map(([kind,[label]])=>[kind,label])].filter(g=>g[1].toLowerCase().includes(wanted)) as [Ground|'',string][]);

  const store=(next:Shelf)=>app.setSetting(KEY,next).catch(()=>app.notify('Could not save the library.','error'));
  const close=()=>panel.hidePopover();
  function pickMap(next:string){close();choose(next)}
  function start(kind:Ground|''){close();if(kind)addGround(kind);else choose('')}
  function holds(m:BattleMap){
    const s=app.settings['battle.'+m.id] as Partial<Scene>|undefined;
    const count=(n:number|undefined,one:string)=>n?[n+' '+one+(n===1?'':'s')]:[];
    return [...count(s?.tokens?.length,'token'),...count(s?.notes?.length,'note')].join(' · ');
  }
  function options(e:MouseEvent,m:BattleMap){
    const mine=shelf.groups[m.id],names=groupNames(shelf,maps);
    const groups:MenuItem[]=[
      ...names.map(name=>({label:name,on:name===mine,run:()=>store(group(shelf,maps,m.id,name===mine?'':name))})),
      ...(names.length?[{sep:true} as MenuItem]:[]),
      {label:'New group',icon:'plus',run:()=>{edit={of:m.id,what:'group',value:''}}},
      ...(mine?[{label:'Remove from group',icon:'x',run:()=>store(group(shelf,maps,m.id,''))}]:[]),
    ];
    showMenu(e,[{head:m.name,icon:'map'},
      {label:'Open',icon:'swords',run:()=>pickMap(m.id)},
      {label:shelf.pins.includes(m.id)?'Unpin':'Pin to the top',icon:'pin',run:()=>store(pin(shelf,m.id))},
      {label:'Rename',icon:'pencil',run:()=>{edit={of:m.id,what:'name',value:m.name}}},
      {label:'Group',icon:'folder',sub:groups},
      {label:'Duplicate',icon:'copy',hint:'With everything on it',run:async()=>{const copy=await duplicate(m);if(copy&&mine)void store(group(shelf,maps,copy.id,mine))}},
      {sep:true},
      {label:'Delete',icon:'trash-2',danger:true,confirm:true,run:async()=>{if(await remove(m))void store(forget(shelf,m.id))}}]);
  }
  function finish(){
    const done=edit;edit=undefined;
    if(!done)return;
    const value=done.value.trim(),map=maps.find(m=>m.id===done.of);
    if(!value)return;
    if(done.what==='heading'){if(value!==done.of)void store(renameGroup(shelf,done.of,value))}
    else if(map&&done.what==='group')void store(group(shelf,maps,map.id,value));
    else if(map&&value!==map.name)rename(map,value);
  }
  /** Under its button, and always inside the window. */
  function place(){
    const view=panel.ownerDocument.defaultView!,at=trigger.getBoundingClientRect(),wide=Math.min(760,view.innerWidth-16);
    panel.style.width=wide+'px';
    panel.style.left=Math.max(8,Math.min(at.left,view.innerWidth-wide-8))+'px';
    panel.style.top=at.bottom+6+'px';
    panel.style.maxHeight=Math.max(220,view.innerHeight-at.bottom-20)+'px';
  }
  /** A click elsewhere closes it, but not one in the menu of a card, which is outside the panel. */
  function away(el:HTMLElement){
    const doc=el.ownerDocument;
    const press=(e:Event)=>{const at=e.target as Element;if(!panel.contains(at)&&!trigger.contains(at)&&!at.closest?.('.ctx,.scrim'))close()};
    const key=(e:KeyboardEvent)=>{if(e.key!=='Escape'||menu.open||edit)return;e.preventDefault();e.stopPropagation();close();trigger.focus()};
    doc.addEventListener('pointerdown',press,true);doc.addEventListener('keydown',key,true);
    return ()=>{doc.removeEventListener('pointerdown',press,true);doc.removeEventListener('keydown',key,true)};
  }
  function toggled(e:ToggleEvent){open=e.newState==='open';if(open)search?.focus({preventScroll:true})}
  /** Arrow keys walk the cards as they are laid out. Enter in the search box opens the first match. */
  function keys(e:KeyboardEvent){
    if(edit)return;
    const cards=[...panel.querySelectorAll<HTMLButtonElement>('.open')],here=panel.ownerDocument.activeElement;
    // The VTT's one-letter shortcuts are not for here.
    if(e.key!=='Escape')e.stopPropagation();
    if(e.key==='Enter'&&here===search&&wanted){e.preventDefault();cards[0]?.click();return}
    if(!e.key.startsWith('Arrow')||here===search&&e.key!=='ArrowDown'||!cards.length)return;
    e.preventDefault();
    const i=cards.indexOf(here as HTMLButtonElement);
    if(i<0)return cards[0].focus();
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')return cards[i+(e.key==='ArrowLeft'?-1:1)]?.focus();
    const from=cards[i].getBoundingClientRect(),down=e.key==='ArrowDown';
    const far=(c:HTMLElement)=>{const r=c.getBoundingClientRect();return Math.abs(r.top-from.top)*4+Math.abs(r.left-from.left)};
    const next=cards.filter(c=>{const t=c.getBoundingClientRect().top;return down?t>from.top+4:t<from.top-4}).sort((a,b)=>far(a)-far(b))[0];
    if(next)next.focus();else if(!down)search?.focus();
  }
  function ready(el:HTMLInputElement){el.focus();el.select()}
</script>
{#snippet field(label:string)}
  <input class="edit" aria-label={label} placeholder={label} maxlength="60" value={edit!.value} {@attach ready} oninput={e=>{if(edit)edit={...edit,value:e.currentTarget.value}}} onblur={finish}
    onkeydown={e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();finish()}else if(e.key==='Escape'){e.preventDefault();edit=undefined}}}/>
{/snippet}
<button class="input now" bind:this={trigger} popovertarget="battlemap-library" title="Battlemap library" aria-label={'Battlemap: '+(current?.name??'Blank mat')} aria-haspopup="dialog" aria-expanded={open} disabled={busy}><span>{current?.name??'Blank mat'}</span><Icon name="chevron-down" size={15}/></button>
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="panel" id="battlemap-library" popover="manual" role="dialog" tabindex="-1" aria-label="Battlemaps" bind:this={panel}
  onbeforetoggle={e=>{if(e.newState==='open'){find='';edit=undefined;place()}}} ontoggle={toggled} onkeydown={keys}>
  <div class="top">
    <h2>Battlemaps</h2>
    <label><Icon name="search" size={14}/><input type="search" placeholder="Find a battlemap" aria-label="Find a battlemap" bind:value={find} bind:this={search}/></label>
    <button class="btn small primary" title="Choose one or more pictures" disabled={busy} onclick={addPictures}>Add<Icon name="plus" size={14}/></button>
  </div>
  <div class="list">
    {#if open}
    <span hidden {@attach away}></span>
    {#each shown as s (s.title+s.group)}
      <h3>{#if edit?.what==='heading'&&edit.of===s.title&&s.group}{@render field('Group name')}
        {:else}{s.title}{#if s.group}<button title="Rename group" aria-label={'Rename '+s.title} onclick={()=>edit={of:s.title,what:'heading',value:s.title}}><Icon name="pencil" size={12}/></button>{/if}{/if}</h3>
      <div class="grid">
        {#each s.maps as m (m.id)}
          {@const pinned=shelf.pins.includes(m.id)}
          {@const inside=holds(m)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div class="card" class:current={m.id===id} oncontextmenu={e=>options(e,m)}>
            <button class="open" aria-label={m.name} aria-current={m.id===id?'true':undefined} onclick={()=>pickMap(m.id)}>
              <span class="pic">{#if m.image}{#await thumb(m)}<i></i>{:then src}<img {src} alt=""/>{/await}{/if}{#if m.id===id}<em>Open now</em>{/if}</span>
            </button>
            {#if edit?.of===m.id&&edit.what!=='heading'}{@render field(edit.what==='name'?'Battlemap name':'Name of the new group')}
            {:else}<div class="about"><b title={m.name}>{m.name}</b>{#if inside}<small>{inside}</small>{/if}</div>{/if}
            <button class="pin" class:on={pinned} aria-pressed={pinned} title={pinned?'Unpin':'Pin to the top'} aria-label={(pinned?'Unpin ':'Pin ')+m.name} onclick={()=>store(pin(shelf,m.id))}><Icon name="pin" size={13}/></button>
            <button class="more" title="Rename, group, duplicate or delete" aria-label={'Options for '+m.name} aria-haspopup="menu" onclick={e=>options(e,m)}><Icon name="ellipsis" size={15}/></button>
          </div>
        {/each}
      </div>
    {/each}
    {#if !maps.length}<p>No battlemaps yet. Select <b>Add</b> to choose pictures, or drop them onto the VTT.</p>{/if}
    {#if plain.length}
      <h3>Plain grounds</h3>
      <div class="grid small">
        {#each plain as [kind,label] (label)}
          <div class="card" class:current={!kind&&!current}>
            <button class="open" title={kind?'Add a new battlemap with this ground':'Open the blank mat'} aria-label={label} onclick={()=>start(kind)}>
              <span class="pic">{#if kind}<img src={mapPicture(groundImage(kind))} alt="" loading="lazy" decoding="async"/>{/if}{#if !kind&&!current}<em>Open now</em>{/if}</span>
            </button>
            <div class="about"><b>{label}</b></div>
          </div>
        {/each}
      </div>
    {/if}
    {#if maps.length&&!shown.length&&!plain.length}<p>No battlemap matches that.</p>{/if}
    {/if}
  </div>
</div>
<style>
  .now{width:clamp(150px,28%,320px);color:var(--ink);display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;font:13px var(--font-ui)}
  .now span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .panel{position:fixed;inset:auto;margin:0;padding:0;overflow:hidden;color:var(--ink);font:13px var(--font-ui);
    background:color-mix(in srgb,var(--bg-raised) 88%,transparent);backdrop-filter:blur(12px) saturate(1.3);
    border:1px solid color-mix(in srgb,var(--ink) 18%,transparent);border-radius:calc(var(--radius) + 6px);box-shadow:var(--shadow);
    opacity:0;translate:0 -8px;pointer-events:none;transition:opacity .1s ease-out,translate .13s cubic-bezier(.2,.8,.3,1),overlay .1s allow-discrete,display .1s allow-discrete}
  .panel:popover-open{display:flex;flex-direction:column;opacity:1;translate:0;pointer-events:auto}
  @starting-style{.panel:popover-open{opacity:.5;translate:0 -8px}}
  .top{display:flex;align-items:center;gap:12px;padding:14px 16px 10px}
  h2{margin:0;font:650 21px/1 var(--font-display)}
  label{display:flex;align-items:center;gap:7px;flex:1;max-width:260px;min-width:0;margin-left:auto;height:32px;padding:0 11px;border:1px solid var(--line-strong);border-radius:20px;background:var(--bg-input);color:var(--ink-3)}
  label:focus-within{border-color:var(--accent)}
  input{min-width:0;background:none;border:0;outline:0;font:inherit;color:var(--ink)}
  label input{flex:1}
  .list{flex:1;min-height:0;overflow-y:auto;padding:0 16px 16px}
  h3{display:flex;align-items:center;gap:6px;margin:14px 0 8px;font:600 10px var(--font-ui);letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}
  h3:first-child{margin-top:4px}
  h3 button{padding:3px;color:var(--ink-3);opacity:0}
  h3:hover button,h3 button:focus-visible{opacity:1}
  h3 .edit{text-transform:none;letter-spacing:0;font:13px var(--font-ui)}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:12px}
  .grid.small{grid-template-columns:repeat(auto-fill,minmax(112px,1fr))}
  .card{position:relative;display:flex;flex-direction:column;gap:6px;min-width:0}
  .open{display:block;border-radius:var(--radius)}
  .pic{position:relative;display:block;aspect-ratio:1.55;overflow:hidden;border:1px solid var(--line-strong);border-radius:var(--radius);background:var(--bg-note);transition:translate .14s}
  img{display:block;width:100%;height:100%;object-fit:cover}
  .open:hover .pic,.open:focus-visible .pic{border-color:var(--accent);translate:0 -2px}
  .current .pic{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
  em{position:absolute;left:6px;bottom:6px;padding:2px 8px;border-radius:20px;font:600 11px var(--font-ui);color:var(--accent-ink);background:var(--accent)}
  .about{padding:0 24px 0 2px;min-width:0}
  b{display:block;font:600 15px/1.25 var(--font-display);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  small{font:12px var(--font-ui);color:var(--ink-2)}
  p b{display:inline;font:600 13px var(--font-ui)}
  .edit{width:100%;padding:4px 7px;border:1px solid var(--accent);border-radius:var(--radius-sm);background:var(--bg-input)}
  .pin,.more{position:absolute;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;color:var(--ink-2)}
  .pin{top:6px;right:6px;opacity:0;background:color-mix(in srgb,var(--bg-raised) 86%,transparent)}
  .card:hover .pin,.card:focus-within .pin,.pin.on{opacity:1}
  .pin.on,.pin:hover,.more:hover,h3 button:hover{color:var(--accent)}
  .more{right:-3px;bottom:0}
  .more:hover{background:color-mix(in srgb,var(--ink) 9%,transparent)}
  .card:has(.edit) .more{display:none}
  p{margin:0;padding:22px;text-align:center;color:var(--ink-2)}
  @media(prefers-reduced-motion:reduce){.panel,.pic{transition:none}}
</style>
