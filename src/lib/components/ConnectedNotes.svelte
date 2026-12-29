<script lang="ts">
  import {app} from '../store.svelte';
  import LivingLocation from './LivingLocation.svelte';
  import type {LocalContext} from '../livingLocation';
  import LocationDirectory from './LocationDirectory.svelte';
  import {needsDirectory,type NoteLink} from '../connections';
  import {showMenu,pageMenu} from '../contextmenu.svelte';
  import RelationForm from './RelationForm.svelte';
  import type {Relation} from '../types';
  import {fmtLong,absDay,parseDate,validDate} from '../calendar';
  import Icon from './Icon.svelte';

  let {locked=false,pageId,relations,links,kind,create,secondary,local,jump}:{
    local?:LocalContext;
    jump?:(offset:number)=>void; // Open a rumour at its source line.
    pageId:string;
    relations:Relation[];
    links:NoteLink[];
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
      ['New local thread','quest','Side','location'],
      ['New event','event','','location']
    ],
    faction:[['New member','character','NPC','faction'],['New territory','location','Region','faction']],
    character:[['New possession','item','','owner'],['New thread','quest','Side','giver']],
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
  let query=$state('');
  const directory=$derived(kind==='location'&&needsDirectory(links));
  const groups=$derived.by(()=>{
    const grouped=new Map<string,NoteLink[]>();
    for(const link of links){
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

{#if local||links.length||linking||!locked&&actions[kind]}
  <section aria-label="Connected notes">
    <header>
      <h3><Icon name="network" size={16}/>{local||directory?'Local directory':'Connected notes'}{#if !local&&!directory&&links.length}<small>{links.length}</small>{/if}</h3>
      {#if !locked&&actions[kind]}<button class="add" onclick={menu}><Icon name="plus" size={14}/>Add linked note</button>{/if}
    </header>
    {#if linking&&!locked}<RelationForm {pageId} {relations} close={()=>linking=false}/>{/if}
    {#if local&&jump}
      {#key pageId}<LivingLocation context={local} {links} {open} {jump} />{/key}
    {/if}
    {#if directory}
      <LocationDirectory {links} {secondary}/>
    {:else}
    {#if links.length>6||query}<input class="input" type="search" placeholder="Filter connections…" bind:value={query}/>{/if}
    {#each groups as [label,items] (label)}
      <div class="group">
        <div class="category">{label}{#if items.length>1} <small>{items.length}</small>{/if}</div>
        <div class="notes" class:history={label==='Session appearances'}>
          {#each items as link (link.page.id)}
            {@const p=link.page}
            <button class="entry" title={p.title+' · '+link.reason} data-preview={p.id}
              onclick={e=>open(p.id,e)} oncontextmenu={e=>showMenu(e,pageMenu(p.id))}>
              <Icon name={app.typeById.get(p.type_id)?.icon??'file-text'} size={13}/>
              <span>{p.title}</span>
              {#if label==='Session appearances'}
                {@const d=parseDate(p.date)}
                {#if validDate(app.calendar,d)}<small>{fmtLong(app.calendar,d)}</small>{/if}
              {:else if label==='Relationships'}<small>{link.reason}</small>
              {:else}<small>{p.subtype||app.typeById.get(p.type_id)?.name}</small>{/if}
            </button>
          {/each}
        </div>
      </div>
    {:else}
      {#if query}<small>No matches</small>{/if}
    {/each}
    {/if}
  </section>
{/if}

<style>
  section{border:1px solid var(--line);background:var(--bg-raised);padding:14px;border-radius:var(--radius);font:13px var(--font-ui)}
  header,h3,button,.notes{display:flex;align-items:center;gap:6px;color:var(--accent)}
  header{justify-content:space-between;flex-wrap:wrap;padding:4px 0 6px}
  h3{font:600 18px var(--font-display);margin:0}
  .category{color:var(--ink-2);font-weight:600;padding:5px 0}
  .group{display:grid;grid-template-columns:minmax(116px,24%) minmax(0,1fr);gap:10px;margin-top:5px;align-items:start}
  .notes{min-width:0;flex-wrap:wrap;gap:4px 14px}
  .entry{width:100%;padding:5px 0;text-align:left}
  .entry span{overflow-wrap:anywhere}
  .entry :global(svg){flex:none}
  .history .entry{border-left:2px solid var(--line-strong);padding-left:10px}
  .history small{color:var(--ink-2);text-align:right;flex:none;max-width:50%;overflow-wrap:anywhere}
  .category small{margin-left:5px}
  small{font:12px var(--font-ui);color:var(--ink-3);margin-left:auto}
  h3 small{margin-left:3px}
  button:hover{text-decoration:underline}
  @container(max-width:430px){.group{grid-template-columns:100%;gap:0}}
</style>
