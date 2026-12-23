<script lang="ts">
  let { image = '', dim = 0.35 }: { image?: string; dim?: number } = $props();
</script>

<div class="backdrop" style:--dim={dim}>
  {#if image}
    <div class="photo" style:background-image={`url("${image}")`}></div>
  {/if}
  {#if image}<div class="veil"></div>{/if}
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    background: var(--bg-note);
  }
  .photo {
    position: absolute;
    inset: -40px;
    background-size: cover;
    background-position: center;
    filter: blur(22px) saturate(1.1);
    transform: scale(1.06);
  }
  .veil {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb,var(--bg-note) calc(100% - 45% * var(--dim)),transparent);
  }
</style>
