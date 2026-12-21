<script lang="ts">
  import { app } from '../store.svelte';
  import { api } from '../api';
  import { rolesFor, describeRelation, suggestedRole } from '../connections';
  import { cardTypeIds } from '../seed';
  import type { Relation } from '../types';
  import Icon from './Icon.svelte';

  let {pageId,relations,close}:{pageId:string;relations:Relation[];close:()=>void}=$props();
  const kinds=$derived(new Map([...cardTypeIds(app.types)].map(([key,id])=>[id,key])));
  const source=$derived(app.pageById.get(pageId));
  let query=$state('');
  let selected=$state('');
  let choice=$state('');
  let label=$state('');
  let attitude=$state('neutral');
  let busy=$state(false);
  const target=$derived(app.pageById.get(selected));
  const from=$derived(kinds.get(source?.type_id??'')??'');
  const to=$derived(kinds.get(target?.type_id??'')??'');
  const options=$derived(rolesFor(from,to));
  const preset=$derived(options.find(o=>o.text===choice));
  const matches=$derived.by(()=>{
    const q=query.trim().toLowerCase();
    return app.pages.filter(p=>p.id!==pageId && (p.title+' '+p.subtype+' '+app.typeById.get(p.type_id)?.name).toLowerCase().includes(q))
      .sort((a,b)=>q?Number(b.title.toLowerCase()===q)-Number(a.title.toLowerCase()===q)||a.title.localeCompare(b.title):b.updated-a.updated)
      .slice(0,12);
  });
  function focusSearch(input:HTMLInputElement){input.focus();input.select()}
  function choose(id:string){
    selected=id;
    label='';
    attitude='neutral';
    choice=source&&target?suggestedRole(source,target,options):'';
  }
  const edge=$derived({
    a:preset?.reverse?selected:pageId,
    b:preset?.reverse?pageId:selected,
    label:preset?.label??label.trim(),
    attitude:choice==='Rivals'?'rival':attitude
  });
  const duplicate=$derived(relations.some(r=>
    (r.a===edge.a&&r.b===edge.b || edge.label==='Rivals'&&r.b===edge.a&&r.a===edge.b) &&
    r.label.trim().toLowerCase()===edge.label.toLowerCase() && (!!edge.label||r.attitude===edge.attitude)));
  const inverse=$derived(describeRelation({...edge,id:'',note:''},to,from,edge.a===pageId).text);
  async function add(){
    if(!target||!source||target.id===source.id||duplicate||busy)return;
    busy=true;
    try{
      await api.saveRelation(edge);
      app.relationVersion++;
      close();
    }catch{app.notify('Could not save the relationship.','error')}
    finally{busy=false}
  }
</script>

<div class="link-form" role="group" aria-label="Link existing note">
  {#if target}
    <div class="row">
      <strong>{source?.title}</strong>
      <select class="input" aria-label="Relationship" bind:value={choice}>
        {#each options as o}<option value={o.text}>{o.text}</option>{/each}
        <option value="">Custom</option>
      </select>
      <button class="target" title="Choose a different note" onclick={()=>selected=''}>{target.title} <Icon name="x" size={13}/></button>
    </div>
    {#if !preset}
      <input class="input" aria-label="Relationship label" placeholder="Label, e.g. owes a favour to" bind:value={label}/>
    {:else}
      <small>{target.title} · {inverse} · {source?.title}</small>
    {/if}
    <div class="row">
      {#if choice!=='Rivals'}
        <select class="input" aria-label="Attitude" bind:value={attitude}>
          {#each ['Neutral','Ally','Friendly','Family','Rival','Hostile'] as a}<option value={a.toLowerCase()}>{a}</option>{/each}
        </select>
      {/if}
      {#if duplicate}<small>Already linked</small>{/if}
      <button class="cancel" disabled={busy} onclick={close}>Cancel</button>
      <button class="btn primary" disabled={busy||duplicate} onclick={add}>Link notes</button>
    </div>
  {:else}
    <div class="row">
      <input use:focusSearch type="search" class="input" aria-label="Find an existing note" placeholder="Find an existing note…" bind:value={query}
        onkeydown={e=>{if(e.key==='Enter'&&matches.length===1)choose(matches[0].id)}}/>
      <button class="cancel" onclick={close}>Cancel</button>
    </div>
    <div class="results">
      {#each matches as p (p.id)}
        <button onclick={()=>choose(p.id)}>
          <Icon name={app.typeById.get(p.type_id)?.icon??'file-text'} size={14}/>
          <span>{p.title}</span><small>{p.subtype||app.typeById.get(p.type_id)?.name}</small>
        </button>
      {:else}<small>No matching notes</small>{/each}
    </div>
  {/if}
</div>

<style>
  .link-form{display:grid;gap:10px;margin:10px 0;background:var(--bg-raised);border:1px solid var(--line);padding:13px;border-radius:var(--radius);font:13px var(--font-ui);overflow-wrap:anywhere}
  .row,.results button,.target{display:flex;gap:9px;align-items:center;flex-wrap:wrap}
  .row input{flex:1;min-width:130px}
  select.input{width:auto;max-width:100%;font-size:13px}
  .cancel,small{margin-left:auto;color:var(--ink-2)}
  .target,.results button:hover{color:var(--accent);text-decoration:underline}
  .results{max-height:185px;overflow:auto}
  .results button{width:100%;padding:8px 4px;text-align:left}
  .results button+button{border-top:1px solid var(--line)}
  small{font-size:12px}
  .link-form>small{margin-left:0}
</style>
