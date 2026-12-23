<script lang="ts">
  // Shown in tools that read the compendium, until the DM adds their own or closes it.
  import {app} from '../store.svelte';
  import {canChoose,chooseLibrary} from '../settings/sharedLibrary';
  import Icon from '../components/Icon.svelte';
  import {compendium} from './compendium.svelte';
</script>
{#if compendium.damaged||compendium.status==='missing'}
  <div class="note" role="status">
    <p><strong>Your compendium could not be read.</strong> {compendium.starter?'The free D&D rules are showing for now. ':''}Choose the folder that has a working compendium.json.gz.</p>
    <button class="btn small" disabled={!canChoose()} onclick={chooseLibrary}><Icon name="folder" size={14}/>Choose folder</button>
  </div>
{:else if compendium.starter&&app.prefs.starterNote}
  <div class="note">
    <p><strong>You are using the free D&amp;D rules.</strong> If you have a compendium of your own, choose its folder.</p>
    <button class="btn small" disabled={!canChoose()} onclick={chooseLibrary}><Icon name="folder" size={14}/>Choose folder</button>
    <button class="btn small ghost" onclick={()=>app.setSetting('prefsV1',{...app.prefs,starterNote:false})}>Keep these</button>
  </div>
{/if}
<style>
  .note{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;flex:none;padding:9px 11px;margin-bottom:9px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--accent-soft);color:var(--ink);font-size:12.5px}
  p{flex:1 1 100%;margin:0;line-height:1.45}
</style>
