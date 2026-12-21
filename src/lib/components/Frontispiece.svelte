<script lang="ts">
  // Engraved ridges and pines, drawn in the active theme's ink.
  const noise = (n:number) => Math.sin(n * 723.41) * .5 + .5;
  const peaks = [
    [[0,146],[40,136],[83,104],[94,106],[125,79],[146,92],[178,57],[188,61],[210,35],[221,44],[230,42],[262,87],[284,75],[311,94],[340,68],[375,97],[409,72],[497,117],[540,97]],
    [[32,150],[70,137],[101,119],[130,124],[159,111],[191,121],[229,100],[255,106],[275,88],[297,108],[355,86],[378,98],[437,82],[477,96],[540,76]],
    [[65,151],[95,147],[149,126],[209,140],[247,126],[285,131],[334,116],[381,111],[410,99],[451,98],[480,115],[540,92]]
  ];
  function ridge(points:number[][], x:number) {
    const k = points.findIndex(p => p[0] > x);
    if (k < 1) return 150;
    const [a,b] = points[k-1], [c,d] = points[k];
    return b + (x-a)/(c-a)*(d-b) + 4*noise(x);
  }
</script>

{#snippet pine(x:number,y:number,h:number)}
  <g transform={'translate('+x+' '+y+') scale('+h/60+')'} fill="currentColor">
    <path d="M0 -60L-4 -44L-2 -45L-7 -34L-3 -36L-10 -24L-5 -26L-13 -13L-7 -16L-15 -5L-1 -9L-1 0H1V-9L13 -5L7 -15L12 -12L5 -26L9 -23L4 -34L6 -32L2 -45L4 -44Z"/>
  </g>
{/snippet}
<svg viewBox="0 0 540 150" fill="none" aria-hidden="true" preserveAspectRatio="xMaxYMax meet">
  <g stroke="currentColor" stroke-width=".8">
    <circle cx="314" cy="68" r="41" opacity=".4"/>
    <circle cx="314" cy="68" r="35" opacity=".7"/>
    <path d="M322 44a25 25 0 1 0 16 31A23 23 0 0 1 322 44Z" fill="currentColor"/>
    {#each Array(48) as _, i}
      <path transform={'rotate('+7.5*i+' 314 68)'} d={i%6 ? 'M314 22v5' : 'M314 11v16'} opacity=".55"/>
    {/each}
    {#each Array(20) as _,i}
      <path d={'M'+(55+noise(i)*440)+' '+(12+noise(i+20)*75)+'h'+(12+noise(i+43)*45)} opacity=".28"/>
    {/each}
    {#each [[146,44],[245,18],[383,39],[470,58],[106,80]] as star}
      <path transform={'translate('+star.join(' ')+')'} d="M0 -5L1 -1L4 0L1 1L0 5L-1 1L-4 0L-1 -1Z" fill="currentColor"/>
    {/each}
    {#each peaks as points,i}
      <path d={'M'+Array.from({length:271},(_,j)=>[j*2,ridge(points,j*2)].join(' ')).join('L')+'V152H0Z'} fill="var(--bg-note)" stroke-opacity={.52+i*.16}/>
      {#each Array(155) as _,j}
        {@const x = j*3.45}
        {@const y = ridge(points,x)}
        <path d={'M'+x+' '+y+'l'+(noise(j)*-17-3)+' '+(noise(j+5)*26+5)} opacity={.12+.38*noise(j)}/>
      {/each}
    {/each}
  </g>
  <g stroke="currentColor" stroke-width="1.15" fill="var(--bg-note)">
    <path d="M399 101V70H435V100L430 90H407V101ZM395 70L406 59H428L439 70ZM406 59V42H429V59ZM402 42L417 17L433 42ZM417 17V6L437 9L417 13"/>
    <path d="M423 42V59M426 71V90M407 54H429M397 67H436M407 38H430M417 18L422 41M428 58L435 69"/>
    <path d="M410 48H412V52H410ZM417 48H419V52H417ZM410 77H413V84H410ZM419 77H422V84H419Z" fill="currentColor"/>
  </g>
  {#each Array(72) as _,j}
    {@const x = 110+j*6.2}
    <g opacity={.22+noise(j+15)*.34}>{@render pine(x,ridge(peaks[2],x)+8,9+noise(j)*21)}</g>
  {/each}
  {#each Array(26) as _,j}
    {@const x = 336+j*8}
    <g opacity={.4+noise(j)*.38}>{@render pine(x,154,10+noise(j+30)*Math.pow(j/25,2)*94)}</g>
  {/each}
  {@render pine(511,155,117)}{@render pine(485,157,71)}{@render pine(536,160,76)}
</svg>
<style>
  svg { position:absolute; bottom:0; right:0; width:52%; max-height:100%; color:var(--accent); pointer-events:none; opacity:.84; }
</style>
