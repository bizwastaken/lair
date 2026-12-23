<script lang="ts">
  import {placeFolder} from '../kindHelp';
  import Icon from './Icon.svelte';
  let {folders, open}:{folders:{label:string;count:number}[];open:(label:string)=>void}=$props();
</script>

<nav aria-label="Atlas folders">
  {#each folders as folder (folder.label)}
    {@const about=placeFolder(folder.label)}
    <button title={about.help} onclick={()=>open(folder.label)}>
      <Icon name={about.icon} size={17}/>
      <span>{folder.label}</span>
      {#if folder.count}<small>{folder.count}</small>{/if}
      <Icon name="chevron-right" size={14}/>
    </button>
  {/each}
</nav>

<style>
  nav{border-top:1px solid var(--line-strong)}
  button{display:flex;align-items:center;width:100%;min-height:42px;padding:8px 12px;gap:13px;text-align:left;color:var(--accent);border-bottom:1px solid var(--line)}
  button:is(:hover,:focus-visible){background:var(--accent-soft)}
  span{flex:1;overflow-wrap:anywhere;font:600 17px/1.3 var(--font-display);color:var(--ink)}
  small{font:500 13px var(--font-ui);font-variant-numeric:tabular-nums;color:var(--ink-2)}
  button :global(svg){flex:none}
  button :global(svg:last-child){color:var(--ink-2)}
</style>
