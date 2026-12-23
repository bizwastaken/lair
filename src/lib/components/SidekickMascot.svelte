<script lang="ts">
  import { app } from '../store.svelte';
  import { sidekickIcon, type SidekickIcon } from '../tools/sidekickIcons';

  /** Defaults to the icon chosen for this world. */
  let { icon }: { icon?:SidekickIcon } = $props();
  const shown = $derived(icon ?? sidekickIcon(app.settings.sidekickIcon));
</script>

<svg viewBox={shown==='wizard' ? '0 0 96 104' : '0 0 96 96'} xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class:dark={app.style.theme==='dark'}
     stroke="var(--outline)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
  {#snippet star(x:number,y:number,size:number,fill='trim')}
    <path transform={'translate('+x+' '+y+') scale('+size+')'} stroke="none" fill={'var(--'+fill+')'}
      d="M0-6C1-2 2-1 5 0 2 1 1 2 0 6-1 2-2 1-5 0-2-1-1-2 0-6Z"/>
  {/snippet}
  {#if shown==='orb'}
    <path fill="var(--dark)" d="M24 74H72L80 88Q48 95 16 88Z"/>
    <path fill="var(--trim)" stroke="none" d="M22 80H74L77 85Q48 90 19 85Z"/>
    <circle cx="48" cy="42" r="35" fill="var(--main)"/>
    <path fill="var(--dark)" stroke="none" d="M20 60Q42 72 66 56Q80 44 80 30Q88 58 66 72Q40 84 20 60Z"/>
    <path fill="var(--lite)" stroke="none" d="M27 48Q36 36 46 44Q55 51 64 42Q72 36 76 44Q70 58 54 58Q36 60 27 48Z"/>
    <path fill="none" stroke="var(--vellum)" stroke-width="4" d="M24 34Q28 20 42 15"/>
    {@render star(52,33,2.1)}
    {@render star(36,54,0.9,'vellum')}
    {@render star(66,54,1,'vellum')}
    <path fill="var(--trim)" d="M20 72Q48 84 76 72L74 79Q48 89 22 79Z" stroke-width="2.4"/>
  {:else if shown==='dragon'}
    {#each [1,-1] as dir}
      <g transform={'translate(48 0) scale('+dir+' 1)'}>
        <path fill="var(--trim)" d="M11 27Q26 18 29 5Q36 26 25 35Z"/>
        <path fill="var(--main)" d="M21 39L44 28 38 49 45 50 27 65Z"/>
        <path fill="none" d="M27 48L36 41"/>
      </g>
    {/each}
    <path fill="var(--main)" d="M18 59Q12 18 40 21L48 9 56 21Q84 18 78 59L69 78H27Z"/>
    <path fill="var(--trim)" stroke="none" d="M48 24l5 7-5 7-5-7Z"/>
    {#each [32,64] as x}
      <ellipse cx={x} cy="47" rx="9" ry="11" fill="var(--vellum)"/>
      <ellipse cx={x} cy="49" rx="3" ry="6" fill="var(--outline)"/>
    {/each}
    <path fill="var(--lite)" d="M19 69Q12 54 35 56Q48 59 61 56Q84 54 77 69Q76 87 48 88Q20 87 19 69Z"/>
    <path fill="var(--vellum)" d="M27 74L33 84 38 76M58 76L63 84 69 74"/>
    <path fill="none" d="M23 72Q48 81 73 72M36 64l2 3M60 64l-2 3"/>
  {:else if shown==='frog'}
    <path fill="var(--trim)" d="M31 13L42 21 48 5 54 21 65 13 61 34H35Z"/>
    <path fill="var(--main)" d="M12 48C3 20 34 15 41 33H55C62 15 93 20 84 48Q101 73 69 81Q48 89 27 81Q-5 73 12 48Z"/>
    <ellipse cx="48" cy="70" rx="27" ry="13" stroke="none" fill="var(--vellum)"/>
    {#each [26,70] as x}
      <circle cx={x} cy="41" r="11.5" fill="var(--vellum)"/>
      <circle cx={x} cy="43" r="6.5" fill="var(--outline)"/>
      <circle cx={x-2} cy="40" r="2.5" fill="var(--vellum)" stroke="none"/>
      <ellipse cx={x} cy="58" rx="6" ry="3" fill="var(--peach)" stroke="none"/>
    {/each}
    <path d="M30 63Q48 75 66 63M44 50v1M52 50v1" fill="none" stroke-width="3.5"/>
  {:else if shown==='bat'}
    {#each [1,-1] as dir}
      <g transform={'translate(48 0) scale('+dir+' 1)'}>
        <path fill="var(--main)" d="M12 50Q32 28 46 35Q35 50 45 66Q32 62 30 76Q19 68 12 79Z"/>
        <path fill="none" d="M15 56Q27 44 34 42L30 68"/>
        <path fill="var(--dark)" d="M8 38Q14 18 31 12Q36 37 20 48Z"/>
        <path fill="var(--peach)" stroke="none" d="M14 37L27 21 22 39Z"/>
      </g>
    {/each}
    <path fill="var(--dark)" d="M31 52H65Q66 79 48 88Q30 79 31 52Z"/>
    <ellipse cx="48" cy="48" rx="26" ry="21" fill="var(--main)"/>
    {#each [37,59] as x}
      <circle cx={x} cy="46" r="5" fill="var(--vellum)"/>
    {/each}
    <path fill="var(--vellum)" d="M37 55L41 64 45 57H51L55 64 59 55Q48 59 37 55Z" stroke-width="1.8"/>
  {:else if shown==='knight'}
    <path fill="var(--main)" d="M49 32C30 22 40 5 62 6Q84 6 88 36L75 27 76 35Q60 17 49 32Z"/>
    <path fill="var(--trim)" d="M41 29V19H56V29"/>
    <path fill="var(--shade)" d="M16 60Q12 25 48 25Q84 25 80 60L74 80 48 92 22 80Z"/>
    <path fill="var(--vellum)" d="M16 46L48 37 80 46 74 79 48 92 22 79Z"/>
    <path fill="var(--lite)" stroke="none" d="M49 39L78 47 72 78 49 90Z"/>
    <path fill="var(--outline)" d="M22 50L48 54 74 50 71 58 48 63 25 58Z"/>
    <path fill="none" stroke-width="4" d="M34 67v8M43 69v11M53 69v11M62 67v8"/>
    <circle cx="17" cy="51" r="5" fill="var(--trim)"/><circle cx="79" cy="51" r="5" fill="var(--trim)"/>
    {@render star(17,24,1.4,'lite')}
  {:else if shown==='mushroom'}
    <path fill="var(--vellum)" d="M30 45H66Q65 55 72 69Q80 89 48 89Q16 89 24 69Q31 55 30 45Z"/>
    <path fill="var(--shade)" stroke="none" d="M31 46H65L67 58Q48 53 29 58Z"/>
    <path fill="var(--main)" d="M7 43C10 25 26 7 48 7S86 25 89 43Q93 57 67 52Q48 48 29 52Q3 57 7 43Z"/>
    <g stroke="none" fill="var(--vellum)">
      <circle cx="29" cy="30" r="8"/><circle cx="51" cy="19" r="6"/><circle cx="67" cy="35" r="9"/>
    </g>
    <path fill="none" stroke-width="5" d="M36 65v4M60 65v4"/>
    <path fill="none" d="M43 73Q48 79 53 73"/>
    {@render star(13,70,1.2,'lite')}{@render star(80,13,1,'lite')}
  {:else if shown==='owl'}
    <path fill="var(--main)" d="M20 22Q18 10 14 6Q28 8 36 14Q48 10 60 14Q68 8 82 6Q78 10 76 22Q84 40 80 62Q74 88 48 90Q22 88 16 62Q12 40 20 22Z"/>
    <path fill="var(--dark)" stroke="none" d="M17 50Q17 80 40 87Q26 72 26 50Z M79 50Q79 80 56 87Q70 72 70 50Z"/>
    <path fill="var(--vellum)" d="M48 60Q66 60 65 72Q62 87 48 88Q34 87 31 72Q30 60 48 60Z" stroke-width="2"/>
    <path fill="none" stroke="var(--dark)" stroke-width="2.2" d="M39 70l4 4 5-4 5 4 4-4M43 79l5 4 5-4"/>
    <circle cx="33" cy="38" r="15" fill="var(--vellum)"/>
    <circle cx="63" cy="38" r="15" fill="var(--vellum)"/>
    <circle cx="35" cy="39" r="7.5" fill="var(--outline)" stroke="none"/>
    <circle cx="61" cy="39" r="7.5" fill="var(--outline)" stroke="none"/>
    <circle cx="37.5" cy="36" r="2.6" fill="var(--vellum)" stroke="none"/>
    <circle cx="63.5" cy="36" r="2.6" fill="var(--vellum)" stroke="none"/>
    <path fill="var(--trim)" d="M48 43L55 50L48 60L41 50Z" stroke-width="2.2"/>
    <path fill="none" stroke="var(--lite)" stroke-width="3" d="M22 20Q32 17 41 26M74 20Q64 17 55 26"/>
    <path fill="var(--trim)" d="M36 88l-4 5M36 88v5M60 88v5M60 88l4 5" stroke-width="2.6"/>
  {:else if shown==='raven'}
    <path fill="var(--dark)" d="M64 62Q84 70 91 88Q72 88 57 78Z"/>
    <path fill="var(--main)" d="M30 24Q36 8 54 9Q70 12 72 32Q80 48 74 66Q64 84 44 82Q24 78 24 56Q24 42 30 34Z"/>
    <path fill="var(--dark)" stroke="none" d="M44 44Q66 42 73 62Q64 82 46 79Q56 66 44 44Z"/>
    <path fill="none" stroke="var(--lite)" stroke-width="2.4" d="M52 54Q60 56 66 64M51 64Q57 66 61 72"/>
    <path fill="var(--trim)" d="M33 21Q16 20 5 33Q18 38 32 36Z"/>
    <path fill="none" stroke="var(--outline)" stroke-width="2" d="M8 32Q20 31 31 29"/>
    <circle cx="45" cy="25" r="6.5" fill="var(--vellum)"/>
    <circle cx="44" cy="25.5" r="3.2" fill="var(--outline)" stroke="none"/>
    <path fill="none" stroke="var(--lite)" stroke-width="2.8" d="M44 13Q54 11 61 18"/>
    <path fill="none" stroke="var(--dark)" stroke-width="3.4" d="M42 82v9M42 91h-8M42 91h7M56 80v11M56 91h-8M56 91h7"/>
    {@render star(82,18,1.3,'lite')}
  {:else if shown==='cat'}
    <path fill="var(--main)" d="M22 42Q18 30 21 22L36 32Q48 29 60 32L75 22Q78 30 74 42Q82 58 72 70Q62 80 48 80Q34 80 24 70Q14 58 22 42Z"/>
    <path fill="var(--dark)" stroke="none" d="M20 58Q20 72 36 79Q30 68 30 60Z"/>
    <path fill="var(--dark)" d="M14 33Q46 18 82 33Q84 41 74 38Q48 29 22 38Q12 41 14 33Z"/>
    <path fill="var(--dark)" d="M27 29Q36 14 56 3L68 11L62 14Q62 22 68 29Q48 20 27 29Z"/>
    <path fill="var(--trim)" stroke="none" d="M29 28Q48 19 67 28L68 32Q48 23 27 32Z"/>
    {@render star(50,15,0.9)}
    <path fill="var(--trim)" d="M27 52Q35 43 42 53Q34 61 27 52Z" stroke-width="2"/>
    <path fill="var(--trim)" d="M69 52Q61 43 54 53Q62 61 69 52Z" stroke-width="2"/>
    <path fill="var(--outline)" stroke="none" d="M35 47Q38 52 35 58Q32 52 35 47ZM61 47Q64 52 61 58Q58 52 61 47Z"/>
    <path fill="var(--vellum)" d="M48 60Q58 57 61 65Q58 74 48 71Q38 74 35 65Q38 57 48 60Z" stroke-width="2"/>
    <path fill="var(--outline)" stroke="none" d="M44 60h8l-4 5Z"/>
    <path fill="none" stroke="var(--outline)" stroke-width="2" d="M48 64v3q-3 4-6 1M48 67q3 4 6 1"/>
    <path fill="none" stroke="var(--outline)" stroke-width="2" d="M31 64L14 61M31 68L15 71M65 64L82 61M65 68L81 71"/>
    <path fill="var(--trim)" d="M34 80Q48 86 62 80L60 88Q48 92 36 88Z" stroke-width="2.2"/>
  {:else if shown==='mimic'}
    <path fill="var(--dark)" d="M13 52H83V80Q83 87 76 87H20Q13 87 13 80Z"/>
    <path fill="var(--main)" d="M13 60H83V80Q83 87 76 87H20Q13 87 13 80Z"/>
    <path fill="var(--outline)" stroke="none" d="M14 42H82V62H14Z"/>
    <path fill="var(--main)" d="M12 42Q12 14 34 13H62Q84 14 84 42Z"/>
    <path fill="none" stroke="var(--lite)" stroke-width="3" d="M22 34Q24 21 36 20H54"/>
    <path fill="var(--trim)" stroke="none" d="M25 14.5Q28 13.5 33 13V42H25ZM63 13Q68 13.5 71 14.5V42H63ZM25 61H33V86H25ZM63 61H71V86H63Z"/>
    <path fill="var(--vellum)" stroke="none" d="M18 42h10l-5 9ZM30 42h10l-5 9ZM56 42h10l-5 9ZM68 42h10l-5 9ZM18 62h10l-5-8ZM68 62h10l-5-8Z"/>
    <path fill="var(--lite)" d="M37 57Q48 52 59 57V74Q59 83 48 83Q37 83 37 74Z" stroke-width="2.2"/>
    <path fill="none" stroke="var(--dark)" stroke-width="2.2" d="M48 60V74"/>
    <circle cx="39" cy="30" r="7" fill="var(--vellum)"/>
    <circle cx="57" cy="30" r="7" fill="var(--vellum)"/>
    <circle cx="40.5" cy="31" r="3.2" fill="var(--outline)" stroke="none"/>
    <circle cx="55.5" cy="31" r="3.2" fill="var(--outline)" stroke="none"/>
  {:else if shown==='d20'}
    <path fill="var(--main)" d="M48 5L86 27V69L48 91L10 69V27Z"/>
    <path fill="var(--dark)" stroke="none" d="M10 69L48 91L86 69L48 78Z M86 27V69L69 60Z"/>
    <path fill="var(--lite)" stroke="none" d="M48 5L10 27L27 60Z"/>
    <path fill="var(--lite)" stroke="none" d="M48 5L27 60L10 27Z"/>
    <path fill="var(--trim)" d="M48 21L71 61H25Z"/>
    <path fill="none" stroke="var(--outline)" stroke-width="2.6" d="M48 5V21M10 27L25 61M86 27L71 61M10 69L25 61M86 69L71 61M48 91L25 61M48 91L71 61M48 21L10 27M48 21L86 27"/>
  {:else if shown==='lantern'}
    <path fill="none" stroke="var(--outline)" stroke-width="8" d="M30 22Q30 4 48 4Q66 4 66 22"/>
    <path fill="none" stroke="var(--trim)" stroke-width="3.4" d="M30 22Q30 4 48 4Q66 4 66 22"/>
    <path fill="var(--main)" d="M36 14H60L72 28H24Z"/>
    <path fill="none" stroke="var(--lite)" stroke-width="3" d="M38 19H52"/>
    <path fill="var(--dark)" d="M26 28H70L74 76H22Z"/>
    <path fill="var(--trim)" stroke="none" d="M32 33H64L67 71H29Z"/>
    <path fill="var(--vellum)" d="M48 38Q61 51 58 60Q56 69 48 69Q40 69 38 60Q36 54 42 49Q44 54 46 53Q50 47 48 38Z" stroke-width="2.2"/>
    <path fill="var(--lite)" stroke="none" d="M48 55Q54 60 52 64Q51 67 48 67Q45 67 44 64Q43 60 48 55Z"/>
    <path fill="none" stroke="var(--outline)" stroke-width="2.6" d="M31 30L28 74M65 30L68 74"/>
    <path fill="var(--main)" d="M18 76H78L82 90H14Z"/>
    <path fill="none" stroke="var(--lite)" stroke-width="3" d="M23 81H56"/>
    {@render star(12,40,1.1,'lite')}
    {@render star(85,46,1.4,'lite')}
    {@render star(83,22,0.8,'lite')}
  {:else if shown==='book'}
    <path fill="var(--main)" d="M6 30Q28 24 48 34Q68 24 90 30V84Q68 78 48 89Q28 78 6 84Z"/>
    <path fill="var(--vellum)" d="M13 24Q34 20 48 31V81Q34 71 13 76Z" stroke-width="2.2"/>
    <path fill="var(--vellum)" d="M83 24Q62 20 48 31V81Q62 71 83 76Z" stroke-width="2.2"/>
    <path fill="var(--shade)" stroke="none" d="M42 28Q46 29 48 32V80Q46 77 42 76Z"/>
    <path fill="none" stroke="var(--dark)" stroke-width="2.4" d="M20 36Q31 35 40 40M20 46Q31 45 40 50M20 56Q31 55 40 60"/>
    {@render star(66,52,2.6,'main')}
    <path fill="none" stroke="var(--dark)" stroke-width="2.2" d="M56 68Q66 65 76 67"/>
    {@render star(48,12,1.9,'lite')}
    {@render star(29,11,0.9,'lite')}
    {@render star(68,9,1.1,'lite')}
  {:else}
    <!-- Robe, mantle and embroidered hem -->
    <path fill="var(--dark)" d="M31 54Q14 58 10 79L17 86L13 95Q48 106 83 95L79 86L86 79Q82 58 65 54Z"/>
    <path fill="var(--main)" d="M31 56Q15 60 10 78L24 84L34 66M65 56Q81 60 86 78L72 84L62 66"/>
    <path fill="none" stroke="var(--trim)" stroke-width="3" d="M14 76L24 80M82 76L72 80M18 93Q48 101 78 93"/>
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
      <path fill="var(--main)" d="M19 38Q30 23 42 11Q52 1 63 5L81 14Q85 17 85 24L67 17L60 18Q61 28 75 37Z"/>
      <path fill="var(--dark)" stroke="none" d="M51 31L56 18L51 14L69 12L81 19L66 15L58 17Q59 24 69 33Z"/>
      <path fill="none" stroke="var(--lite)" stroke-width="2.8" d="M34 26Q42 15 51 10"/>
      {@render star(47,21,1.18)}
      {@render star(59,10,.5)}
      <path fill="var(--trim)" d="M24 31Q44 23 68 30L73 37Q48 32 20 38Z"/>
      <path fill="var(--dark)" d="M7 44C7 38 30 31 48 31C66 31 89 38 89 44C89 49 76 49 68 46Q48 41 28 46C20 49 7 49 7 44Z"/>
      <path fill="none" stroke="var(--lite)" stroke-width="2.4" d="M13 43Q46 25 83 43"/>
      <path fill="var(--trim)" stroke-width="1.8" d="M48 27L54 34L48 41L42 34Z"/>
      <path fill="var(--trim)" stroke-width="1.6" d="M84 20L86 26L91 28L86 30L84 36L82 30L77 28L82 26Z"/>
    </g>
    <!-- A brass-bound book cradled in the sleeves -->
    <path fill="var(--dark)" d="M20 73Q33 70 48 78Q63 70 76 73L74 92Q61 91 48 99Q35 91 22 92Z"/>
    <path fill="var(--trim)" stroke="none" d="M24 76Q34 75 47 81V95Q36 89 25 89ZM72 76Q62 75 49 81V95Q60 89 71 89Z"/>
    <path fill="var(--vellum)" stroke="none" d="M25 72Q37 70 47 78V90Q35 83 25 85ZM71 72Q59 70 49 78V90Q61 83 71 85Z"/>
    <path stroke="var(--dark)" stroke-width="1.9" fill="none" d="M31 76Q36 76 42 79M32 81L41 83M65 76Q60 76 54 79M64 81L55 83"/>
    <path fill="var(--peach)" d="M19 78Q27 73 28 81Q28 89 19 87Q14 84 19 78ZM77 78Q69 73 68 81Q68 89 77 87Q82 84 77 78Z"/>
  {/if}
</svg>

<style>
  /* Every tint is mixed from the accent, so the icon suits any palette. Only paper, skin and eyes keep their own colour. */
  svg {
    --outline:color-mix(in srgb,var(--accent) 18%,#0c0808);
    --dark:color-mix(in srgb,var(--accent) 50%,#0c0808);
    --main:var(--accent);
    --lite:color-mix(in srgb,var(--accent) 62%,#fff);
    --trim:color-mix(in srgb,var(--accent) 20%,#fff6e2);
    --vellum:#fff6df; --shade:#d6c4ac; --peach:#f0b48a;
    display:block; width:100%; height:100%;
  }
  .dark { --main:color-mix(in srgb,var(--accent) 80%,#0c0808); }
  @media(prefers-reduced-motion:no-preference) {
    svg { transition:transform .16s ease-out; }
    :global(.sidekick-launcher:hover) svg,:global(.sidekick-launcher[aria-expanded=true]) svg { transform:translateY(-1px) rotate(-4deg); }
  }
</style>
