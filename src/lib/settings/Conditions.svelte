<script lang="ts">
  // Initiative's settings: which of the rules' conditions to list, and the DM's own.
  import {app} from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import {CONDITIONS,initiative} from '../tools/initiative.svelte';
  import {CONDITION_HELP} from '../tools/damage';
  import {NAME_LENGTH,nameProblem} from '../tools/ownConditions';
  import Group from './Group.svelte';
  import Row from './Row.svelte';
  initiative.sync();
  /** The one being written: its name, '' for a new one. */
  let writing=$state<string>(),name=$state(''),text=$state('');
  function write(was='',help=''){writing=was;name=was;text=help}
  async function keep(e:SubmitEvent){
    e.preventDefault();
    const problem=nameProblem(name,initiative.conditions,writing);
    if(problem)return app.notify(problem);
    await initiative.saveOwn({name,text},writing);
    writing=undefined;
  }
</script>
{#snippet form()}
  <form onsubmit={keep} onkeydowncapture={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();writing=undefined}}}>
    <!-- svelte-ignore a11y_autofocus -->
    <input class="input" aria-label="Condition name" placeholder="Condition name" maxlength={NAME_LENGTH} autofocus bind:value={name}/>
    <textarea class="input" aria-label="What it does" placeholder="What it does (optional)" rows="2" bind:value={text}></textarea>
    <div><button class="btn small primary" type="submit">Save</button><button class="btn small" type="button" onclick={()=>writing=undefined}>Cancel</button></div>
  </form>
{/snippet}
<Group title="Conditions" text="Select the eye to hide a condition you don’t use. This applies to this campaign only.">
{#each CONDITIONS as k}
  {@const off=initiative.hidden.includes(k)}
  <div class:off><Row label={k} hint={CONDITION_HELP[k]}>
    <button class="btn icon ghost" title={off?'Show':'Hide'} aria-label={(off?'Show ':'Hide ')+k} onclick={()=>initiative.hideCondition(k,!off)}><Icon name={off?'eye-off':'eye'} size={16}/></button>
  </Row></div>
{/each}
</Group>
<Group title="Your own conditions">
{#each initiative.own as c (c.name)}
  {#if writing===c.name}{@render form()}
  {:else}
    <Row label={c.name} hint={c.text}>
      <button class="btn icon ghost" title="Edit" aria-label={'Edit '+c.name} onclick={()=>write(c.name,c.text)}><Icon name="pencil" size={15}/></button>
      <button class="btn icon ghost" title="Delete" aria-label={'Delete '+c.name} onclick={()=>initiative.removeOwn(c.name)}><Icon name="trash-2" size={15}/></button>
    </Row>
  {/if}
{/each}
{#if writing===''}{@render form()}
{:else}<Row label="New condition" hint="Spells and effects you track often, such as Hex or Bless."><button class="btn small" onclick={()=>write()}>Add condition</button></Row>{/if}
</Group>
<style>
  .off{opacity:.55}
  form{display:grid;gap:7px;padding:12px 0;border-top:1px solid var(--line)}
  form .input{width:100%;margin:0;resize:vertical}
  form div{display:flex;gap:6px}
</style>
