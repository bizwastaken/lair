<script lang="ts"></script>

<!-- The hat, parted moustache and open book echo the campaign mark. -->
<svg viewBox="0 0 96 104" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"
     stroke="var(--outline)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
  {#snippet star(x:number,y:number,size:number)}
    <path transform={'translate('+x+' '+y+') scale('+size+')'} stroke="none" fill="var(--golden)"
      d="M0-6C1-2 2-1 5 0 2 1 1 2 0 6-1 2-2 1-5 0-2-1-1-2 0-6Z"/>
  {/snippet}
  <!-- Robe, mantle and embroidered hem -->
  <path fill="var(--night-blue)" d="M31 54Q14 58 10 79L17 86L13 95Q48 106 83 95L79 86L86 79Q82 58 65 54Z"/>
  <path fill="var(--lapis)" d="M31 56Q15 60 10 78L24 84L34 66M65 56Q81 60 86 78L72 84L62 66"/>
  <path fill="none" stroke="var(--golden)" stroke-width="3" d="M14 76L24 80M82 76L72 80M18 93Q48 101 78 93"/>
  {@render star(21,69,.92)}
  {@render star(75,69,.92)}
  <path fill="var(--vellum)" d="M24 40Q18 51 24 60L20 58Q20 66 31 69Q35 79 48 84Q61 79 65 69Q76 66 76 58L72 60Q78 51 72 40Z"/>
  <path stroke="none" fill="var(--shade)" d="M24 48L29 52Q24 62 36 64L41 75L32 67Q25 65 23 61L27 62ZM72 48L67 52Q72 62 60 64L55 75L64 67Q71 65 73 61L69 62Z"/>
  <path fill="var(--peach)" d="M29 42Q27 61 48 62Q69 61 67 42L49 36Z"/>
  <g fill="var(--outline)" stroke="none">
    <ellipse cx="39" cy="50" rx="2.55" ry="3.6"/>
    <ellipse cx="57" cy="50" rx="2.55" ry="3.6"/>
  </g>
  <path fill="var(--vellum)" stroke-width="2" d="M48 56C38 52 37 61 29 59Q33 68 48 61Q63 68 67 59C59 61 58 52 48 56Z"/>
  <path d="M45 54Q48 59 51 54" fill="var(--peach)" stroke-width="2"/>
  <path d="M44 67Q48 70 52 67" fill="none" stroke-width="2"/>
  <g class="hat">
    <path fill="var(--lapis)" d="M19 38Q30 23 42 11Q52 1 63 5L81 14Q85 17 85 24L67 17L60 18Q61 28 75 37Z"/>
    <path fill="var(--night-blue)" stroke="none" d="M51 31L56 18L51 14L69 12L81 19L66 15L58 17Q59 24 69 33Z"/>
    <path fill="none" stroke="var(--sky)" stroke-width="2.8" d="M34 26Q42 15 51 10"/>
    {@render star(47,21,1.18)}
    {@render star(59,10,.5)}
    <path fill="var(--golden)" d="M24 31Q44 23 68 30L73 37Q48 32 20 38Z"/>
    <path fill="var(--night-blue)" d="M7 44C7 38 30 31 48 31C66 31 89 38 89 44C89 49 76 49 68 46Q48 41 28 46C20 49 7 49 7 44Z"/>
    <path fill="none" stroke="var(--sky)" stroke-width="2.4" d="M13 43Q46 25 83 43"/>
    <path fill="var(--golden)" stroke-width="1.8" d="M48 27L54 34L48 41L42 34Z"/>
    <path fill="var(--golden)" stroke-width="1.6" d="M84 20L86 26L91 28L86 30L84 36L82 30L77 28L82 26Z"/>
  </g>
  <!-- A brass-bound book cradled in the sleeves -->
  <path fill="var(--night-blue)" d="M20 73Q33 70 48 78Q63 70 76 73L74 92Q61 91 48 99Q35 91 22 92Z"/>
  <path fill="var(--golden)" stroke="none" d="M24 76Q34 75 47 81V95Q36 89 25 89ZM72 76Q62 75 49 81V95Q60 89 71 89Z"/>
  <path fill="var(--vellum)" stroke="none" d="M25 72Q37 70 47 78V90Q35 83 25 85ZM71 72Q59 70 49 78V90Q61 83 71 85Z"/>
  <path stroke="var(--binding)" stroke-width="1.9" fill="none" d="M31 76Q36 76 42 79M32 81L41 83M65 76Q60 76 54 79M64 81L55 83"/>
  <path fill="var(--peach)" d="M19 78Q27 73 28 81Q28 89 19 87Q14 84 19 78ZM77 78Q69 73 68 81Q68 89 77 87Q82 84 77 78Z"/>
</svg>

<style>
  /* Illustration pigments stay distinct from the selected UI palette. */
  svg {
    --outline:#191b34; --night-blue:#16346f; --lapis:#255cb1; --sky:#6099ee;
    --golden:#ffcb4c; --vellum:#fff6df; --shade:#d6c4ac; --peach:#f6b27b;
    display:block; width:100%; height:100%;
    filter:drop-shadow(0 1px 0 var(--on-art)) drop-shadow(0 3px 3px color-mix(in srgb,var(--binding) 26%,transparent));
  }
  @media(prefers-reduced-motion:no-preference){
    .hat{transform-origin:48px 44px;transition:transform .16s ease-out}
    :global(.wizard:hover) .hat,:global(.wizard[aria-expanded=true]) .hat{transform:translateY(-2px) rotate(-4deg)}
  }
</style>
