<script lang="ts">
  import Icon from './Icon.svelte';
  // The page's own title is right above, so the infobox says what kind of thing it is.
  let {title,icon}:{title:string;icon:string}=$props();
</script>

<div class="ib-title">
  <div class="seal"><Icon name={icon} size={19}/></div>
  <div class="identity"><h3>{title}</h3></div>
</div>

<style>
  .ib-title{
    display:flex;align-items:center;gap:11px;padding:8px 13px;min-height:48px;margin:var(--heading-margin,-10px -10px 9px);
    background:var(--accent);color:var(--accent-ink);border-bottom:3px double color-mix(in srgb,var(--accent) 70%,var(--accent-ink))
  }
  .identity{flex:1;min-width:0;overflow-wrap:anywhere}
  .identity h3{margin:0;display:block;font:600 19px/1.1 var(--font-display)}
  .seal{flex:none;width:29px;height:32px;display:grid;place-items:center;color:var(--accent);background:var(--accent-ink);clip-path:polygon(0 0,100% 0,100% 68%,50% 100%,0 68%);padding-bottom:4px}
</style>
