<script lang="ts">
  // Asks which note belongs to each player in the connected campaign, or makes one from their sheet.
  import {app} from '../store.svelte';
  import {wayfarer} from './wayfarer.svelte';
  import {initiative} from './initiative.svelte';
  import {matchNotes,noteFields,type WebMember} from './webParty';
  const NEW='new';
  let picked=$state<Record<string,string>>({});
  let busy=$state(false);
  const notes=$derived(app.pages.filter(p=>p.subtype==='Party member'));
  const found=$derived(matchNotes(wayfarer.party,notes,initiative.remembered));
  const saved=(id:string)=>found[id]?.linked?found[id].note:'';
  // A match by name another player has since been given is no longer free.
  const choice=(id:string)=>{
    if(picked[id]!==undefined)return picked[id];
    const note=found[id]?.note;
    return note&&!Object.entries(picked).some(([other,v])=>other!==id&&v===note)?note:NEW;
  };
  const changed=$derived(wayfarer.party.filter(m=>choice(m.characterId)!==saved(m.characterId)));
  const asking=$derived(wayfarer.party.some(m=>!found[m.characterId]?.linked));
  const about=(m:WebMember)=>[m.sheet?.level?'Level '+m.sheet.level:'',m.sheet?.classes?.map(c=>c.name).join(' / '),m.player].filter(Boolean).join(' · ');
  const taken=(note:string,id:string)=>wayfarer.party.some(m=>m.characterId!==id&&choice(m.characterId)===note);
  async function save(){
    if(busy)return;
    busy=true;
    const world=app.worldPath,links:Record<string,string>={};
    let made=0;
    try{
      for(const m of [...changed]){
        const pick=choice(m.characterId);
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
        picked=Object.fromEntries(Object.entries(picked).filter(([id,v])=>!(id in links)||v===''));
      }
      busy=false;
    }
  }
</script>
<section aria-label="Player notes">
  <h4>Player notes</h4>
  {#if !wayfarer.heard}<p role="status">Loading players…</p>
  {:else if !wayfarer.party.length}<p>No characters in this campaign yet.</p>
  {:else}
    {#if asking}<p>Create a note for each player or choose an existing one.</p>{/if}
    {#each wayfarer.party as m (m.characterId)}
      <label class="match"><span><b>{m.name}</b>{#if about(m)}<small>{about(m)}</small>{/if}</span>
        <select class="input" aria-label={'Note for '+m.name} disabled={busy} value={choice(m.characterId)} onchange={e=>picked={...picked,[m.characterId]:e.currentTarget.value}}>
          <option value={NEW}>Create new note</option>
          {#each notes as n (n.id)}<option value={n.id} disabled={taken(n.id,m.characterId)}>{n.title}</option>{/each}
          <option value="">No note</option>
        </select></label>
    {/each}
    {#if changed.length}<button class="btn small primary" disabled={busy} onclick={save}>{busy?'Saving…':'Save'}</button>{/if}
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
  .btn{justify-self:end}
</style>
