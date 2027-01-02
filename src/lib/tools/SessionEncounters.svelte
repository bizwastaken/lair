<script lang="ts">
  import {app} from '../store.svelte';
  import {showTool} from '../toolkit.svelte';
  import {compendium,xpOf,vitals} from './compendium.svelte';
  import {initiative} from './initiative.svelte';
  import {drawer} from './reference.svelte';
  import {type Encounter} from './tableMath';
  import JoinParty from './JoinParty.svelte';
  import Icon from '../components/Icon.svelte';
  import type {InlineEncounter} from '../editor/sessionBlock';
  let {pageId='',reading,inline,edit}:{pageId?:string;reading:boolean;inline?:InlineEncounter;edit?:()=>void}=$props();
  const versions=$derived((app.settings.inlineVersions as Record<string,Encounter['foes']>)??{});
  const key=$derived(JSON.stringify([pageId,inline?.name,inline?.creatures.map(c=>c.name)]));
  async function updateEncounter(enc:Encounter){
    const foes=enc.foes.map(f=>compendium.latest(f));
    if(inline)await app.setSetting('inlineVersions',{...versions,[key]:foes});
    else await app.setSetting('encountersV1',all.map(e=>e.id===enc.id?{...e,foes}:e));
  }
  const all=$derived.by(():Encounter[]=>{
    if(!inline)return (app.settings.encountersV1 as Encounter[]|undefined)??[];
    const foes=inline.creatures.map(({count,name},i)=>{
      const pinned=versions[key]?.[i];
      if(pinned)return {...pinned,count};
      const hit=compendium.inline(name);
      return {count,slug:hit?.slug??''};
    });
    return [{id:'inline',name:inline.name,levels:[],foes}];
  });
  const links=$derived((app.settings.sessionEncountersV1 as Record<string,string[]>|undefined)??{});
  const ids=$derived(inline?['inline']:(links[pageId]??[]).filter(id=>all.some(e=>e.id===id)));
  const available=$derived(all.filter(e=>!ids.includes(e.id)));
  initiative.sync();
  $effect(()=>{if(ids.length)void compendium.load()});
  function attach(next:string[]){
    app.setSetting('sessionEncountersV1',{...links,[pageId]:next});
  }
  let joining=$state('');
  async function deploy(e:Encounter,start=false,joined=e.memberIds){
    const foes=e.foes.map(f=>({...f,entry:compendium.prepared(f)!}));
    if(foes.some(f=>!f.entry))return;
    if(start&&!joined&&initiative.ready.length){joining=e.id;return}
    joining='';
    await initiative.addEncounter(foes,start,joined,e.memberIds?e.levels:undefined,e.name);
    drawer.close();showTool('Initiative');
  }
</script>
{#each ids as id (id)}
  {@const e=all.find(e=>e.id===id)!}
  {@const rows=e.foes.map(f=>({...f,entry:compendium.prepared(f)}))}
  {@const missing=rows.some(r=>!r.entry)}
  {@const empty=inline?.creatures.length===1&&!inline.creatures[0].name}
  {@const count=rows.reduce((n,r)=>n+r.count,0)}
  <section>
    <header>
      <span class="swords"><Icon name="swords" size={18}/></span>
      <div><strong>{e.name}</strong>
        {#if !empty}<small>{count} {count===1?'creature':'creatures'}{#if !missing}{' · '}{rows.reduce((n,r)=>n+(r.side==='ally'?0:xpOf(r.entry!)*r.count),0)} XP{/if}</small>{/if}
      </div>
      {#if e.foes.some(f=>compendium.hasUpdate(f))}
        <button class="btn small" onclick={()=>updateEncounter(e)}>Update from Library</button>
      {/if}
      {#if !missing&&!initiative.combat.started}<button class="btn small primary" disabled={missing} onclick={()=>deploy(e,true)}>Start Combat</button>{/if}
      {#if !missing}<button class="btn small" onclick={()=>deploy(e)}>Add to combat</button>{/if}
      {#if edit}<button class="btn small ghost" title="Edit encounter" onclick={edit}><Icon name={empty?'plus':'pencil'} size={14}/>{empty?'Add creature':''}</button>{/if}
      {#if !reading}<button class="btn ghost icon" title="Unlink encounter" onclick={()=>attach(ids.filter(x=>x!==id))}><Icon name="x" size={14}/></button>{/if}
    </header>
    {#if joining===id&&!initiative.combat.started}
      <JoinParty levels={e.levels} start={ids=>deploy(e,true,ids)} cancel={()=>joining=''}/>
    {/if}
    {#each rows as r,i}
      {#if r.entry}
        {@const v=vitals(r.entry)}
        <button class="foe" onclick={()=>drawer.showEntry(r.entry!)}><b>{r.count}</b> {r.entry.name} {#if r.side==='ally'}<small>Ally</small>{/if}<span>AC {v.ac} · HP {v.hp} · CR {v.cr}</span></button>
      {:else if !empty}<small>Creature unavailable · {inline?.creatures[i].name||r.slug||'Enter a name'}</small>{/if}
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
  header:not(:last-child){margin-bottom:10px}
  header>div strong{color:var(--ink)}
  section{font:14px/1.5 var(--font-ui);cursor:default}
  .swords{display:grid;place-items:center;border:1px solid var(--line-strong);width:32px;height:32px;background:var(--accent-soft);color:var(--accent);margin:0}
  .foe{background:var(--bg-input)}
  .foe b{background:var(--accent-soft);padding:1px 8px}
  div{flex:1;min-width:110px;overflow-wrap:anywhere}
  strong{font:600 18px var(--font-display)}
  small,span{display:block;color:var(--ink-2);font-size:12px}
  .foe{padding:6px;width:100%;border-top:1px solid var(--line);font-size:13px}
  .foe:hover{background:var(--accent-soft)}
  span{margin-left:auto}
  select.input{width:auto;max-width:100%;font-size:12px;background:transparent;color:var(--accent);margin-bottom:8px}
</style>
