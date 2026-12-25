<script lang="ts">
  // The relationship views: everything, family trees, the diplomacy web and the hierarchy.
  import { app } from '../store.svelte';
  import Icon from '../components/Icon.svelte';
  import GraphScreen from '../components/GraphScreen.svelte';
  import RelationTree from './RelationTree.svelte';
  import FamilyTree from './FamilyTree.svelte';
  import DiplomacyWeb from './DiplomacyWeb.svelte';
  import HierarchyTree from './HierarchyTree.svelte';

  const TABS = [
    { id: 'all', label: 'Everything', icon: 'network' },
    { id: 'relations', label: 'Relation tree', icon:'git-fork' },
    { id: 'family', label: 'Family trees', icon: 'users' },
    { id: 'factions', label: 'Diplomacy', icon: 'swords' },
    { id: 'hierarchy', label: 'Hierarchy', icon: 'git-fork' },
  ] as const;
  // The note in focus carries over between the two views that start from one.
  const focus = $derived(app.view.name === 'graph' ? app.view.focus : undefined);
  const tab = $derived(app.view.name === 'graph' ? (app.view.tab ?? (app.view.focus ? 'all' : app.prefs.websTab)) : 'all');
</script>

<div class="webs">
  <div class="tabs glass">
    {#each TABS as t (t.id)}
      <button class="tab" class:on={tab === t.id} onclick={() => { void app.setPref('websTab', t.id); app.go({ name: 'graph', tab: t.id, focus: t.id === 'all' || t.id === 'relations' ? focus : undefined }); }}>
        <Icon name={t.icon} size={15} />{t.label}
      </button>
    {/each}
  </div>
  {#if tab === 'relations'}
    <RelationTree />
  {:else if tab === 'family'}
    <FamilyTree />
  {:else if tab === 'factions'}
    <DiplomacyWeb />
  {:else if tab === 'hierarchy'}
    <HierarchyTree />
  {:else}
    <GraphScreen />
  {/if}
</div>

<style>
  .webs {
    position: relative;
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .tabs {
    position: absolute;
    z-index: 6;
    top: 16px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 2px;
    padding: 4px;
    border-radius: 6px;
  }
  .tab {
    display: flex;
    align-items: center;
    gap: 7px;
    height: 32px;
    padding: 0 10px;white-space:nowrap;
    border-radius: 4px;
    color: var(--ink-2);
    font-family: var(--font-display, serif);
    font-size: 15px;
  }
  .tab:hover {
    color: var(--ink);
  }
  .tab.on {
    color: var(--accent-ink);
    background: var(--accent);
  }
</style>
