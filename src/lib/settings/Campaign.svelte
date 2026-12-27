<script lang="ts">
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {chooseLibrary} from './sharedLibrary';
  import {KINDS} from '../books';
  import CoverEditor from './CoverEditor.svelte';
  import Icon from '../components/Icon.svelte';
  import Group from './Group.svelte';
  import Row from './Row.svelte';
  import Switch from './Switch.svelte';

</script>

      <h2>Campaign</h2>
      <Group>
        <Row label="Name"><input class="input name" aria-label="Campaign name" value={app.settings.name ?? ''} onchange={(e) => app.setSetting('name', e.currentTarget.value)} /></Row>
        <Row label="Length" hint={KINDS.find(k=>k.id===app.kind)?.text+' Your notes stay the same if you change this.'}>
          <div class="chips">
            {#each KINDS as k}<button class="chip" class:on={app.kind===k.id} aria-pressed={app.kind===k.id} onclick={()=>app.setSetting('kind',k.id)}>{k.name}</button>{/each}
          </div>
        </Row>
        <Row label="Show DM secrets on pages" hint="Turn this off before you share your screen, and lock the note. Editing a hidden secret reveals its text.">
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
  .chips{display:flex;flex-wrap:wrap;gap:6px}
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
