<script lang="ts">
  import { app } from '../store.svelte';
  import { cardTypeIds } from '../seed';
  import { emptyParty,addAsset,type PartyDesk,type Entry,type Thread } from '../party';
  import { liveSpot } from '../maps/whereabouts';
  import type { PageSummary } from '../types';
  import PartyMember from './PartyMember.svelte';
  import PartyEntry from './PartyEntry.svelte';
  import Icon from './Icon.svelte';

  let {members}:{members:PageSummary[]}=$props();
  const setting='partyDeskV1';
  const desk=$derived((app.settings[setting] as PartyDesk|undefined)??emptyParty());
  const ids=$derived(cardTypeIds(app.types));
  const kinds=$derived(new Map([...ids].map(([key,id])=>[id,key])));
  const ofType=(type:string)=>app.pages.filter(p=>p.type_id===(ids.get(type)??type));
  const locations=$derived(ofType('location'));
  const assets=$derived([...ofType('item'),...locations]);
  const quests=$derived(ofType('quest'));
  let editingPlace=$state(false);
  let adding=$state(false);
  let busy=$state(false);
  let undo=$state.raw<{previous:PartyDesk;section:string}|null>(null);
  const location=$derived(desk.location?.note?app.pageById.get(desk.location.note):undefined);

  const spot=$derived(liveSpot(desk));

  async function save(next:PartyDesk,section=''){
    if(busy)return false;
    busy=true;
    const world=app.worldPath;
    const previous=$state.snapshot(desk);
    try{
      await app.setSetting(setting,$state.snapshot(next));
      undo=section?{previous,section}:null;
      return true;
    }catch{
      if(world===app.worldPath){
        app.settings={...app.settings,[setting]:previous};
        app.notify('Could not save the party change. Check the campaign folder.','error');
      }
      return false;
    }finally{busy=false}
  }
  function objectives(id:string,goals:Thread[]){
    const previous=desk.objectives[id]??[];
    const canUndo=goals.length<previous.length||goals.some((g,i)=>previous[i]&&previous[i].done!==g.done);
    return save({...desk,objectives:{...desk.objectives,[id]:goals}},canUndo?id:'');
  }
  async function setPlace(entry?:Entry){
    const next={...desk};
    if(entry)next.location=entry;
    else delete next.location;
    if(await save(next,desk.location?'location':''))editingPlace=false;
  }
  async function add(entry:Entry,quantity:number){
    const inventory=addAsset(desk.inventory,entry,quantity);
    if(inventory===desk.inventory)return app.notify('Enter a smaller whole quantity.','error');
    if(await save({...desk,inventory}))adding=false;
  }
  function change(i:number,delta:number){
    const inventory=desk.inventory.slice();
    const quantity=inventory[i].quantity+delta;
    if(quantity<1||!Number.isSafeInteger(quantity))return;
    inventory[i]={...inventory[i],quantity};
    void save({...desk,inventory});
  }
</script>

{#snippet restore(section:string)}
  {#if undo?.section===section}
    <button class="undo" disabled={busy} onclick={()=>undo&&save(undo.previous)}><Icon name="undo-2" size={13}/>Undo</button>
  {/if}
{/snippet}

<div class="overview">
  <section class="roster" aria-label="Party roster">
    <header>
      <h2>Roster <small>{members.length}</small></h2>
      <div class="where">
        {@render restore('location')}
        <Icon name="map-pin" size={14}/>
        {#if location}
          <button data-preview={location.id} onclick={()=>app.openSplit(location!.id)}>{location.title}</button>
        {:else if desk.location}
          <span>{desk.location.name}</span>
        {/if}
        {#if spot}<span aria-hidden="true">›</span><button title="Find the party on the map" onclick={()=>app.go({name:'map',id:spot!.map,pin:'party'})}>{(spot.note&&app.pageById.get(spot.note)?.title)||spot.name||'On the map'}<Icon name="map" size={13}/></button>{/if}
        <button title="Set party location" aria-label="Set party location" onclick={()=>editingPlace=!editingPlace}>
          {#if desk.location}<Icon name="pencil" size={13}/>{:else}Set party location{/if}
        </button>
      </div>
    </header>
    {#if editingPlace}
      <PartyEntry label="Current party location" choices={locations} initial={desk.location} save={setPlace} cancel={()=>editingPlace=false} {busy}/>
      {#if desk.location}<button class="clear" disabled={busy} onclick={()=>setPlace()}>Clear party location</button>{/if}
    {/if}
    {#each members as member (member.id)}
      <PartyMember {restore} {member} {kinds} {quests} {busy} goals={desk.objectives[member.id]??[]}
        save={goals=>objectives(member.id,goals)}/>
    {:else}
      <p>Choose Add party member to start the roster. For an existing character, set Kind to Party member in All properties.</p>
    {/each}
  </section>

  <aside>
    <section class="panel" aria-label="Shared inventory">
      <header>
        <h3><Icon name="gem" size={16}/>Shared inventory</h3>
        {@render restore('inventory')}
        <button aria-expanded={adding} onclick={()=>adding=!adding}><Icon name={adding?'x':'plus'} size={14}/>{adding?'Close':'Add'}</button>
      </header>
      {#if adding}
        <PartyEntry label="Item or asset" choices={assets} stock save={add} cancel={()=>adding=false} {busy}/>
      {/if}
      <div class="list">
        {#each desk.inventory as asset,i}
          {@const linked=asset.note?app.pageById.get(asset.note):null}
          {@const title=linked?.title??asset.name}
          <div class="row stock">
            {#if linked}
              <button class="title link" data-preview={linked.id} onclick={()=>app.openSplit(linked.id)}>{title}</button>
            {:else}<span class="title">{title}</span>{/if}
            <button aria-label={'Decrease '+title} disabled={busy||asset.quantity===1} onclick={()=>change(i,-1)}><Icon name="minus" size={13}/></button>
            <span class="quantity">{asset.quantity}</span>
            <button aria-label={'Increase '+title} disabled={busy} onclick={()=>change(i,1)}><Icon name="plus" size={13}/></button>
            <button class="remove" aria-label={'Remove '+title} disabled={busy} onclick={()=>save({...desk,inventory:desk.inventory.filter((_,j)=>j!==i)},'inventory')}><Icon name="x" size={13}/></button>
          </div>
        {:else}
          {#if !adding}<p>Track supplies, treasure or a shared property. Link an item or place, or enter a name.</p>{/if}
        {/each}
      </div>
    </section>
  </aside>
</div>

<style>
  .overview{display:grid;grid-template-columns:minmax(0,1fr) minmax(320px,34%);gap:16px clamp(24px,4cqw,58px);align-items:start;margin-top:6px;font:14px/1.5 var(--font-ui);color:var(--ink);overflow-wrap:anywhere}
  aside{display:grid;gap:18px;min-width:0}
  .roster,.panel{min-width:0}
  .panel{border:1px solid var(--line-strong);background:var(--bg-raised);border-radius:var(--radius);padding:16px 18px;box-shadow:var(--paper-shadow)}
  header,.where,h2,h3,button,.row,.undo{display:flex;gap:8px;align-items:center}
  header{justify-content:space-between;flex-wrap:wrap}
  header{padding-bottom:10px;border-bottom:1px solid var(--line-strong)}
  h2,h3{color:var(--accent);font:600 24px/1.2 var(--font-display);margin:0}
  h3{font-size:20px}
  .where{color:var(--ink-2);font:500 13px var(--font-ui)}
  .where :global(svg){flex:none}
  button{font:500 13px var(--font-ui);color:var(--accent);gap:5px;min-height:24px;text-align:left}
  button:hover:not(:disabled),.link{text-decoration:underline;text-underline-offset:3px}
  button:disabled{opacity:.45}
  p,small{color:var(--ink-2)}
  small{font:12px var(--font-ui)}
  p{margin:12px 0 2px}
  .list{max-height:340px;overflow:auto}
  .row{font-size:13px;min-height:38px;padding:5px 0}
  .row+.row{border-top:1px solid var(--line)}
  .title{flex:1;min-width:0;color:var(--ink);overflow-wrap:anywhere}
  .title.link{color:var(--accent);font-weight:550}
  .stock{gap:2px}
  .stock button:not(.title){padding:4px}
  .quantity{min-width:24px;text-align:center;font-variant-numeric:tabular-nums}
  .remove{margin-left:4px;color:var(--ink-2)}
  .clear{margin-bottom:8px}
  .undo{margin-left:auto;font-size:13px;color:var(--ink-2)}
  @container(max-width:840px){
    .overview{grid-template-columns:minmax(0,1fr)}
    aside{grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))}
  }
</style>
