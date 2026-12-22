<script lang="ts">
  // The party's standard. The foot of the pole marks the spot.
  let {size=46}:{size?:number}=$props();
</script>

<svg class="party-standard" width={size} height={size} viewBox="0 0 46 46" aria-hidden="true">
  <ellipse cx="6" cy="43.6" rx="5" ry="1.9" fill="var(--binding)" opacity=".45"/>
  <path d="M10 5H43L36.5 14.5 43 24H10Z" fill="var(--accent)" stroke="var(--on-art)" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M10 7.8H37.6M10 21.2H37.6" stroke="var(--accent-ink)" stroke-width=".9" opacity=".7"/>
  <path d="M22 9.6 23.5 13 27.2 13.3 24.4 15.7 25.3 19.3 22 17.4 18.7 19.3 19.6 15.7 16.8 13.3 20.5 13Z" fill="var(--accent-ink)"/>
  <path d="M6 43V4" stroke="var(--on-art)" stroke-width="5.4" stroke-linecap="round"/>
  <path d="M6 43V4" stroke="var(--binding)" stroke-width="3" stroke-linecap="round"/>
  <path d="M6 5H11M6 24H11" stroke="var(--binding)" stroke-width="2"/>
  <circle cx="6" cy="3.4" r="2.6" fill="var(--brass)" stroke="var(--binding)"/>
</svg>

<style>svg{display:block}</style>
