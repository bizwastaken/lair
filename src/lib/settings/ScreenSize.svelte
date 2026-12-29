<script lang="ts">
  import {fit,setSize} from '../screenFit.svelte';
  import {readChoice,SIZES} from '../screenFit';
  import {api} from '../api';
  import Row from './Row.svelte';
</script>
<Row label="Size on this computer" hint={api.backend==='sqlite'?'Automatic adjusts the interface to your screen. Use Ctrl and + or − to zoom, or Ctrl and 0 to reset. The player screen has its own scale.':'Use your browser’s zoom here. The desktop app sizes itself.'}>
  <select class="input" aria-label="Size on this computer" disabled={api.backend!=='sqlite'} value={String(fit.choice)} onchange={e=>setSize(readChoice(e.currentTarget.value))}>
    <option value="auto">Automatic ({fit.auto}%)</option>
    {#each SIZES as s}<option value={String(s)}>{s}%</option>{/each}
  </select>
</Row>
<style>select{width:auto;min-width:150px}</style>
