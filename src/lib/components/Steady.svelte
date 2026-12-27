<script lang="ts" generics="T">
  // Holds the room of the longest thing it may show, at any width, so what is around it stays put.
  import type {Snippet} from 'svelte';
  let {options,show}:{
    /** Everything that can appear here. */
    options:readonly T[];
    /** Draws one option, or what is showing now when it gets none. */
    show:Snippet<[T?]>;
  }=$props();
</script>

<div class="steady">
  {#each options as option}<div class="spare" aria-hidden="true">{@render show(option)}</div>{/each}
  <div>{@render show()}</div>
</div>

<style>
  .steady{display:grid;grid-template-columns:minmax(0,1fr)}
  .steady>div{grid-area:1/1;min-width:0}
  .spare{visibility:hidden;pointer-events:none;user-select:none}
</style>
