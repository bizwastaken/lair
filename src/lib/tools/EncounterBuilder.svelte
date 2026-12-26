<script lang="ts" module>
  // The old builder stays one click away so the two can be compared. Both read and save the same encounters.
  const KEY='gamemaster-old-encounter-builder';
  const choice=$state({old:localStorage.getItem(KEY)==='1'});
</script>
<script lang="ts">
  import Encounters from './Encounters.svelte';
  import EncountersClassic from './EncountersClassic.svelte';
  function swap(){
    choice.old=!choice.old;
    try{localStorage.setItem(KEY,choice.old?'1':'')}catch{/* Only this time then. */}
  }
</script>
<button class="btn small ghost" onclick={swap}>{choice.old?'Back to the new Encounter Builder':'Compare with the old Encounter Builder'}</button>
{#if choice.old}<EncountersClassic/>{:else}<Encounters/>{/if}
<style>button{display:flex;margin:-6px 0 6px auto}</style>
