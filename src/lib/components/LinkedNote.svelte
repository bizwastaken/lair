<script module lang="ts">
  // The last type chosen, since the notes in one page are often alike.
  let last={world:null as string|null,typeId:''};
</script>
<script lang="ts">
  import {onMount,untrack} from 'svelte';
  import {movable} from '../floating.svelte';
  import {linking} from '../linking.svelte';
  import {app} from '../store.svelte';
  import {QUICK_TYPES,cardTypeIds} from '../seed';
  import {foldersFor} from '../noteFolders';
  import Icon from './Icon.svelte';

  let {request}:{request:NonNullable<typeof linking.open>}=$props();
  const {title,answer}=untrack(()=>request);
  let dialog:HTMLDialogElement;
  const ids=$derived(cardTypeIds(app.types));
  const order=$derived(Object.keys(QUICK_TYPES).map(k=>ids.get(k)??k));
  const rank=(id:string)=>order.includes(id)?order.indexOf(id):order.length;
  const types=$derived(app.types.filter(t=>!app.categoryById.get(t.id)?.hidden||t.id===app.noteType).sort((a,b)=>rank(a.id)-rank(b.id)));
  const again=untrack(()=>last.world===app.worldPath&&app.typeById.has(last.typeId));
  let typeId=$state(again?last.typeId:untrack(()=>app.noteType));
  let kind=$state('');
  const type=$derived(app.typeById.get(typeId));
  const groups=$derived.by(()=>{
    if(!type)return [];
    const key=[...ids].find(([,id])=>id===type.id)?.[0]??type.id;
    if(key==='session')return [{label:'',kinds:app.templatesFor(type.id).filter(t=>!t.custom).map(t=>t.name)}];
    const list=foldersFor(key,type,[]).map(f=>({label:f.label,kinds:f.kinds.filter(Boolean)})).filter(f=>f.kinds.length);
    return key==='character'?[...list,{label:'Party',kinds:['Party member']}]:list;
  });
  const about=$derived(kind?app.explain(typeId,kind):'');
  function choose(id:string){typeId=id;kind=''}
  function create(open:boolean){
    last={world:app.worldPath,typeId};
    answer({typeId,kind,open});
  }
  onMount(()=>{
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
    // Closing the window it was asked in is a cancel too.
    return ()=>answer(null);
  });
</script>

<dialog use:movable bind:this={dialog} aria-labelledby="linked-title" oncancel={e=>{e.preventDefault();answer(null)}}
  onkeydown={e=>e.stopPropagation()} onclick={e=>{if(e.target===dialog)answer(null)}}>
  <form onsubmit={e=>{e.preventDefault();create(false)}}>
    <header>
      <Icon name={type?.icon??'file-text'} size={20}/>
      <h2 id="linked-title">{title}</h2>
    </header>
    <p>This note isn’t written yet. What is it?</p>
    <div class="types" role="group" aria-label="Note type">
      {#each types as t (t.id)}
        <button type="button" aria-pressed={t.id===typeId} onclick={()=>choose(t.id)}><Icon name={t.icon} size={15}/>{t.name}</button>
      {/each}
    </div>
    {#if groups.length}
      <label>Kind
        <select class="input" bind:value={kind}>
          <option value="">Any {type?.name.toLowerCase()}</option>
          {#each groups as g}
            {#if g.kinds.length>1&&g.label}<optgroup label={g.label}>{#each g.kinds as k}<option value={k}>{k}</option>{/each}</optgroup>
            {:else}{#each g.kinds as k}<option value={k}>{k}</option>{/each}{/if}
          {/each}
        </select>
      </label>
      {#if about}<small>{about}</small>{/if}
    {/if}
    <footer>
      <button type="button" class="btn" onclick={()=>answer(null)}>Cancel</button>
      <button type="button" class="btn" onclick={()=>create(true)}>Create and open</button>
      <button class="btn primary">Create</button>
    </footer>
  </form>
</dialog>

<style>
  dialog{padding:0;margin:auto;width:min(500px,94vw);color:var(--ink);background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);box-shadow:var(--shadow)}
  dialog::backdrop{background:color-mix(in srgb,var(--binding,var(--ink)) 50%,transparent)}
  form{padding:18px 22px}
  header{display:flex;align-items:center;gap:10px;color:var(--accent)}
  h2{margin:0;min-width:0;font:600 26px/1.15 var(--font-display);color:var(--ink);overflow-wrap:anywhere}
  p{margin:8px 0 12px;font:14px/1.45 var(--font-ui);color:var(--ink-2)}
  .types{display:flex;flex-wrap:wrap;gap:6px}
  .types button{display:flex;align-items:center;gap:7px;padding:6px 11px;font:550 13px var(--font-ui);color:var(--ink);border:1px solid var(--line-strong);border-radius:var(--radius-sm)}
  .types button :global(svg){color:var(--accent)}
  .types button:hover{background:var(--accent-soft)}
  .types [aria-pressed=true]{background:var(--accent-soft);border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
  label{display:flex;align-items:center;gap:12px;margin-top:14px;font:600 13px var(--font-ui);color:var(--ink-2)}
  select{flex:1;min-width:0}
  small{display:block;margin-top:8px;font:13px/1.45 var(--font-ui);color:var(--ink-2)}
  footer{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-top:18px}
</style>
