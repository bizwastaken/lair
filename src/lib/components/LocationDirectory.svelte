<script lang="ts">
  import {untrack} from 'svelte';
  import {app} from '../store.svelte';
  import {directoryCounts,directorySection,matchesDirectory,type NoteLink} from '../connections';
  import {showMenu,pageMenu} from '../contextmenu.svelte';
  import Icon from './Icon.svelte';

  let {links,secondary,initial=''}:{links:NoteLink[];secondary:boolean;initial?:string}=$props();
  const size=8;
  const titles=new Intl.Collator(undefined,{numeric:true});
  let selected=$state(untrack(()=>initial));
  let subtype=$state('');
  let search=$state('');
  let index=$state(0);
  const sections=$derived(directoryCounts(links));
  const category=$derived(sections.some(s=>s.key===selected)?selected:'');
  const scope=$derived(category?links.filter(l=>directorySection(l)===category):links);
  const kind=(link:NoteLink)=>link.page.subtype||app.typeById.get(link.page.type_id)?.name||link.group;
  const kinds=$derived([...new Set(scope.map(kind))].sort((a,b)=>a.localeCompare(b)));
  const filter=$derived(kinds.includes(subtype)?subtype:'');
  const matches=$derived(scope.filter(l=>(!filter||kind(l)===filter)&&matchesDirectory(l,search))
    .sort((a,b)=>titles.compare(a.page.title,b.page.title)));
  const last=$derived(Math.max(0,Math.ceil(matches.length/size)-1));
  const current=$derived(Math.min(index,last));
  const offset=$derived(current*size);
  function choose(value:string){
    selected=value;
    subtype='';
    index=0;
  }
  function beside(id:string){
    if(secondary)app.openPage(id);
    else app.openSplit(id);
  }
  function open(e:MouseEvent,id:string){
    if(e.shiftKey||e.ctrlKey||e.metaKey)beside(id);
    else if(secondary)app.openSplit(id);
    else app.openPage(id);
  }
</script>

<div class="directory" role="region" aria-label="Location directory">
  <div class="controls" class:single={kinds.length<=1}>
    <input type="search" class="input" aria-label="Search directory" placeholder="Search names and summaries…" bind:value={search} oninput={()=>index=0}/>
    <select class="input" aria-label="Directory section" value={category} onchange={e=>choose(e.currentTarget.value)}>
      <option value="">All ({links.length})</option>
      {#each sections as s}<option value={s.key}>{s.key} ({s.count})</option>{/each}
    </select>
    {#if kinds.length>1}
      <select class="input" aria-label="Filter by kind" value={filter} onchange={e=>{subtype=e.currentTarget.value;index=0}}>
        <option value="">All kinds</option>
        {#each kinds as k}<option value={k}>{k}</option>{/each}
      </select>
    {/if}
  </div>
  <div class="pager">
    <span aria-live="polite">{matches.length ? (offset+1)+'–'+Math.min(offset+size,matches.length)+' of '+matches.length : 'No matches'}</span>
    {#if search||category||filter}
      <button class="clear" onclick={()=>{search='';choose('')}}>Reset</button>
    {/if}
    {#if last>0}
      <button disabled={!current} onclick={()=>index=current-1} aria-label="Previous results"><Icon name="chevron-left" size={15}/></button>
      <button disabled={current===last} onclick={()=>index=current+1} aria-label="Next results"><Icon name="chevron-right" size={15}/></button>
    {/if}
  </div>
  {#each matches.slice(offset,offset+size) as link (link.page.id)}
    {@const p=link.page}
    <div class="row">
      <button class="result" data-preview={p.id} onclick={e=>open(e,p.id)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
        <Icon name={app.typeById.get(p.type_id)?.icon??'file-text'} size={15}/>
        <span class="identity">
          <strong>{p.title}</strong>
          {#if p.summary}<small>{p.summary}</small>{/if}
        </span>
        <span class="kind">{kind(link)}{#if !category || category==='Other'}<small>{link.group}</small>{/if}</span>
      </button>
      <button class="split" title="Open beside directory" aria-label={'Open '+p.title+' beside directory'} onclick={()=>beside(p.id)}><Icon name="columns-2" size={15}/></button>
    </div>
  {/each}
</div>

<style>
  .directory{container-type:inline-size;margin-top:6px;min-width:0;font:13px var(--font-ui)}
  .controls{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,28%) minmax(0,24%);gap:8px}
  .controls.single{grid-template-columns:minmax(0,1fr) minmax(0,36%)}
  .controls .input{min-width:0;width:100%;font:13px var(--font-ui);height:34px;padding:5px 8px}
  .pager,.row,.result,.pager button,.split{display:flex;align-items:center;gap:8px}
  .pager{min-height:38px;color:var(--ink-2);font-size:12px;font-variant-numeric:tabular-nums}
  .pager span{margin-right:auto}
  .pager button,.split{color:var(--accent);padding:6px}
  .pager button:disabled{opacity:.4}
  .row{border-top:1px solid var(--line);min-width:0}
  .result{color:var(--accent);gap:12px;flex:1;min-width:0;padding:10px 0;text-align:left}
  .result :global(svg){flex:none}
  .identity{min-width:0;flex:1}
  strong,small,.kind{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  strong{color:var(--ink);font:600 16px/1.25 var(--font-display)}
  small{font:12px/1.45 var(--font-ui);color:var(--ink-2);margin-top:2px}
  .kind{text-align:right;font-size:12px;max-width:28%}
  .result:hover strong,.clear:hover{text-decoration:underline;color:var(--accent)}
  .split:hover,.pager button:enabled:hover{background:var(--bg-embed)}
  @container(max-width:525px){
    .controls,.controls.single{grid-template-columns:repeat(2,minmax(0,1fr))}
    .controls input,.controls select:only-of-type{grid-column:1/-1}
    .result{gap:7px}
    .kind small{display:none}
  }
</style>
