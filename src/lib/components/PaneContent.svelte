<script lang="ts">
  import type {Snippet} from 'svelte';
  import {detached} from '../panes.svelte';
  import {app} from '../store.svelte';
  import Drawer from '../tools/Drawer.svelte';
  import ContextMenu from './ContextMenu.svelte';
  import NameDialog from './NameDialog.svelte';
  import {naming} from '../naming.svelte';
  import LinkedNote from './LinkedNote.svelte';
  import {linking} from '../linking.svelte';
  let {children,id}:{children:Snippet;id:string}=$props();
</script>
{@render children()}
{#if detached[id]}
  <ContextMenu pane={id}/>
  <Drawer pane={id}/>
  {#if naming.open?.pane===id}{#key naming.open}<NameDialog request={naming.open}/>{/key}{/if}
  {#if linking.open?.pane===id}{#key linking.open}<LinkedNote request={linking.open}/>{/key}{/if}
  {#if app.toast}<div role="status">{app.toast.text}</div>{/if}
{/if}
<style>
  div{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);max-width:90%;width:max-content;background:var(--binding);color:var(--on-art);padding:8px 14px;box-shadow:var(--shadow);border-radius:var(--radius);z-index:950;pointer-events:none}
</style>
