<script lang="ts">
  import Icon from './Icon.svelte';
  let {kind,title,icon}:{kind:string;title:string;icon:string}=$props();
</script>

<div class="ib-title">
  <div class="seal"><Icon name={icon} size={19}/></div>
  <div class="identity"><small>{kind}</small><h3>{title}</h3></div>
</div>

<style>
  .ib-title{
    display:flex;align-items:center;gap:11px;padding:14px 15px;min-height:68px;margin:var(--heading-margin,-10px -10px 9px);
    background:var(--accent);color:var(--accent-ink);border-bottom:3px double color-mix(in srgb,var(--accent) 70%,var(--accent-ink))
  }
  .identity{flex:1;min-width:0;overflow-wrap:anywhere}
  .identity small{font:600 10px var(--font-ui);letter-spacing:.13em;text-transform:uppercase}
  .identity h3{margin:0;display:block;font:600 21px/1.05 var(--font-display);margin-top:4px}
  .seal{flex:none;width:34px;height:38px;display:grid;place-items:center;color:var(--accent);background:var(--accent-ink);clip-path:polygon(0 0,100% 0,100% 68%,50% 100%,0 68%);padding-bottom:4px}
</style>
