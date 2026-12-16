<script lang="ts">
  // VTT module entry point. See docs/VTT.md for the contract this screen
  // must keep. Everything inside src/modules/vtt/ belongs to the VTT work.
  import Icon from '../../lib/components/Icon.svelte';
</script>

<div class="vtt-placeholder">
  <div class="card glass">
    <Icon name="swords" size={28} stroke={1.4} />
    <h1>The Table</h1>
    <p>The virtual tabletop lives here: battle maps, tokens, fog of war, and a player view.</p>
    <p class="muted">This space is reserved for the VTT module. See <code>docs/VTT.md</code> for the handover notes.</p>
  </div>
</div>

<style>
  .vtt-placeholder {
    height: 100%;
    display: grid;
    place-items: center;
  }
  .card {
    max-width: 440px;
    padding: 34px;
    text-align: center;
    color: var(--ink-2);
  }
  h1 {
    margin: 12px 0 8px;
    font-size: 34px;
    color: var(--ink);
  }
  p {
    margin: 6px 0;
  }
</style>
