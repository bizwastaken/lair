<script lang="ts">
  // A pictorial index. The landmarks are folder buttons, independent of campaign geography.
  import {placeFolder} from '../kindHelp';
  import Icon from './Icon.svelte';
  let {folders, open}:{folders:{label:string;count:number}[];open:(label:string)=>void}=$props();
  const uid=$props.id();
  const ref=(name:string)=>'#'+uid+name;
  const sites=new Map<string,[number,number]>([
    ['Worlds',[115,106]],['Regions',[389,102]],['Ruins',[689,103]],['Planes',[1040,105]],
    ['Waters',[125,264]],['Settlements',[359,247]],['Realms',[585,253]],['Dungeons',[827,237]],['Wilderness',[1057,273]],
    ['Buildings',[277,421]],['Districts',[507,417]],['Routes',[745,404]],['Landmarks',[989,423]]
  ]);
  const landmarks=$derived(folders.flatMap(f=>{
    const point=sites.get(f.label);
    return point?[{...f,x:point[0],y:point[1]}]:[];
  }).sort((a,b)=>Math.floor(a.y/150)-Math.floor(b.y/150)||a.x-b.x));
  const extra=$derived(folders.filter(f=>!sites.has(f.label)));
  // Repeated pen marks along the coast, mountains and woods.
  const groves=[
    [258,74,10],[475,139,9],[756,84,8],[907,158,10],[1132,166,8],
    [288,205,8],[462,283,9],[677,212,6],[1087,351,8],[370,385,11],[625,449,9],[858,398,8]
  ];
  const shore="M198 -10 Q218 36 254 49L246 71 278 82Q281 93 256 98L235 140 251 149Q241 163 263 176L257 221 287 241 268 262 284 267Q249 289 206 284L195 300 145 312 160 326Q133 341 154 358L198 371 179 392 205 409Q226 417 204 453L233 484 251 520H1220V-10Z";
</script>

<nav class="atlas-index" aria-label="Atlas folders">
  <div class="landscape">
    <svg class="chart" viewBox="0 0 1200 500" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
      <defs>
        <pattern id={uid+'sea'} width="54" height="27" patternUnits="userSpaceOnUse">
          <path d="M3 5q6 3 12 0t12 0m5 13h12m-18 3h10" opacity=".22"/>
        </pattern>
        <pattern id={uid+'hatch'} width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 5L5 0" opacity=".66"/>
        </pattern>
        <g id={uid+'fir'} stroke-width="1.6">
          <path class="paper" d="M0-39l-9 17 5-2-10 14 6-2-9 10Q-4 4 15-2L6-13l6 2-9-13 5 2Z"/>
          <path fill="currentColor" d="M0-34L-1-3 12-4 3-16 8-14 1-26 5-25Z"/>
          <path d="M0 0v6m-5-24 4-4m-6 15 5-5"/>
        </g>
        <g id={uid+'peak'}>
          <path class="paper" d="M-57 0l20-18 11-18 8-5L-1-74l12 18 9 8 7 18 12 9L56 0"/>
          <path fill={`url(${ref('hatch')})`} d="M-1-74l12 18 9 8 7 18 12 9L56 0 32-11 22-8 8-25 11-16 1-32 7-27 1-49 6-44Z"/>
          <path d="M-22-39l12-10-2 8 10-12 8 12 4-5 12 13M-34-6l16-19-5 12 13-18m-2 18 6-9M19-38l9 15m-19-9 9 16M-4-65l-8 17"/>
        </g>
        <g id={uid+'house'}>
          <path class="paper" d="M-21 0v-23l13-18h18l12 18V0Z"/>
          <path fill="currentColor" d="M-8-41H11L24-22H5Zm-6 41v-12q4-5 8 0V0ZM11-14h4v6h-4z"/>
          <path d="M5-22V0M-24-21l16-20m-2 15v4M9-39v-7h6v11"/>
        </g>
        <g id={uid+'spire'}>
          <path class="paper" d="M-11 0v-42h22V0"/>
          <path fill="currentColor" d="M-14-42 0-75 14-42Zm12 6h4v10h-4zm-1 18h4v8h-4z"/>
          <path d="M-12-38h24M6-36v34M0-74v-11l15 3-15 4"/>
        </g>
        <g id={uid+'star'} fill="currentColor"><path d="M0-7L2-2 7 0 2 2 0 7-2 2-7 0-2-2Z"/></g>
        <g id={uid+'Worlds'}>
          <circle r="35" cy="-38" class="paper"/>
          <g transform="rotate(-25 0 -38)">
            <ellipse rx="17" ry="35" cy="-38"/><ellipse rx="35" ry="10" cy="-38"/>
            <path d="M0-73V-3M-29-56q27 13 58 0M-29-19q27-13 58 0"/>
          </g>
          <path d="M-44-60C-110 14 83-26 57-57q-4-4-18-2"/>
          <use href={ref('star')} x="-51" y="-61"/><use href={ref('star')} x="48" y="-13"/>
        </g>
        <g id={uid+'Regions'}>
          <use href={ref('peak')} transform="translate(-31 0) scale(.72)"/>
          <use href={ref('peak')} transform="translate(39 0) scale(.68)"/>
          <use href={ref('peak')} transform="scale(1.06)"/>
          <use href={ref('fir')} x="-54"/><use href={ref('fir')} transform="translate(-35 0) scale(.7)"/>
        </g>
        <g id={uid+'Ruins'}>
          <path class="paper" d="M-55 0v-36l5-6-1-21h48l-8 6 4 7h-31v50zm70-63h28l7 8-7 6V0H26v-48H10l8-6Z"/>
          <path d="M-54-57h39m37 0h22M-46-49l-3 43m8-39-2 21m75-21v31m5-37v39M-68 0l14-9 10 7 19-6 14 8 15-14L25-6 43-9 62 0M-19-16l5-18 13 4-6 17z"/>
        </g>
        <g id={uid+'Planes'}>
          <path class="paper" d="M-40 0v-33Q-38-62 0-81q38 20 40 48V0Z"/>
          <path fill="currentColor" d="M-29 0v-34Q-27-57 0-69q27 12 29 35V0Z"/>
          <path d="M-42-7h84M-43-32h14m58 0h14M-23-66l7 9m39-9-7 9M0-81v12M-55 0h110"/>
          <path class="sky" d="M-4-53a16 16 0 1 0 18 24A17 17 0 0 1-4-53ZM9-47v11m-5-6h10"/>
          <use href={ref('star')} x="-54" y="-51"/><use href={ref('star')} x="56" y="-63"/>
        </g>
        <g id={uid+'Waters'}>
          <path class="paper" d="M-39-25Q-15-43-23-60L1-67V-26ZM7-65Q37-54 48-30L7-25q11-26 0-40Zm-57 41 21-3 1 10H4l50-6-20 19h-64Z"/>
          <path d="M2-17v-67l29 5-29 4M-51-62l50-5m-46 48q42 16 94 1M-58 0h100m-61 5h39M-24-31l17-31m23 6 19 24"/>
          <path fill="currentColor" d="M-37-11h76l-9 7h-58Z"/>
        </g>
        <g id={uid+'Settlements'}>
          <use href={ref('spire')} transform="translate(-12 -13) scale(.76)"/>
          {#each [-39,22,-10,48] as x,i}<use href={ref('house')} transform={'translate('+x+' '+(i<2?-10:0)+') scale(.88)'}/>{/each}
          <use href={ref('fir')} x="-60"/><use href={ref('fir')} x="15"/>
        </g>
        <g id={uid+'Realms'}>
          <use href={ref('spire')} transform="translate(0 -23) scale(1.02)"/>
          <use href={ref('spire')} transform="translate(-30 -10) scale(.96)"/>
          <use href={ref('spire')} transform="translate(32 -10) scale(.86)"/>
          <path class="paper" d="M-57 0v-46h10v7h10v-7h8v16h12v-13h10v7H5v-7h10v13h15v-16h8v7h10v-7h10V0Z"/>
          <path fill="currentColor" d="M-10 0v-15Q0-32 10-15V0Zm-35-31h5v12h-5zm85 0h5v12h-5z"/>
          <path d="M-29 0v-30m59 30v-30M-57-34h28m59 0h28M-55-7h27m60 0h26M-15 0v-17q15-23 30 0V0M-18-30h37"/>
        </g>
        <g id={uid+'Dungeons'}>
          <path class="paper" d="M-70 0l16-19 4-21 12-2 10-19 21-7 17 11 14-3 13 18 14 4L63-8 71 0Z"/>
          <path fill="currentColor" d="M-31 0l8-28 19-15 22 7L32 0Z"/>
          <path d="M-36-7l10-28 25-15 23 10 18 36M-43-14l10-25-6 7 12-20m34-1 6 5m23 15L51-8m-6-24 8 15"/>
          <path class="sky" d="M-18-5h36m-30-6h24m-19-6H7"/>
        </g>
        <g id={uid+'Wilderness'}>
          {#each [-42,21,-12,50,-54,0,33,-26] as x,i}
            <use href={ref('fir')} transform={'translate('+x+' '+(i<4?-20:0)+') scale('+(i===2?1.65:1+i%3*.18)+')'}/>
          {/each}
        </g>
        <g id={uid+'Buildings'}>
          <use href={ref('house')} transform="scale(1.65)"/>
          <path d="M40-37h22v23H44v-17h18m-9-12v6M-57 0h123M-46-8v-18m-10 4h21m-19 7h20"/>
        </g>
        <g id={uid+'Districts'}>
          {#each [-27,0,28] as x}<use href={ref('spire')} transform={'translate('+x+' -12) scale('+(x ? .62 : .86)+')'}/>{/each}
          {#each [-48,-24,0,24,48] as x}<use href={ref('house')} transform={'translate('+x+' 0) scale(.7)'}/>{/each}
        </g>
        <g id={uid+'Routes'}>
          <path class="paper" d="M-67-5Q0-74 67-5L53 0Q0-46-53 0Z"/>
          <path d="M-59-4Q0-62 59-4M-49-21l5 5m15-16 3 6M0-39v7m29 0-3 6m23 5-5 5M-41 2h65m-44-7h57M-7-11h24"/>
          <path class="paper" d="M-45-25v-51h4v51Zm-8-45h51l8 7-9 7h-50Zm20 19h-30l-7 7 8 6h29Z"/>
        </g>
        <g id={uid+'Landmarks'}>
          <path class="paper" d="M-52 0l8-9 24-4 7-39h-5v-6h5v-13L0-82l13 11v13h5v6h-5l8 42 17-2 14 12Z"/>
          <path fill="currentColor" d="M-13-71L0-82l13 11ZM4-52h9l8 42-17-2ZM-3-12v-9q3-6 6 0v9Z"/>
          <path d="M-13-58h26M-6-70v11m12 0v-11M-20-64l-40 6m40-9-33-6m73 9 44 6m-44-9 31-6M-44-6h80"/>
        </g>
      </defs>
      <rect width="1200" height="500" fill={`url(${ref('sea')})`}/>
      <path d={shore} stroke-width="15" opacity=".07"/>
      <path d={shore} stroke-width="7" opacity=".14"/>
      <path d={shore} class="paper" opacity=".95"/>
      <g opacity=".33">
        {#each [[302,59],[437,76],[497,60],[529,74],[569,78],[601,78],[739,65],[778,67],[841,51],[874,62],[910,67],[1104,213],[1137,220],[1176,232],[816,351],[854,359]] as pt,i}
          <use href={ref('peak')} transform={'translate('+pt.join(' ')+') scale('+(0.45+(i%3)*.11)+')'}/>
        {/each}
        {#each groves as [x,y,n]}
          {#each Array(n) as _,i}
            <use href={ref('fir')} transform={'translate('+(x+i*11-50)+' '+(y+12*Math.sin(i*7+x))+') scale('+(.45+(i%4)*.1)+')'}/>
          {/each}
        {/each}
        <path d="M407 66Q480 82 432 150T533 204Q571 211 501 282C437 341 819 277 749 385S838 463 849 520" stroke="var(--brass)" stroke-width="9"/>
        <path d="M407 66Q480 82 432 150T533 204Q571 211 501 282C437 341 819 277 749 385S838 463 849 520" stroke-width="2"/>
        <path d="M1182 446q-71-34-108 0t-109-1q-88-37-143 12M1180 458q-71-34-108 0t-109-1q-88-37-143 12M911 67q40-20 66 4m-69 4q36-17 58 1M306 308q49-24 88 3m-97 9q47-21 96 1"/>
        <path d="M443 178q8-3 14 5 4-9 12-9m10-12q8-3 14 5 4-9 12-9m367 153q8-3 14 5 4-9 12-9m-46 10q8-3 14 5 4-9 12-9" stroke-width="2"/>
      </g>
      <path d="M269 408Q212 328 337 240T575 240Q643 318 753 378T992 410Q1118 400 1055 260T839 232Q794 299 743 392M690 90Q687 146 586 242M367 220Q327 168 407 98M513 393Q336 451 271 408" stroke-dasharray="3 7" stroke-width="2.3" opacity=".5"/>
      <g transform="translate(94 407)">
        <circle r="43" class="paper"/><circle r="39" stroke-width="4" stroke-dasharray="1 4"/>
        <circle r="33"/><circle r="17"/>
        {#each [0,90,180,270] as angle}
          <g transform={'rotate('+angle+')'}>
            <path class="paper" d="M0 0L-6-11 0-60 6-11ZM0 0L-8-12-24-24-12-8Z"/>
            <path fill="currentColor" d="M0 0V-60L6-11ZM0 0L-8-12-24-24Z"/>
          </g>
        {/each}
        <circle r="5" class="paper"/>
      </g>
      <rect x="7" y="7" width="1186" height="486" stroke="var(--brass)"/>
      {#each [0,1200] as x}
        {#each [0,500] as y}
          <path transform={'translate('+x+' '+y+') scale('+(x?-1:1)+' '+(y?-1:1)+')'} d="M7 30L30 7m-18 17V12h12M7 45L45 7"/>
        {/each}
      {/each}
    </svg>
    {#each landmarks as site (site.label)}
      <button title={placeFolder(site.label).help} style:left={site.x/12+'%'} style:top={site.y/5+'%'} onclick={()=>open(site.label)}>
        <svg viewBox="-80 -114 160 124" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
          <use href={ref(site.label)}/>
        </svg>
        <span>{site.label}{#if site.count}<small>{site.count}</small>{/if}</span>
      </button>
    {/each}
  </div>
  {#if extra.length}
    <div class="extra">
      {#each extra as f (f.label)}
        <button class="btn" onclick={()=>open(f.label)}><Icon name="folder" size={15}/>{f.label}{#if f.count}<small>{f.count}</small>{/if}</button>
      {/each}
    </div>
  {/if}
</nav>

<style>
  .atlas-index{container-type:inline-size}
  .landscape{position:relative;aspect-ratio:12/5;background:var(--bg-raised);border:1px solid var(--line-strong);color:var(--h1);isolation:isolate}
  .chart{position:absolute;width:100%;height:100%;inset:0;color:var(--ink-2);pointer-events:none}
  .paper{fill:var(--bg-raised)}
  .sky{fill:var(--bg-raised);stroke:var(--bg-raised)}
  .landscape button{position:absolute;transform:translate(-50%,-9cqw);display:grid;justify-items:center;color:inherit}
  button svg{height:9cqw;width:auto;transition:transform .16s ease}
  span{display:flex;align-items:center;gap:6px;padding:3px 9px;background:var(--bg-raised);color:var(--ink);font:600 clamp(15px,1.62cqw,20px)/1.2 var(--font-display);border-block:1px solid var(--brass)}
  small{font:500 12px var(--font-ui);color:var(--accent)}
  .landscape button:is(:hover,:focus-visible) span{background:var(--binding);color:var(--on-art)}
  button:is(:hover,:focus-visible) span small{color:inherit}
  .extra{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
  .extra button{white-space:normal;overflow-wrap:anywhere;height:auto;min-height:32px}
  @media(prefers-reduced-motion:no-preference){
    button:is(:hover,:focus-visible) svg{transform:translateY(-3px)}
  }
  @container(max-width:760px){
    .landscape{display:flex;flex-wrap:wrap;justify-content:center;aspect-ratio:auto;padding:12px}
    .chart{width:0;height:0}
    .landscape button{position:static;transform:none;flex:1 0 132px;padding:4px}
    .landscape button:nth-last-child(-n+4){flex-basis:24%}
    button svg{height:76px}
    span{border-top:0}
  }
  @container(560px <= width <= 685px){
    .landscape button:nth-last-child(-n+9){flex-basis:30%}
  }
  @container(max-width:559px){
    .landscape button:nth-last-child(-n+4){flex-basis:45%}
  }
</style>
