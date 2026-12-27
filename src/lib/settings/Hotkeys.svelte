<script lang="ts">
  import {app} from '../store.svelte';
  import {comboLabel,comboOf,comboProblem} from '../hotkeys';
  import {hotkeys,isMac} from '../shortcuts.svelte';
  import Icon from '../components/Icon.svelte';
  import Group from './Group.svelte';
  let {query=''}:{query?:string}=$props();
  let filter=$state('');
  let recording=$state('');
  let problem=$state('');
  const keys=$derived(hotkeys());
  const wanted=$derived((query||filter).trim().toLowerCase());
  const shown=$derived(keys.filter(k=>(k.label+' '+k.group+' '+comboLabel(k.combo,isMac)).toLowerCase().includes(wanted)));
  const groups=$derived([...new Set(shown.map(k=>k.group))]);
  function save(id:string,combo:string|null){
    const next={...app.prefs.hotkeys};
    if(combo===null)delete next[id];else next[id]=combo;
    recording=problem='';
    app.setPref('hotkeys',next).catch(()=>app.notify('Could not save that shortcut.','error'));
  }
  function press(e:KeyboardEvent,id:string){
    if(recording!==id)return;
    if(e.code==='Tab'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){recording=problem='';return}
    e.preventDefault();e.stopPropagation();
    if(e.key==='Escape'){recording=problem='';return}
    const combo=comboOf(e);
    if(!combo)return;
    problem=comboProblem(combo,id,keys);
    if(!problem)save(id,combo);
  }
</script>
<h2>Keyboard shortcuts</h2>
<p class="lead">To change a shortcut, select it and press the new keys. {isMac?'Alt is the Option (⌥) key.':''}</p>
{#if !query}<input class="input" type="search" placeholder="Filter by action or keys…" aria-label="Filter hotkeys" bind:value={filter}/>{/if}
{#each groups as group}
  <Group title={group}>
  {#each shown.filter(k=>k.group===group) as k (k.id)}
    <div class="row">
      <span class="name">{k.label}</span>
      {#if recording===k.id&&problem}<span class="problem" role="alert">{problem}</span>{/if}
      {#if Object.hasOwn(app.prefs.hotkeys,k.id)}
        <button class="btn small ghost icon" title="Restore default" aria-label={'Restore default for '+k.label} onclick={()=>save(k.id,null)}><Icon name="rotate-ccw" size={13}/></button>
      {/if}
      <button class="keys" class:on={recording===k.id} aria-label={'Change shortcut for '+k.label}
        onclick={()=>{recording=k.id;problem=''}} onblur={()=>{if(recording===k.id)recording=problem=''}} onkeydown={e=>press(e,k.id)}>
        {recording===k.id?'Press keys…':comboLabel(k.combo,isMac)||'None'}
      </button>
      <button class="btn small ghost icon" title="Remove shortcut" aria-label={'Remove shortcut for '+k.label} disabled={!k.combo} onclick={()=>save(k.id,'')}><Icon name="x" size={13}/></button>
    </div>
  {/each}
  </Group>
{:else}<p class="lead">No matching actions.</p>{/each}
<style>
  .row{display:flex;align-items:center;gap:6px;min-height:43px;border-top:1px solid var(--line);font-size:14px}
  .name{flex:1;min-width:0}
  .problem{color:var(--danger);font-size:12.5px}
  .keys{min-width:104px;padding:5px 10px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-input);font-size:12.5px;color:var(--ink)}
  .keys:hover,.keys.on{border-color:var(--accent);color:var(--accent)}
</style>
