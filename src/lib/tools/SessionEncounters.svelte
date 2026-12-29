<script lang="ts">
  import {app} from '../store.svelte';
  import {showTool} from '../toolkit.svelte';
  import {compendium,xpOf,vitals} from './compendium.svelte';
  import {initiative} from './initiative.svelte';
  import {drawer} from './reference.svelte';
  import {type Encounter} from './tableMath';
  import JoinParty from './JoinParty.svelte';
  import Icon from '../components/Icon.svelte';
  /** `only` shows these encounters instead of the ones linked to the note. */
  let {pageId,reading:locked,only}:{pageId:string;reading:boolean;only?:string[]}=$props();
  const reading=$derived(locked||!!only);
  const all=$derived((app.settings.encountersV1 as Encounter[]|undefined)??[]);
  const links=$derived((app.settings.sessionEncountersV1 as Record<string,string[]>|undefined)??{});
  const ids=$derived((only??links[pageId]??[]).filter(id=>all.some(e=>e.id===id)));
  const available=$derived(all.filter(e=>!ids.includes(e.id)));
  initiative.sync();
  $effect(()=>{if(ids.length)void compendium.load()});
  function attach(next:string[]){
    app.setSetting('sessionEncountersV1',{...links,[pageId]:next});
  }
  let joining=$state('');
  async function deploy(e:Encounter,start=false,joined=e.memberIds){
    const foes=e.foes.map(f=>({...f,entry:compendium.bySlug(f.slug)!}));
    if(foes.some(f=>!f.entry))return;
    if(start&&!joined&&initiative.ready.length){joining=e.id;return}
    joining='';
    await initiative.addEncounter(foes,start,joined,e.memberIds?e.levels:undefined,e.name);
    drawer.close();showTool('Initiative');
  }
</script>
{#each ids as id (id)}
  {@const e=all.find(e=>e.id===id)!}
  {@const rows=e.foes.map(f=>({...f,entry:compendium.bySlug(f.slug)}))}
  {@const missing=rows.some(r=>!r.entry)}
  <section>
    <header>
      <Icon name="swords" size={18}/>
      <div><strong>{e.name}</strong>
        <small>{rows.reduce((n,r)=>n+r.count,0)} foes · {rows.reduce((n,r)=>n+(r.entry?xpOf(r.entry)*r.count:0),0)} XP</small>
      </div>
      {#if !initiative.combat.started}<button class="btn small primary" disabled={missing} onclick={()=>deploy(e,true)}>Start Combat</button>{/if}
      <button class="btn small" disabled={missing} onclick={()=>deploy(e)}>Add to combat</button>
      {#if !reading}<button class="btn ghost icon" title="Unlink encounter" onclick={()=>attach(ids.filter(x=>x!==id))}><Icon name="x" size={14}/></button>{/if}
    </header>
    {#if joining===id&&!initiative.combat.started}
      <JoinParty levels={e.levels} start={ids=>deploy(e,true,ids)} cancel={()=>joining=''}/>
    {/if}
    {#each rows as r}
      {#if r.entry}
        {@const v=vitals(r.entry)}
        <button class="foe" onclick={()=>drawer.showEntry(r.entry!)}><b>{r.count}</b> {r.entry.name}<span>AC {v.ac} · HP {v.hp} · CR {v.cr}</span></button>
      {:else}<small>Creature unavailable · {r.slug}</small>{/if}
    {/each}
  </section>
{/each}
{#if !reading && available.length}
  <select class="input" aria-label="Link encounter" onchange={e=>{if(e.currentTarget.value)attach([...ids,e.currentTarget.value]);e.currentTarget.value=''}}>
    <option value="">+ Link encounter</option>
    {#each available as e}<option value={e.id}>{e.name}</option>{/each}
  </select>
{/if}
<style>
  section{border:1px solid var(--line);border-left:3px solid var(--accent);background:var(--bg-raised);padding:12px;margin:10px 0}
  header,.foe{display:flex;gap:9px;align-items:center;flex-wrap:wrap;color:var(--accent)}
  header{margin-bottom:10px}
  div{flex:1;min-width:110px;overflow-wrap:anywhere}
  strong{font:600 18px var(--font-display)}
  small,span{display:block;color:var(--ink-2);font-size:12px}
  .foe{padding:6px;width:100%;border-top:1px solid var(--line);font-size:13px}
  .foe:hover{background:var(--accent-soft)}
  span{margin-left:auto}
  select.input{width:auto;max-width:100%;font-size:12px;background:transparent;color:var(--accent);margin-bottom:8px}
</style>
