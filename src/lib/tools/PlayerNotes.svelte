<script lang="ts">
  // Asks which note belongs to each player in the connected campaign, or makes one from their sheet.
  import {app} from '../store.svelte';
  import {wayfarer} from './wayfarer.svelte';
  import {initiative} from './initiative.svelte';
  import {matchNotes,noteFields,type WebMember} from './webParty';
  let {ids,later}:{/** Only these characters. */ids?:string[];/** Ask another time. */later?:()=>void}=$props();
  const NEW='new';
  const people=$derived(ids?wayfarer.party.filter(m=>ids.includes(m.characterId)):wayfarer.party);
  let picked=$state<Record<string,string>>({});
  let busy=$state(false);
  const notes=$derived(app.pages.filter(p=>p.subtype==='Party member'));
  const found=$derived(matchNotes(wayfarer.party,notes,initiative.remembered,initiative.noNote));
  const saved=(id:string)=>found[id]?.linked?found[id].note:undefined;
  // A match by name another player has since been given is no longer free.
  const choice=(id:string)=>{
    if(picked[id]!==undefined)return picked[id];
    if(found[id]?.linked)return found[id].note;
    const note=found[id]?.note;
    return note&&!Object.entries(picked).some(([other,v])=>other!==id&&v===note)?note:NEW;
  };
  const changed=$derived(people.filter(m=>choice(m.characterId)!==saved(m.characterId)));
  const asking=$derived(people.some(m=>!found[m.characterId]?.linked));
  const about=(m:WebMember)=>[m.sheet?.level?'Level '+m.sheet.level:'',m.sheet?.classes?.map(c=>c.name).join(' / '),m.player].filter(Boolean).join(' · ');
  const taken=(note:string,id:string)=>wayfarer.party.some(m=>m.characterId!==id&&choice(m.characterId)===note);
  async function save(){
    if(busy)return;
    busy=true;
    const world=app.worldPath,links:Record<string,string>={};
    const picks=changed.map(m=>({m,pick:choice(m.characterId)}));
    let made=0;
    try{
      for(const {m,pick} of picks){
        if(pick!==NEW){links[m.characterId]=pick;continue}
        links[m.characterId]=(await app.addPartyNote(m.name,noteFields(m))).id;
        made++;
        if(world!==app.worldPath)return;
      }
      app.notify(made?made+(made===1?' player note created.':' player notes created.'):'Player notes saved.');
    }catch(e){app.notify('Could not create every note. '+String(e),'error')}
    finally{
      // Keep what was made, so trying again doesn't make it twice.
      if(world===app.worldPath&&Object.keys(links).length){
        await initiative.linkNotes(links).catch(()=>app.notify('Could not save which note is whose.','error'));
        picked=Object.fromEntries(Object.entries(picked).filter(([id])=>!(id in links)));
      }
      busy=false;
    }
  }
</script>
<section aria-label="Player notes">
  {#if !ids}<h4>Player notes</h4>{/if}
  {#if !wayfarer.heard}<p role="status">Loading players…</p>
  {:else if !people.length}<p>No characters in this campaign yet.</p>
  {:else}
    {#if people.length && wayfarer.portraitFailures.length}<p role="status">Some portraits could not be saved. Gamemaster will try again automatically.</p>{/if}
    {#if asking}<p>Attach each player to a note you already have, or make a new one. Linked notes use the character’s portrait unless you have chosen a picture.</p>{/if}
    {#each people as m (m.characterId)}
      <label class="match"><span><b>{m.name}</b>{#if about(m)}<small>{about(m)}</small>{/if}</span>
        <select class="input" aria-label={'Note for '+m.name} disabled={busy} value={choice(m.characterId)} onchange={e=>picked={...picked,[m.characterId]:e.currentTarget.value}}>
          <option value={NEW}>Create new note</option>
          {#each notes as n (n.id)}<option value={n.id} disabled={taken(n.id,m.characterId)}>{n.title}</option>{/each}
          <option value="">No note</option>
        </select></label>
    {/each}
    <footer>
      {#if later}<button class="btn small ghost" disabled={busy} onclick={later}>Not now</button>{/if}
      {#if changed.length}<button class="btn small primary" disabled={busy} onclick={save}>{busy?'Saving…':'Save'}</button>{/if}
    </footer>
  {/if}
</section>
<style>
  section{display:grid;gap:9px;padding-block:11px;border-block:1px solid var(--line)}
  h4{margin:0;font:600 16px/1.2 var(--font-display);color:var(--h2)}
  p{margin:0;line-height:1.45}
  .match{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:10px}
  .match span{display:grid;gap:1px;min-width:0}
  b{color:var(--ink);font-size:14px;overflow-wrap:anywhere}
  small{font-size:12px;overflow-wrap:anywhere}
  select{width:100%;padding:6px;font-size:13px}
  footer{display:flex;justify-content:end;gap:7px}
  footer:empty{display:none}
</style>
