<script lang="ts">
  // Everything Gamemaster shows about the Wayfarer website lives here.
  import {api} from '../api';
  import {app} from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import {wayfarer} from './wayfarer.svelte';
  import PlayerNotes from './PlayerNotes.svelte';
  import {initiative,type Combat} from './initiative.svelte';
  let {combat,close}:{combat:Combat;close:()=>void}=$props();
  const campaign=$derived(wayfarer.campaigns.find(c=>c.id===wayfarer.linked));
  const failed=$derived(wayfarer.status.startsWith('Sync failed'));
  const step=$derived(wayfarer.linked?'linked':wayfarer.campaigns.length?'choose':wayfarer.connected?'waiting':wayfarer.code?'approve':'start');
  const address=$derived('https://wayfarerclient.party/play.html?device='+wayfarer.code);
  function visit(code?:string){
    api.openWayfarer(code).catch(()=>app.notify('Could not open your browser. Copy the address instead.','error'));
  }
  async function copy(){
    try{await navigator.clipboard.writeText(address);app.notify('Address copied.')}
    catch{app.notify('Could not copy the address.','error')}
  }
</script>
<section class="wayfarer" aria-label="Wayfarer">
  <header>
    <img src="/wayfarer-logo.png" alt="" width="34" height="34"/>
    <div><h3>Wayfarer</h3>
      <small class:live={step==='linked'&&!failed} class:failed>{step==='linked'?(failed?'Sync problem':'Connected'):'Your players’ characters'}</small></div>
    <button class="btn small ghost" onclick={()=>visit()}>Website <Icon name="popout" size={13}/></button>
    <button class="btn icon ghost" title="Hide Wayfarer" aria-label="Hide Wayfarer" onclick={close}><Icon name="x" size={14}/></button>
  </header>
  {#if step==='linked'}
    <p class="campaign"><strong>{campaign?.name}</strong>{#if failed}<span role="status">{wayfarer.status}</span>{/if}</p>
    {#if wayfarer.trouble}<p role="status" class="failed">{wayfarer.trouble}</p>{/if}
    <PlayerNotes/>
  {:else if step==='choose'}
    {#if wayfarer.status}<p role="status">{wayfarer.status}</p>{/if}
    <p>Choose a campaign. Gamemaster rejoins it each time you open this book.</p>
    <div class="choices">
      {#each wayfarer.campaigns as c (c.id)}
        <button onclick={()=>wayfarer.link(c.id)}>{c.name}</button>
      {/each}
    </div>
  {:else if step==='approve'}
    <p>Press Connect on the Wayfarer page that just opened. Gamemaster carries on by itself a few seconds later.</p>
    <output class="code" aria-label="Pairing code">{wayfarer.code}</output>
    <p role="status">{wayfarer.status}</p>
  {:else if step==='waiting'}
    <p role="status">{wayfarer.status||'Reconnecting…'}</p>
  {:else}
    <p>Brings in your players’ characters. You choose which note belongs to each one, or make a new one from their sheet.</p>
    {#if wayfarer.status}<p role="status" class="failed">{wayfarer.status}</p>{/if}
  {/if}
  <footer>
    {#if step==='start'}
      <button class="btn small primary" disabled={wayfarer.busy} onclick={()=>wayfarer.connect()}>{wayfarer.busy?'Connecting…':'Connect Wayfarer'}</button>
    {:else if step==='approve'}
      <button class="btn small" onclick={()=>visit(wayfarer.code)}>Open the page again</button>
      <button class="btn small ghost" onclick={copy}><Icon name="copy" size={13}/>Copy address</button>
    {:else if step==='waiting'}
      <button class="btn small primary" disabled={wayfarer.busy} onclick={()=>wayfarer.load()}>Try again</button>
    {:else if failed}
      <button class="btn small primary" onclick={()=>wayfarer.update(combat)}>Retry</button>
    {/if}
    {#if step==='linked'&&wayfarer.campaigns.length>1&&!initiative.running}<button class="btn small ghost" onclick={()=>wayfarer.unlink()}>Change campaign</button>{/if}
    {#if step==='approve'}<button class="btn small ghost" onclick={()=>wayfarer.disconnect()}>Cancel</button>
    {:else if step!=='start'}<button class="btn small ghost" onclick={()=>wayfarer.disconnect()}>Disconnect</button>{/if}
  </footer>
</section>
<style>
  .wayfarer{display:grid;gap:9px;flex-shrink:0;max-height:min(270px,45dvh);overflow:auto;padding:11px;border:1px solid var(--line-strong);border-top:3px solid var(--accent);border-radius:var(--radius-sm);background:var(--bg-note);font-size:12px;color:var(--ink-2)}
  header,footer{display:flex;align-items:center;gap:7px}
  header>div{flex:1;min-width:0}
  footer{flex-wrap:wrap}
  footer:empty{display:none}
  img{border-radius:var(--radius-sm)}
  h3{margin:0;font:600 18px/1.1 var(--font-display);color:var(--h1)}
  p{margin:0;line-height:1.45}
  .live{color:var(--ally);font-weight:600}
  .failed{color:var(--danger)}
  .campaign{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px}
  strong{color:var(--ink);font-size:14px}
  .code{justify-self:start;padding:6px 12px;border:1px dashed var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-raised);color:var(--ink);font:600 20px var(--font-ui);letter-spacing:.14em;font-variant-numeric:tabular-nums;user-select:all}
  .choices{display:grid;gap:5px}
  .choices button{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border:1px solid var(--line);border-radius:var(--radius-sm);color:var(--ink);font-weight:600;text-align:left}
  .choices button:hover{border-color:var(--accent);background:var(--accent-soft)}
</style>
