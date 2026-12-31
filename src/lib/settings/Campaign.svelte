<script lang="ts">
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {chooseLibrary} from './sharedLibrary';
  import {kindName} from '../books';
  import CoverEditor from './CoverEditor.svelte';
  import Icon from '../components/Icon.svelte';
  import Group from './Group.svelte';
  import Row from './Row.svelte';
  import Switch from './Switch.svelte';

  let savingName=$state(false);
  async function rename(input:HTMLInputElement){
    savingName=true;
    try{await app.setSetting('name',input.value.trim())}
    catch(e){app.notify(String(e),'error')}
    finally{input.value=app.settings.name??'';savingName=false}
  }
</script>

      <h2>Campaign</h2>
      <Group>
        <Row label="Name" hint={api.backend==='sqlite'?'Renaming the campaign also renames its folder.':''}><input class="input name" aria-label="Campaign name" maxlength="60" disabled={savingName} value={app.settings.name ?? ''} onchange={(e) => rename(e.currentTarget)} onkeydown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} /></Row>
        <Row label="Length">
          <span class="length"><Icon name="lock" size={14}/>{kindName(app.kind)}</span>
        </Row>
        <Row label="Show DM secrets on pages" hint="To hide secrets while sharing your screen, turn this off and lock the note. Editing a secret reveals its text.">
          <Switch on={app.settings.showSecrets !== false} label="Show DM secrets on pages" change={on=>app.setSetting('showSecrets',on)}/>
        </Row>
      </Group>
      <Group title="Book cover"><div class="cover"><CoverEditor/></div></Group>
      <Group title="Folders on this computer">
        <Row label="This campaign" hint="Move or copy the whole folder, never single files. A backup is made each day and kept for 14 days.">
          {#if api.backend === 'sqlite'}<button class="btn small" onclick={() => app.closeWorld()}><Icon name="library" size={14} /> Open another campaign</button>{/if}
        </Row>
        <div class="path">{api.backend === 'sqlite' ? app.worldPath : 'Browser preview'}</div>
        <Row label="Shared library" hint="Music, pictures and rules that every campaign can use. Without your own compendium.json.gz in it, Gamemaster uses the free D&D rules (SRD 5.2.1).">
          <button class="btn small" onclick={chooseLibrary} disabled={api.backend !== 'sqlite'}><Icon name="folder" size={14} /> Choose folder</button>
        </Row>
        <div class="path">{app.device.library ?? 'No folder chosen'}</div>
      </Group>

<style>
  .length{display:inline-flex;align-items:center;gap:7px;color:var(--ink-2)}
  .name{width:min(320px,60cqw)}
  .cover{padding:18px 0}
  .path {
    font-family: ui-monospace, Menlo, monospace;
    font-size: 12.5px;
    margin: -3px 0 14px;
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    background: var(--bg-embed);
    color: var(--ink-2);
    overflow-wrap: anywhere;
  }
</style>
