<script lang="ts">
  import Icon from '../components/Icon.svelte';
  let {zoom,fit,undo,redo,canUndo,canRedo,percent}:{
    zoom:(factor:number)=>void;fit:()=>void;undo:()=>void;redo:()=>void;
    canUndo:boolean;canRedo:boolean;percent?:number;
  }=$props();
</script>
<div class="camera" role="group" aria-label="Map view and history">
  <button title="Zoom out" aria-label="Zoom out" onclick={()=>zoom(.8)}>−</button>
  <button title={percent===undefined?'Fit map (F)':`Fit map (F) · ${percent}%`} onclick={fit}>Fit</button>
  <button title="Zoom in" aria-label="Zoom in" onclick={()=>zoom(1.25)}>+</button>
  <button title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!canUndo} onclick={undo}><Icon name="undo-2" size={14}/></button>
  <button title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled={!canRedo} onclick={redo}><Icon name="redo-2" size={14}/></button>
</div>
<style>
  .camera{position:absolute;z-index:2;left:12px;bottom:12px;display:flex;align-items:center;gap:2px;padding:3px;background:color-mix(in srgb,var(--bg-raised) 90%,transparent);border:1px solid var(--line);border-radius:20px;box-shadow:0 3px 12px color-mix(in srgb,var(--binding) 20%,transparent);font:13px var(--font-ui)}
  button{display:grid;place-items:center;padding:5px 10px;border-radius:16px;color:var(--ink-2)}
  button:enabled:hover{background:color-mix(in srgb,var(--accent) 12%,transparent);color:var(--accent)}
  button:disabled{opacity:.45}
</style>
