<script lang="ts">
  let {on,label,change,disabled=false}:{on:boolean;label:string;change:(on:boolean)=>void;disabled?:boolean}=$props();
</script>
<button type="button" role="switch" aria-label={label} aria-checked={on} {disabled} onclick={()=>change(!on)}><span></span></button>
<style>
  button{flex:none;padding:3px;width:40px;height:24px;border-radius:16px;background:color-mix(in srgb,var(--ink) 38%,var(--bg-note));transition:background .14s}
  span{display:block;width:18px;height:18px;background:var(--bg-raised);border-radius:50%;transition:transform .14s}
  button[aria-checked=true]{background:var(--accent)}
  button[aria-checked=true] span{transform:translateX(16px);background:var(--accent-ink)}
  button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
  button:disabled{opacity:.45;cursor:default}
</style>
