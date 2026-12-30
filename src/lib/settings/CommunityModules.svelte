<script lang="ts">
  import {app} from '../store.svelte';
  import {community,type Installed} from '../modules/community.svelte';
  import {PERMISSIONS} from '../modules/manifest';
  import {EXAMPLES} from '../modules/examples';
  import Icon from '../components/Icon.svelte';
  import Switch from './Switch.svelte';
  import Group from './Group.svelte';
  import Row from './Row.svelte';
  let {open}:{open:(tab:string)=>void}=$props();
  let picker=$state<HTMLInputElement>()!;
  let busy=$state(false);
  let removing=$state('');
  let asking=$state('');
  let error=$state('');
  const missing=$derived(EXAMPLES.filter(e=>!community.installed.some(m=>m.folder===e.id)));
  async function work(job:()=>Promise<unknown>){
    busy=true;error='';
    try{await job()}catch(e){error=(e as Error)?.message||String(e)}
    busy=false;
  }
  async function install(){
    const files=[...picker.files??[]];
    picker.value='';
    if(files.length)await work(async()=>{const m=await community.install(files);app.notify(`${m.name} is installed. Switch it on when you're ready.`)});
  }
  function toggle(m:Installed,on:boolean){
    if(!on){community.setOn(m,false);return}
    asking=m.folder;
  }
</script>
<h2>Community modules <span class="beta">Beta</span></h2>
<p class="lead">Add tools made by other people, or write your own. A module can’t open your files or go online. It only sees the parts of your campaign it lists, and you approve those first.</p>
<Group>
<Row label="Allow community modules on this computer" hint="Each computer asks separately, so a campaign folder from someone else never runs their modules by itself.">
  <Switch on={community.enabled} label="Allow community modules" change={on=>community.setEnabled(on)}/>
</Row>
{#if community.enabled}
  <Row label="Install a module" hint="Choose its module.json and main.js together. They are copied into the modules folder inside your campaign.">
    <input hidden type="file" multiple accept=".json,.js" bind:this={picker} onchange={install} aria-label="Module files"/>
    <button class="btn small" disabled={busy} title="Look for changed files" onclick={()=>work(()=>community.load())}><Icon name="rotate-ccw" size={13}/>Reload</button>
    <button class="btn small primary" disabled={busy} onclick={()=>picker.click()}><Icon name="plus" size={14}/>Choose files</button>
  </Row>
  {#if error}<p class="problem" role="alert">{error}</p>{/if}
{/if}
</Group>
{#if community.enabled}
  <Group title="Installed">
  {#each community.installed as m (m.folder)}
    {@const info=m.manifest}
    {@const failure=m.error??(info&&community.failures[info.id])}
    <article>
      <div class="top">
        <span class="icon"><Icon name={info?.icon??'puzzle'} size={17}/></span>
        <div class="name">{info?.name??m.folder}
          {#if info}<span class="by">{info.opens==='page'?'Opens as a page':'Opens beside your page'} · {info.version}{info.author?' · '+info.author:''}</span>{/if}
          {#if info?.description}<small>{info.description}</small>{/if}
        </div>
        {#if info?.settings.length&&community.isOn(m)}<button class="btn small ghost icon" title={info.name+' options'} aria-label={info.name+' options'} onclick={()=>open('community:'+info.id)}><Icon name="settings" size={15}/></button>{/if}
        {#if removing===m.folder}
          <button class="btn small danger" onclick={()=>{removing='';void work(()=>community.remove(m))}}>Remove it</button>
          <button class="btn small ghost" onclick={()=>removing=''}>Keep</button>
        {:else}<button class="btn small ghost icon" title="Remove module" aria-label={'Remove '+(info?.name??m.folder)} onclick={()=>removing=m.folder}><Icon name="trash-2" size={14}/></button>{/if}
        {#if info}<Switch on={community.isOn(m)} label={info.name} change={on=>toggle(m,on)}/>{/if}
      </div>
      {#if failure}
        <p class="problem">{failure} {#if info&&community.isOn(m)}<button class="btn small" onclick={()=>community.restart(m)}>Start again</button>{/if}</p>
      {/if}
      {#if info&&asking===m.folder&&!community.isOn(m)}
        <div class="ask">
          <b>{community.changed(m)?`${info.name} has changed since you switched it on.`:`Switch on ${info.name}?`}</b>
          {#if info.permissions.length}It will be able to:<ul>{#each info.permissions as p}<li>{PERMISSIONS[p]}</li>{/each}</ul>
          {:else}<p>It doesn't ask to see any of your campaign.</p>{/if}
          <button class="btn small primary" onclick={()=>{community.setOn(m,true);asking=''}}>Switch on</button>
          <button class="btn small ghost" onclick={()=>asking=''}>Cancel</button>
        </div>
      {:else if community.changed(m)}
        <p class="problem">Its files changed, so it was switched off. Switch it on again if you expected that.</p>
      {/if}
    </article>
  {:else}<p class="none">No modules in this campaign yet.</p>{/each}
  </Group>
  {#if missing.length}
    <Group title="Examples to try">
    {#each missing as e (e.id)}
      <Row label={e.name} hint={e.description}>
        <button class="btn small" disabled={busy} onclick={()=>work(()=>community.save(e.manifest,e.code))}><Icon name="plus" size={14}/>Add</button>
      </Row>
    {/each}
    </Group>
  {/if}
  <p class="lead">Writing your own? Start from one of the examples. The guide is docs/MODULES.md in the Gamemaster repository.</p>
{/if}
<style>
  .beta{vertical-align:middle;padding:3px 8px;border-radius:20px;background:var(--accent-soft);color:var(--accent);font:650 11px var(--font-ui)}
  article{padding:12px 0;border-top:1px solid var(--line);font-size:14px}
  .top{display:flex;align-items:center;gap:10px}
  .icon{color:var(--accent)}
  .name{flex:1;min-width:0;font-weight:550}
  .by{font:400 12px var(--font-ui);color:var(--ink-3);margin-left:5px}
  small{display:block;margin-top:2px;font:400 12.5px/1.45 var(--font-ui);color:var(--ink-2)}
  .none{margin:0;padding:13px 0;font-size:13px;color:var(--ink-2)}
  .problem{margin:8px 0 10px;color:var(--danger);font-size:13px}
  .ask{margin-top:11px;padding:13px 15px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-raised);font-size:13px}
  .ask b{display:block;margin-bottom:5px}
  .ask p{margin:0 0 10px}
  ul{margin:4px 0 11px;padding-left:19px}
</style>
