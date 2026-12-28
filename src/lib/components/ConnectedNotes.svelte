<script lang="ts">
  import {app} from '../store.svelte';
  import LivingLocation from './LivingLocation.svelte';
  import type {LocalContext} from '../livingLocation';
  import LocationDirectory from './LocationDirectory.svelte';
  import {needsDirectory,directoryCounts,type NoteLink} from '../connections';
  import {showMenu,pageMenu} from '../contextmenu.svelte';
  import RelationForm from './RelationForm.svelte';
  import type {Relation} from '../types';
  import {fmtLong,absDay,parseDate,validDate} from '../calendar';
  import Icon from './Icon.svelte';

  let {locked=false,pageId,relations,links,compact=false,kind,create,secondary,browse,initial,local,jump}:{
    local?:LocalContext;
    jump?:(offset:number)=>void; // Open a rumour at its source line.
    browse?:(section:string)=>void;
    initial?:string;
    pageId:string;
    relations:Relation[];
    links:NoteLink[];
    compact?:boolean;
    locked?:boolean;
    kind:string;
    create:(type:string,subtype:string,field:string)=>Promise<void>;
    secondary:boolean;
  }=$props();
  const actions:Record<string,string[][]>={
    location:[
      ['New resident','character','NPC','location'],
      ['New tavern','location','Tavern','inside'],
      ['New shop','location','Shop','inside'],
      ['New guild','faction','Guild','base'],
      ['New local quest','quest','Side','location'],
      ['New event','event','','location']
    ],
    faction:[['New member','character','NPC','faction'],['New territory','location','Region','faction']],
    character:[['New possession','item','','owner'],['New quest','quest','Side','giver']],
  };
  let linking=$state(false);
  function day(link:NoteLink){
    const date=parseDate(link.page.date);
    return validDate(app.calendar,date)?absDay(app.calendar,date):Number.NEGATIVE_INFINITY;
  }
  const priority:Record<string,string[]>={
    location:['Residents','Establishments','Local factions','Rulers'],
    character:['Session appearances','Affiliations','Residence'],
  };
  let expanded=$state(false);
  let query=$state('');
  const visible=$derived(compact?links.filter(l=>!l.mention):links);
  const directory=$derived(kind==='location'&&needsDirectory(visible));
  const shortcuts=$derived(directoryCounts(visible));
  const icons={Residents:'users',Factions:'shield',Places:'map-pin',Other:'network',Mentions:'link'};
  const groups=$derived.by(()=>{
    const grouped=new Map<string,NoteLink[]>();
    for(const link of visible){
      const {page:p,group}=link;
      if(query && !(p.title+' '+p.subtype+' '+group+' '+link.reason).toLowerCase().includes(query.toLowerCase()))continue;
      if(!grouped.has(group))grouped.set(group,[]);
      grouped.get(group)!.push(link);
    }
    grouped.get('Session appearances')?.sort((a,b)=>day(b)-day(a)||b.page.title.localeCompare(a.page.title,undefined,{numeric:true}));
    const order=priority[kind]??[];
    const rank=(key:string)=>order.includes(key)?order.indexOf(key):order.length;
    return [...grouped].sort(([a],[b])=>rank(a)-rank(b));
  });
  function open(id:string,e:MouseEvent){
    if(secondary && !(e.shiftKey||e.ctrlKey||e.metaKey))app.openSplit(id);
    else if(secondary)app.openPage(id);
    else app.openPage(id,e);
  }
  function menu(e:MouseEvent){
    showMenu(e,[
      {label:'Link existing note',icon:'link',run:()=>{linking=true}},
      ...actions[kind].map(([label,type,sub,field])=>({
        label,icon:'plus',run:()=>create(type,sub,field)
      }))
    ]);
  }
</script>

<!-- With nothing connected, the note starts with your writing. Adding one is on the Connections tab. -->
{#if local||visible.length||linking||!compact&&!locked&&actions[kind]}
  <section class:compact aria-label="Connected notes">
    <header>
      <h3><Icon name="network" size={16}/>{local||directory?'Local directory':'Connected notes'}{#if !local&&!directory&&visible.length}<small>{visible.length}</small>{/if}</h3>
      {#if !locked&&actions[kind]}<button class="add" onclick={menu}><Icon name="plus" size={14}/>Add linked note</button>{/if}
    </header>
    {#if linking&&!locked}<RelationForm {pageId} {relations} close={()=>linking=false}/>{/if}
    {#if local&&jump}
      {#key pageId}<LivingLocation context={local} {links} {open} {jump} />{/key}
    {:else if directory && compact}
      <div class="shortcuts">
        {#each shortcuts as s}
          <button onclick={()=>browse?.(s.key)}>
            <Icon name={icons[s.key]} size={14}/>{s.key}<strong>{s.count}</strong>
          </button>
        {/each}
      </div>
    {:else if directory}
      <LocationDirectory links={visible} {secondary} {initial}/>
    {:else}
    {#if !compact&&(visible.length>6||query)}<input class="input" type="search" placeholder="Filter connections…" bind:value={query}/>{/if}
    {#each groups.slice(0,compact&&!expanded?3:undefined) as [label,items] (label)}
      <div class="group">
        <div class="category">{label}{#if items.length>1} <small>{items.length}</small>{/if}</div>
        <div class="notes" class:history={label==='Session appearances'}>
          {#each items.slice(0,compact&&!expanded?3:undefined) as link (link.page.id)}
            {@const p=link.page}
            <button class="entry" title={p.title+' · '+link.reason} data-preview={p.id}
              onclick={e=>open(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
              <Icon name={app.typeById.get(p.type_id)?.icon??'file-text'} size={13}/>
              <span>{p.title}</span>
              {#if label==='Session appearances'}
                {@const d=parseDate(p.date)}
                {#if validDate(app.calendar,d)}<small>{fmtLong(app.calendar,d)}</small>{/if}
              {:else if label==='Relationships'}<small>{link.reason}</small>
              {:else if !compact}<small>{p.subtype||app.typeById.get(p.type_id)?.name}</small>{/if}
            </button>
          {/each}
          {#if compact&&!expanded&&items.length>3}
            <button onclick={()=>expanded=true}>+{items.length-3} more</button>
          {/if}
        </div>
      </div>
    {:else}
      {#if query}<small>No matches</small>{/if}
    {/each}
    {#if compact&&(groups.length>3||expanded)}
      <button class="more" onclick={()=>expanded=!expanded}>{expanded?'Show fewer':'Show all '+visible.length}</button>
    {/if}
    {/if}
  </section>
{/if}

<style>
  section{border:1px solid var(--line);background:var(--bg-raised);padding:14px;border-radius:var(--radius);font:13px var(--font-ui)}
  .compact{margin:0 0 18px;padding:0 0 8px;border-width:0 0 1px;border-radius:0;background:transparent}
  header,h3,button,.notes{display:flex;align-items:center;gap:6px;color:var(--accent)}
  header{justify-content:space-between;flex-wrap:wrap;padding:4px 0 6px}
  h3{font:600 18px var(--font-display);margin:0}
  .category{color:var(--ink-2);font-weight:600;padding:5px 0}
  .group{display:grid;grid-template-columns:minmax(116px,24%) minmax(0,1fr);gap:10px;margin-top:5px;align-items:start}
  .notes{min-width:0;flex-wrap:wrap;gap:4px 14px}
  .entry{max-width:100%;padding:5px 0;text-align:left}
  .entry span{overflow-wrap:anywhere}
  .entry :global(svg){flex:none}
  section:not(.compact) .entry,.history .entry{width:100%}
  .history .entry{border-left:2px solid var(--line-strong);padding-left:10px}
  .history small{color:var(--ink-2);text-align:right;flex:none;max-width:50%;overflow-wrap:anywhere}
  .category small{margin-left:5px}
  small{font:12px var(--font-ui);color:var(--ink-3);margin-left:auto}
  h3 small{margin-left:3px}
  button:hover{text-decoration:underline}
  .more{margin-top:8px}
  .shortcuts{display:flex;flex-wrap:wrap;gap:2px 20px;margin:2px 0}
  .shortcuts button{font:500 13px var(--font-ui);padding:5px 0;color:var(--ink-2)}
  .shortcuts button :global(svg),.shortcuts strong{color:var(--accent)}
  .shortcuts button:hover{color:var(--accent)}
  .shortcuts strong{font-variant-numeric:tabular-nums}
  @container(max-width:530px){.shortcuts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px 12px}}
  @container(max-width:430px){.group{grid-template-columns:100%;gap:0}}
</style>
