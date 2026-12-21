<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../store.svelte';
  import type { Entry } from '../party';
  import type { PageSummary } from '../types';
  import Icon from './Icon.svelte';

  let {label,choices,initial,stock=false,save,cancel,busy}:{
    label:string;choices:PageSummary[];initial?:Entry;stock?:boolean;
    save:(entry:Entry,quantity:number)=>void;cancel:()=>void;busy:boolean;
  }=$props();
  const id=$props.id();
  const current=(item?:Entry)=>item?.note ? app.pageById.get(item.note)?.title??item.name : item?.name??'';
  let text=$state(untrack(()=>current(initial)));
  let quantity=$state(1);
  const name=$derived(text.trim());
  const matches=$derived(choices.filter(p=>p.title.toLowerCase()===name.toLowerCase()));
  const target=$derived(matches.length===1?matches[0]:undefined);
  const valid=$derived(name && Number.isSafeInteger(quantity) && quantity>0);
  function focus(input:HTMLInputElement){input.focus();input.select()}
</script>

<form onsubmit={e=>{
  e.preventDefault();
  if(valid && !busy) save(target?{name:target.title,note:target.id}:{name},quantity);
}}>
  <div class="inputs">
    <input class="input" aria-label={label} placeholder={label} list={id} use:focus bind:value={text} required maxlength="240"/>
    <datalist {id}>
      {#each choices as p (p.id)}<option value={p.title}>{p.subtype||app.typeById.get(p.type_id)?.name}</option>{/each}
    </datalist>
    {#if stock}<input class="input" type="number" aria-label="Quantity" min="1" step="1" required bind:value={quantity}/>{/if}
  </div>
  <div class="actions">
    <small>
      {#if target}<Icon name="link" size={12}/> Linked note
      {:else if matches.length>1}Multiple matches · saves as text
      {:else if name}Plain text
      {:else}Choose a note or type a name{/if}
    </small>
    <button type="button" disabled={busy} onclick={cancel}>Cancel</button>
    <button class="btn small primary" disabled={!valid||busy}>{stock?'Add':'Save'}</button>
  </div>
</form>

<style>
  form{padding:9px 0}
  .inputs,.actions,small{display:flex;align-items:center;gap:7px}
  .actions{margin-top:8px;flex-wrap:wrap;color:var(--accent);font-size:13px}
  .input{min-width:0;flex:1;font:13px var(--font-ui)}
  input[type=number]{flex:0 0 70px}
  small{font:12px var(--font-ui);color:var(--ink-2);margin-right:auto}
</style>
