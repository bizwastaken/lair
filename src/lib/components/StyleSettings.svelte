<script lang="ts">
  import type {Snippet} from 'svelte';
  import {app} from '../store.svelte';
  import {colours,inks,PALETTES} from '../palettes';
  import {defaults,limits,importStyle,type VaultStyle} from '../styleSettings';
  import Icon from './Icon.svelte';

  let {children}:{children:Snippet}=$props();
  const style=$derived(app.style);
  const theme=$derived(colours(style));
  let file:HTMLInputElement;
  let previous=$state<VaultStyle>();
  let message=$state('');
  const options:Partial<Record<keyof VaultStyle,string[][]>>={
    theme:[['parchment','Parchment'],['light','Light'],['dark','Dark']],
    corners:[['square','Square'],['soft','Soft'],['round','Round']],
    headings:[['underline','Underline'],['band','Band'],['plain','Plain']],
    callouts:[['tint','Soft tint'],['pennant','Pennants'],['banner','Banner'],['ruled','Ruled']],
    body:[['sans','Modern'],['serif','Book']],
    artwork:[['always','Show'],['never','Hide']],
    cards:[['paper','Parchment'],['theme','Match theme']]
  };
  type Row=[keyof VaultStyle,string,string?];
  const groups:{title:string;icon:string;rows:Row[]}[]=[
    {title:'Colour',icon:'palette',rows:[
      ['theme','Theme'],['palette','Palette'],['accent','Accent colour','For buttons, links and headings.'],['corners','Corners']
    ]},
    {title:'Text',icon:'book-open',rows:[
      ['body','Note lettering'],['size','Text size'],['spacing','Line spacing'],['headings','Heading style'],
      ['sans','Modern headings','Use the same lettering as buttons and menus for titles.']
    ]},
    {title:'Notes',icon:'file-text',rows:[
      ['callouts','Callouts','Read aloud always uses a parchment background.'],
      ['tableAmounts','Dice and coin values','Emphasise dice rolls and coin amounts in notes.'],
      ['width','Text width','How wide the text of a note can get.'],['boxWidth','Infobox width','The box of details beside a note.'],
      ['hints','Writing prompts','Show a question under each empty heading.'],['cards','Stat blocks and item cards'],
      ['calm','Calm mode','Dim the toolbar, tabs and note header until you use them.']
    ]},
    {title:'Artwork',icon:'image',rows:[['artwork','Page banners','The same in Parchment, Light and Dark.']]}
  ];
  function numeric(key:keyof VaultStyle):key is keyof typeof limits{return key in limits}

  async function change(next:VaultStyle,description=''){
    const before=$state.snapshot(style);
    if(description)previous=before;
    message=description;
    const saving=app.setSetting('styleV1',next);
    const written=app.settings.styleV1;
    try{await saving}
    catch{
      if(written===app.settings.styleV1)app.settings.styleV1=before;
      app.notify('Could not update Style Settings.','error');
    }
  }
  function set(key:keyof VaultStyle,value:VaultStyle[keyof VaultStyle]){
    void change({...style,[key]:value,...(key==='palette'||key==='ink'?{accent:''}:{})});
  }
  async function loadFile(){
    const chosen=file.files?.[0];
    if(!chosen)return;
    const world=app.worldPath;
    file.value='';
    try{
      if(chosen.size>1_000_000)throw Error('Choose a settings file smaller than 1 MB.');
      const data=JSON.parse((await chosen.text()).replace(/^\uFEFF/,''));
      if(world!==app.worldPath)return;
      await change(importStyle(data,style),'Imported style');
    }catch(error){
      app.notify(error instanceof SyntaxError?'This file is not valid JSON.':(error as Error).message,'error');
    }
  }
  function exportStyle(){
    const url=URL.createObjectURL(new Blob([JSON.stringify({gamemasterStyle:1,style},null,2)],{type:'application/json'}));
    const a=document.createElement('a');
    a.href=url;
    a.download='Gamemaster Style.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
</script>

<header>
  <h2>Appearance</h2>
  <div class="buttons">
    <input hidden type="file" accept=".json" bind:this={file} onchange={loadFile} aria-label="Import style file"/>
    <button class="btn small" onclick={()=>file.click()} title="Open Gamemaster Style.json or Obsidian Style Settings data.json">Import</button>
    <button class="btn small" onclick={exportStyle}>Export</button>
    <button class="btn small ghost" onclick={()=>change({...defaults,cartography:style.cartography},'Restored defaults')} title="Reset style without changing maps or custom images"><Icon name="rotate-ccw" size={14}/>Reset</button>
  </div>
</header>
{#if message && previous}
  <div class="message" role="status">{message}<button class="btn small" onclick={()=>change(previous!)}>Undo</button></div>
{/if}
<div class="layout">
  <div class="groups">
    {#each groups as group (group.title)}
      <details open>
        <summary><Icon name="chevron-right" size={14}/><Icon name={group.icon} size={16}/>{group.title}</summary>
        <div class="plate">
        {#each group.rows as [key,label,hint] (key)}
          <div class="row" class:swatches={key==='palette'} class:wide={key==='theme'||key==='callouts'}>
            <div class="name">{label}{#if hint}<small>{hint}</small>{/if}</div>
            {#if key==='theme'}
              <div class="themes" role="group" aria-label="Theme">
                {#each options.theme??[] as [id,name]}
                  {@const look=colours({...style,accent:'',theme:id as VaultStyle['theme']})}
                  <button aria-pressed={style.theme===id} onclick={()=>set('theme',id as VaultStyle['theme'])}>
                    <i style:background={look.note}><b style:background={look.accent}></b><s style:background={look.h[0]}></s><s style:background={look.faint}></s><s style:background={look.faint}></s></i>{name}
                  </button>
                {/each}
              </div>
            {:else if key==='callouts'}
              <div class="themes" role="group" aria-label="Callouts">
                {#each options.callouts??[] as [id,name]}
                  <button aria-pressed={style.callouts===id} onclick={()=>set('callouts',id as VaultStyle['callouts'])}>
                    <i style:background={theme.note}><em class={id}><b></b><s></s><s></s></em></i>{name}
                  </button>
                {/each}
              </div>
            {:else if key==='palette'}
              <div class="tones" class:paper={style.theme==='parchment'}>
                {#if style.theme==='parchment'}
                  {#each Object.entries(inks) as [id,ink]}
                    <button class="tone" aria-pressed={style.ink===id} onclick={()=>set('ink',id)}>
                      <i style:background={theme.note}><b style:background={ink.accent}></b></i>{ink.name}
                    </button>
                  {/each}
                {:else}
                  {#each Object.entries(PALETTES) as [id,p]}
                    {@const sample=colours({...style,accent:'',palette:id})}
                    <button class="tone" aria-pressed={style.palette===id} onclick={()=>set('palette',id)}>
                      <i style:background={sample.note}><b style:background={sample.accent}></b><b style:background={sample.h[2]}></b></i>{p.name}
                    </button>
                  {/each}
                {/if}
              </div>
            {:else if key==='accent'}
              <div class="buttons">
                <button class="btn small ghost" disabled={!style.accent} onclick={()=>set('accent','')}>Palette default</button>
                <input type="color" aria-label={label} value={style.accent||theme.accent} onchange={e=>set(key,e.currentTarget.value)}/>
              </div>
            {:else if numeric(key)}
              {@const [min,max,step]=limits[key]}
              <div class="slider">
                <input type="range" aria-label={label} {min} {max} {step} value={style[key]} onchange={e=>set(key,e.currentTarget.valueAsNumber)}/>
                <output>{style[key]}{key==='spacing'?'':' px'}</output>
                <button class="btn small ghost icon" disabled={style[key]===defaults[key]} aria-label={'Reset '+label} onclick={()=>set(key,defaults[key])}><Icon name="rotate-ccw" size={13}/></button>
              </div>
            {:else if options[key]}
              <div class="segments" role="group" aria-label={label}>
                {#each options[key]??[] as [id,text]}
                  <button aria-pressed={style[key]===id} onclick={()=>set(key,id)}>{text}</button>
                {/each}
              </div>
            {:else}
              <button role="switch" aria-label={label} aria-checked={!!style[key]} class="switch" onclick={()=>set(key,!style[key])}><span></span></button>
            {/if}
          </div>
        {/each}
        {#if group.title==='Artwork'}{@render children()}{/if}
        </div>
      </details>
    {/each}
  </div>
  <aside>
    <div class="preview" aria-label="Style preview">
      <div class="bar"><Icon name="book-open" size={15}/>Session notes</div>
      <section>
        <h3 class="sample-heading">Strong start</h3>
        <p>Open with a scene that gives the party a choice.</p>
        <div class="sample"><details open class="callout callout-clue"><summary class="callout-title"><span class="callout-icon"></span><span>Clue</span></summary><div class="callout-body">Muddy boots by the door.</div></details></div>
        <label><input type="checkbox" checked disabled class="sample-check"/>Prepare the opening</label>
        <div class="prose"><table><tbody><tr><td>Event</td><td class="note-dice">1d6</td></tr><tr><td>Reward</td><td class="note-money">25 gp</td></tr></tbody></table></div>
      </section>
    </div>
  </aside>
</div>

<style>
  header,.buttons,summary,.row,.slider,.segments,.tone,.bar,.message{display:flex;align-items:center}
  header,.row,.message{flex-wrap:wrap;justify-content:space-between;gap:10px}
  header{padding-right:78px;margin-bottom:12px}
  header h2{font-size:27px;margin:0}
  .buttons{gap:6px;flex-wrap:wrap}
  .message{margin-bottom:12px;background:var(--accent-soft);padding:7px 10px;border-radius:var(--radius-sm)}
  .layout{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:28px;align-items:start}
  .groups{min-width:0}
  .groups details{margin-bottom:20px}
  .plate{padding:0 16px;border:1px solid var(--line);border-radius:max(6px,var(--radius));background:color-mix(in srgb,var(--bg-raised) 62%,transparent)}
  .plate>.row:first-child{border-top:0}
  .plate :global(.field){margin:0;padding:13px 0;border-top:1px solid var(--line)}
  .themes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;flex:1 1 280px;max-width:380px}
  .themes button{display:grid;gap:6px;padding:5px 5px 7px;border:1px solid var(--line);border-radius:var(--radius-sm);font:500 12.5px var(--font-ui);text-align:center;color:var(--ink)}
  .themes button:hover{border-color:var(--accent)}
  .themes button[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent);background:var(--accent-soft);color:var(--accent);font-weight:600}
  .themes i{display:grid;align-content:start;gap:5px;height:56px;padding:0 8px;overflow:hidden;border:1px solid var(--line);border-radius:max(2px,calc(var(--radius-sm) - 2px))}
  .themes b{height:9px;margin:0 -8px 3px}
  .themes s{width:55%;height:5px;border-radius:2px}
  .themes s~s{width:88%;height:3px;opacity:.7}
  .themes s:last-child{width:70%}
  .themes em{--co:#54336f;display:grid;align-content:start;gap:5px;height:37px;margin:9px 0;padding:6px 7px;border-radius:4px;background:color-mix(in srgb,var(--co) 16%,transparent)}
  :global(html:not(.light)) .themes em{--co:#b79ad0}
  .themes em b{width:45%;height:5px;margin:0;border-radius:2px;background:var(--co)}
  .themes em s{width:100%;height:3px;background:var(--ink);opacity:.35}
  .themes em s:last-child{width:70%}
  .themes[aria-label=Callouts]{grid-template-columns:repeat(4,minmax(0,1fr));max-width:420px}
  .themes em.pennant{position:relative;border-radius:0;padding-left:19px;border-top:1px solid var(--co);background:var(--bg-raised)}
  .themes em.pennant::before{content:"";position:absolute;left:5px;top:0;width:10px;height:15px;background:var(--co);clip-path:polygon(0 0,100% 0,100% 100%,50% 78%,0 100%)}
  .themes em.banner{padding-top:0;border-radius:0;background:var(--bg-raised);border-bottom:1px solid var(--line-strong)}
  .themes em.banner b{width:auto;height:11px;margin:0 -7px 1px;border-radius:0}
  .themes em.ruled{border:solid var(--co);border-width:2px 0;border-radius:0;background:color-mix(in srgb,var(--co) 6%,transparent)}
  .groups summary{list-style:none;gap:9px;cursor:pointer;font:600 18px var(--font-display);color:var(--h2);padding:2px 0 9px}
  summary::-webkit-details-marker{display:none}
  details[open] summary :global(svg:first-child){transform:rotate(90deg)}
  summary :global(svg){color:var(--accent)}
  .row{border-top:1px solid var(--line);padding:12px 0;font-size:13px}
  .name{font-weight:550;flex:1 0 94px}
  small{display:block;color:var(--ink-2);font:400 12px/1.5 var(--font-ui);margin-top:3px}
  .swatches{align-items:flex-start}
  .tones{display:grid;grid-template-columns:repeat(auto-fit,minmax(134px,1fr));gap:5px;flex:3 1 300px}
  .tones.paper{grid-template-columns:repeat(2,minmax(0,1fr))}
  .tone{gap:7px;font-size:12px;text-align:left;padding:4px 6px;border:1px solid transparent;border-radius:var(--radius-sm)}
  .tone[aria-pressed=true]{background:var(--bg-note);color:var(--ink);border-color:var(--accent);opacity:1}
  .tone i{display:flex;align-items:center;gap:2px;padding:4px;border-radius:var(--radius-sm);border:1px solid var(--line-strong)}
  .tone b{width:8px;height:12px}
  .segments{border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden;max-width:100%;flex-wrap:wrap}
  .segments button{padding:6px 10px;flex:1;white-space:nowrap;font:500 12px var(--font-ui);color:var(--ink-2)}
  .segments button[aria-pressed=true],.bar{background:var(--accent);color:var(--accent-ink)}
  .segments button[aria-pressed=false]:hover,.tone:hover{background:var(--accent-soft)}
  input[type=color]{height:30px;width:44px;padding:2px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg-input);cursor:pointer}
  .slider{gap:8px;max-width:100%}
  .slider input{accent-color:var(--accent);width:clamp(85px,18cqw,155px);min-width:0}
  output{font-size:12px;font-variant-numeric:tabular-nums;min-width:46px;text-align:right}
  .switch{padding:3px;width:35px;border-radius:16px;background:color-mix(in srgb,var(--ink) 42%,var(--bg-note))}
  .switch span{display:block;width:15px;height:15px;background:var(--bg-raised);border-radius:50%;transition:transform .14s}
  .switch[aria-checked=true]{background:var(--accent)}
  .switch[aria-checked=true] span{transform:translateX(14px);background:var(--accent-ink)}
  aside{position:sticky;top:18px}
  .preview{background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);overflow:hidden}
  .bar{gap:7px;padding:9px 14px;font:550 14px var(--font-ui)}
  section{padding:18px 14px 10px}
  h3{margin:0;color:var(--h2);font:600 21px/1.4 var(--font-display);border-bottom:1px solid var(--line-strong)}
  p{font:var(--note-size)/var(--note-leading) var(--note-font);margin:8px 0}
  .sample .callout{margin:0 0 10px;font-size:13px}
  .sample .callout-title{cursor:default;pointer-events:none}
  label{display:flex;align-items:center;gap:5px;font-size:13px;color:var(--ink-2)}
  .prose table{margin:8px 0;font-size:12px}
  .prose td:last-child{text-align:right}
  @container(max-width:350px){
    .themes[aria-label=Callouts]{grid-template-columns:repeat(2,minmax(0,1fr))}
    .tones.paper{grid-template-columns:1fr}
    .row{gap:6px}
    .row:has(.segments) .name{flex-basis:100%}
  }
  @container(max-width:760px){
    .layout{grid-template-columns:minmax(0,1fr);gap:14px}
    aside{position:static}
    .preview{display:grid;grid-template-columns:minmax(0,1fr)}
    .preview .prose,.preview .sample,.preview label{display:none}
    section{padding:10px 14px}
  }
</style>
