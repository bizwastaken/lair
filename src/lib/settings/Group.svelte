<script lang="ts">
  // Settings that belong together, in one box under a heading.
  import type {Snippet} from 'svelte';
  import Icon from '../components/Icon.svelte';
  let {title='',icon='',text='',children}:{title?:string;icon?:string;/** One line under the heading. */ text?:string;children:Snippet}=$props();
</script>
<section class="group" aria-label={title||undefined}>
  {#if title}<h3>{#if icon}<Icon name={icon} size={16}/>{/if}{title}</h3>{/if}
  {#if text}<p>{text}</p>{/if}
  <div class="plate">{@render children()}</div>
</section>
<style>
  .group{margin:0 0 22px;padding:0;overflow:visible;background:none}
  h3{display:flex;align-items:center;gap:8px}
  .group>h3{margin:0 0 8px}
  h3 :global(svg){color:var(--accent)}
  p{max-width:68ch;margin:-3px 0 9px;font:13px/1.5 var(--font-ui);color:var(--ink-2)}
  .plate{padding:0 16px;border:1px solid var(--line);border-radius:var(--radius);background:color-mix(in srgb,var(--bg-raised) 62%,transparent)}
  @container(max-width:520px){.plate{padding-inline:12px}}
  .plate>:global(:first-child),.plate>:global(:first-child>.row:first-child){border-top:0}
</style>
