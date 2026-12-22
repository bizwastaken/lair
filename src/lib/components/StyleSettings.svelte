<script lang="ts">
  import MapSample from '../maps/MapSample.svelte';
  import MapAppearance from '../maps/MapAppearance.svelte';
  import {mapLook,type MapLook} from '../maps/cartography';
  import type {Snippet} from 'svelte';
  import {app} from '../store.svelte';
  import {colours,inks,PALETTES} from '../palettes';
  import {defaults,vaultPreset,limits,importStyle,type VaultStyle} from '../styleSettings';
  import Icon from './Icon.svelte';
  import SidekickIconPicker from './SidekickIconPicker.svelte';
  import {sidekickIcons} from '../tools/sidekickIcons';

  let {children}:{children:Snippet}=$props();
  const style=$derived(app.style);
  const theme=$derived(colours(style));
  let search=$state('');
  const query=$derived(search.trim().toLowerCase());
  const showMaps=$derived(matches('Cartography maps pins lettering names route line ink marker compass territory size frame previews vellum woodland midnight'));
  const showSidekick=$derived(matches('Sidekick icon mascot',...Object.values(sidekickIcons)));
  function saveMaps(patch:Partial<MapLook> | null){
    set('cartography',patch?mapLook(style.cartography,{...patch,v:2}):mapLook());
  }
  let file:HTMLInputElement;
  let previous=$state<VaultStyle>();
  let message=$state('');
  const options:Partial<Record<keyof VaultStyle,string[][]>>={
    theme:[['parchment','Parchment'],['light','Light'],['dark','Dark']],
    corners:[['square','Square'],['soft','Soft'],['round','Round']],
    headings:[['underline','Underline'],['band','Band'],['plain','Plain']],
    body:[['sans','Inter'],['serif','Newsreader']],
    artwork:[['theme','Follow theme'],['always','Always'],['never','Never']],
    cards:[['paper','Parchment'],['theme','Match theme']],
    tabs:[['top','Top'],['bottom','Bottom']]
  };
  type Row=[keyof VaultStyle,string,string?];
  const groups:{title:string;icon:string;rows:Row[]}[]=[
    {title:'Colour',icon:'palette',rows:[
      ['theme','Appearance'],['palette','Palette'],['accent','Accent colour','Adjusted for readable text.'],['corners','Corners']
    ]},
    {title:'Typography',icon:'book-open',rows:[
      ['body','Note font'],['size','Text size'],['spacing','Line spacing'],['headings','Heading style'],
      ['sans','Plain heading font','Use Inter for titles and headings.'],['mono','Single heading colour','Use the accent at every heading level.']
    ]},
    {title:'Notes',icon:'file-text',rows:[
      ['width','Text width'],['boxWidth','Infobox width','Narrows automatically in a split pane.'],['boxLeft','Infobox on the left'],
      ['hints','Template hints','Show prompts below section headings.'],['stripes','Striped table rows'],
      ['largeChecks','Larger checkboxes'],['readableDone','Keep completed tasks readable']
    ]},
    {title:'Workspace',icon:'layers',rows:[
      ['cards','Statblocks and item cards'],['tabs','Active tab line'],['scroll','Scrollbar width'],['activeLine','Highlight the current line'],
      ['calm','Calm mode','Dim the toolbar, tabs and note header until you use them.']
    ]},
    {title:'Artwork',icon:'image',rows:[['artwork','Built-in paintings','Custom covers take priority.']]}
  ];
  function matches(...terms:string[]){return terms.join(' ').toLowerCase().includes(query)}
  const results=$derived(groups.map(group=>({...group,rows:group.rows.filter(([key,title,hint])=>
    matches(group.title,title,hint??'',key,...options[key]?.flat()??[],key==='artwork'?'campaign banner backdrop image':'',
      key==='palette'?Object.values(style.theme==='parchment'?inks:PALETTES).map(p=>p.name).join(' '):''))})).filter(group=>group.rows.length));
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
    <button class="btn small ghost" onclick={()=>change(defaults,'Restored defaults')} title="Reset style without changing custom images"><Icon name="rotate-ccw" size={14}/>Reset</button>
  </div>
</header>
<div class="search">
  <Icon name="search" size={15}/>
  <input placeholder="Find a style setting…" aria-label="Find a style setting" type="search" bind:value={search}/>
</div>
{#if message && previous}
  <div class="message" role="status">{message}<button class="btn small" onclick={()=>change(previous!)}>Undo</button></div>
{/if}
<div class="layout">
  <div class="groups">
    {#each results as group (group.title)}
      <details open={!!query||group.title==='Colour'||group.title==='Typography'}>
        <summary><Icon name="chevron-right" size={14}/><Icon name={group.icon} size={16}/>{group.title}</summary>
        {#each group.rows as [key,label,hint] (key)}
          <div class="row" class:swatches={key==='palette'}>
            <div class="name">{label}{#if hint}<small>{hint}</small>{/if}</div>
            {#if key==='palette'}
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
      </details>
    {:else}
      {#if !showMaps&&!showSidekick}<p>No matching settings. <button class="btn small" onclick={()=>search=''}>Clear search</button></p>{/if}
    {/each}
    {#if showSidekick}
      <details open>
        <summary><Icon name="chevron-right" size={14}/><Icon name="sparkles" size={16}/>Sidekick icon</summary>
        <div class="sidekick-icons"><SidekickIconPicker/></div>
      </details>
    {/if}
    {#if showMaps}
      <details class="map-options" open={!!query}>
        <summary><Icon name="chevron-right" size={14}/><Icon name="map" size={16}/>Cartography</summary>
        <small>These defaults apply across the atlas. Each map keeps its individual changes.</small>
        <MapAppearance value={style.cartography} live={false} change={saveMaps}/>
        <button class="btn small" onclick={()=>saveMaps(null)}>Restore map defaults</button>
      </details>
    {/if}
  </div>
  <aside>
    <div class="preview" aria-label="Style preview">
      <div class="map-preview"><div class="bar"><Icon name="map" size={15}/>Cartography</div>
        <MapSample look={style.cartography}/>
      </div>
      <div class="bar"><Icon name="book-open" size={15}/>Session notes</div>
      <section>
        <h3 class="sample-heading">Strong start</h3>
        <p>Open with a scene that gives the party a choice.</p>
        <div class="clue">Clue</div>
        <label><input type="checkbox" checked disabled class="sample-check"/>Prepare the opening</label>
        <div class="prose"><table><tbody><tr><td>Event</td><td>1d6</td></tr><tr><td>Rumour</td><td>1d8</td></tr></tbody></table></div>
      </section>
    </div>
    <button class="btn preset" onclick={()=>change({...vaultPreset,cartography:style.cartography},'Applied Obsidian preset')}>Use Obsidian preset</button>
    <small>Dungeon palette, square corners and an 860 px text column. Import also accepts Campaign look and ITS options from Style Settings.</small>
  </aside>
</div>

<style>
  header,.buttons,.search,summary,.row,.slider,.segments,.tone,.bar,.message{display:flex;align-items:center}
  header,.row,.message{flex-wrap:wrap;justify-content:space-between;gap:10px}
  header{padding-right:78px}
  header h2{font-size:27px;margin:0}
  .buttons{gap:6px;flex-wrap:wrap}
  .message{margin-bottom:12px;background:var(--accent-soft);padding:7px 10px;border-radius:var(--radius-sm)}
  .search{margin:16px 0 12px;border:1px solid var(--line-strong);background:var(--bg-input);border-radius:var(--radius-sm);padding:0 10px;color:var(--ink-2);gap:9px}
  .search:focus-within{border-color:var(--accent)}
  .search input{background:none;border:none;outline:none;min-width:0;flex:1;height:34px;font:14px var(--font-ui)}
  .layout{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:28px;align-items:start}
  .groups{min-width:0}
  details{border-bottom:1px solid var(--line-strong)}
  summary{list-style:none;gap:9px;cursor:pointer;font:600 20px var(--font-display);color:var(--h2);padding:16px 0}
  summary::-webkit-details-marker{display:none}
  details[open] summary :global(svg:first-child){transform:rotate(90deg)}
  summary :global(svg){color:var(--accent)}
  .sidekick-icons{padding-bottom:16px}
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
  .map-preview,.layout:has(.map-options[open]) .preview>:not(.map-preview){display:none}
  .layout:has(.map-options[open]) .map-preview{display:block}
  .preview{background:var(--bg-note);border:1px solid var(--line-strong);border-radius:var(--radius);overflow:hidden}
  .bar{gap:7px;padding:9px 14px;font:550 14px var(--font-ui)}
  section{padding:18px 14px 10px}
  h3{margin:0;color:var(--h2);font:600 21px/1.4 var(--font-display);border-bottom:1px solid var(--line-strong)}
  p{font:var(--note-size)/var(--note-leading) var(--note-font);margin:8px 0}
  .clue{border-left:3px solid var(--accent);background:var(--accent-soft);padding:6px 10px;color:var(--accent);font:600 13px var(--font-ui);margin-bottom:10px}
  label{display:flex;align-items:center;gap:5px;font-size:13px;color:var(--ink-2)}
  .prose table{margin:8px 0;font-size:12px}
  .prose td:last-child{text-align:right}
  .preset{margin:14px 0 5px;width:100%}
  @container(max-width:350px){
    .tones.paper{grid-template-columns:1fr}
    .row{gap:6px}
    .row:has(.segments) .name{flex-basis:100%}
  }
  @container(max-width:760px){
    .layout{grid-template-columns:minmax(0,1fr);gap:14px}
    aside{position:static}
    .preview{display:grid;grid-template-columns:minmax(0,1fr)}
    .preview .prose,.preview .clue,.preview label{display:none}
    section{padding:10px 14px}
    .preset{margin-top:0}
  }
</style>
