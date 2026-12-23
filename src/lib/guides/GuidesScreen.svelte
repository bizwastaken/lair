<script lang="ts">
  // The Wiki: pick notes about the world, tick what players may know, and save the result as a file for them.
  import {tick as tickNow,untrack} from 'svelte';
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {pickImage} from '../image';
  import {coverOf,leatherOf} from '../books';
  import {PLAIN_COVER} from '../coverDesign';
  import {showMenu} from '../contextmenu.svelte';
  import type {MapSummary} from '../types';
  import BookCover from '../components/BookCover.svelte';
  import Icon from '../components/Icon.svelte';
  import {ofTheWorld,typeKeys} from './world';
  import {FIRST_PARTS,LOOKS,readGuides,type Entry,type Guide,type Part} from './guide';
  import {buildGuide,partsFor,type Built} from './build';
  import {bookBody,bookPage,bookStyle} from './layout';

  let {id='',add=''}:{id?:string;add?:string}=$props();
  const newId=()=>Math.random().toString(36).slice(2,10);
  let guides=$state<Guide[]>(untrack(()=>readGuides($state.snapshot(app.settings.playerGuidesV1))));
  const guide=$derived(guides.find(g=>g.id===id));
  const pending=$derived(add?app.pageById.get(add):undefined);

  let timer:ReturnType<typeof setTimeout>|undefined;
  const store=()=>{clearTimeout(timer);timer=undefined;return app.setSetting('playerGuidesV1',$state.snapshot(guides))};
  // Typing saves once it pauses, and leaving the screen saves what is left.
  const save=()=>{clearTimeout(timer);timer=setTimeout(store,500)};
  $effect(()=>()=>{if(timer)void store()});

  const show=(g:string)=>app.go({name:'guides',id:g});
  function put(g:Guide,page:string){
    let entry=g.entries.find(e=>e.page===page);
    if(!entry){entry={id:newId(),page,parts:[...FIRST_PARTS]};g.entries.push(entry);save()}
    open=jump=entry.id;find='';
  }
  function choose(g:Guide){if(add)put(g,add);show(g.id)}
  function create(){
    guides.push({id:newId(),title:app.settings.name?app.settings.name+' Wiki':'Wiki',small:'',look:'sourcebook',picture:'',cover:true,entries:[],maps:[]});
    choose(guides.at(-1)!);save();
  }
  function remove(g:Guide){guides=guides.filter(x=>x!==g);void store();if(id===g.id)app.go({name:'guides'})}

  // ----- one guide -----
  let jump='';
  let open=$state(''),find=$state(''),maps=$state.raw<MapSummary[]>([]),parts=$state.raw<Part[]>([]);
  void api.listMaps().then(m=>maps=m.filter(x=>x.image));
  const noteOf=(e:Entry)=>e.page?app.pageById.get(e.page):undefined;
  const nameOf=(e:Entry)=>e.title||noteOf(e)?.title||(e.page?'Deleted note':'Untitled page');
  const keys=$derived(typeKeys(app.types));
  const found=$derived.by(()=>{
    const q=find.trim().toLowerCase(),inside=new Set(guide?.entries.map(e=>e.page));
    return q?app.pages.filter(p=>!inside.has(p.id)&&p.title.toLowerCase().includes(q)&&ofTheWorld(p,keys,app.pageById)).slice(0,8):[];
  });
  const opened=$derived(guide?.entries.find(e=>e.id===open));
  $effect(()=>{
    const page=opened?.page;void app.pages;
    if(!page){parts=[];return}
    let old=false;
    void app.readNote(page).then(p=>{if(!old)parts=p?partsFor(p):[]});
    return()=>{old=true};
  });
  const tick=(e:Entry,part:string)=>{e.parts=e.parts.includes(part)?e.parts.filter(x=>x!==part):[...e.parts,part];save()};
  const BOXES=[['lore','Lore'],['quote','Quote'],['rumour','Rumour'],['note','Note']];
  /** Puts an empty callout after the paragraph being written, ready to type in. */
  async function addBox(from:HTMLElement,e:Entry,kind:string,name:string){
    const area=from.closest('.inside')!.querySelector('textarea')!,words=e.words??'';
    const stop=words.indexOf('\n\n',area.selectionStart),at=stop<0?words.length:stop;
    const before=words.slice(0,at).trimEnd(),start=(before?before+'\n\n':'')+`> [!${kind}] ${name}\n> `;
    e.words=start+(words.slice(at).trim()?'\n\n'+words.slice(at).trimStart():'');save();
    await tickNow();area.focus();area.setSelectionRange(start.length,start.length);
  }
  const groups=$derived([
    {name:'About it',list:parts.filter(p=>['picture','kind','summary'].includes(p.kind))},
    {name:'Details',list:parts.filter(p=>p.kind==='fact')},
    {name:'Text and callouts',list:parts.filter(p=>p.kind==='section'||p.kind==='callout')},
  ].filter(g=>g.list.length));
  const start=(p:Part)=>p.kind==='picture'?'':p.empty?'Nothing for players here':p.text.replace(/!\[\[[^\]]*\]\]|!\[[^\]]*\]\([^)]*\)/g,'').replace(p.kind==='callout'?/^.*\n?/:/\[![\w-]+\][+-]?/g,'').replace(/[>#*_`[\]|]/g,' ').replace(/\s+/g,' ').trim().slice(0,110);

  // ----- preview -----
  let frame=$state<HTMLIFrameElement>(),ready=$state.raw<HTMLIFrameElement>(),built=$state.raw<Built>(),busy=$state(false),round=0;
  const blank=URL.createObjectURL(new Blob(['<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Wiki</title><style></style></head><body></body></html>'],{type:'text/html'}));
  $effect(()=>()=>URL.revokeObjectURL(blank));
  const wanted=$derived(guide?JSON.stringify({...guide,saved:0}):'');
  $effect(()=>{
    void wanted;void app.pages;
    const g=untrack(()=>guide&&$state.snapshot(guide));
    if(!g)return;
    const mine=++round;busy=true;
    const wait=setTimeout(async()=>{
      try{const b=await buildGuide(g as Guide);if(mine===round)built=b}
      catch{if(mine===round)app.notify('Could not put the wiki together.','error')}
      if(mine===round)busy=false;
    },350);
    return()=>clearTimeout(wait);
  });
  $effect(()=>{
    const doc=frame&&ready===frame?frame.contentDocument:null;
    if(!doc||!built)return;
    const style=bookStyle(built.book),tag=doc.querySelector('style')!;
    if(tag.textContent!==style)tag.textContent=style;
    doc.title=built.book.title;
    doc.body.innerHTML=bookBody(built.book);
    // A page just added is shown as soon as it is in there.
    const to=jump&&doc.getElementById('p-'+jump);
    if(to){jump='';to.scrollIntoView({behavior:'instant'})}
  });
  function loaded(){
    ready=frame;
    // A web address would replace the preview, and there is nothing to come back with.
    frame!.contentDocument!.addEventListener('click',e=>{
      const a=(e.target as Element).closest('a');
      if(a&&!a.getAttribute('href')?.startsWith('#'))e.preventDefault();
    });
  }
  function reveal(e:Entry){
    open=open===e.id?'':e.id;
    if(open)frame?.contentDocument?.getElementById('p-'+e.id)?.scrollIntoView();
  }

  // ----- for the players -----
  const count=$derived((guide?.entries.length??0)+(guide?.maps.length??0));
  async function fresh(){const b=await buildGuide($state.snapshot(guide!) as Guide);built=b;return b}
  async function saveFile(){
    if(!guide)return;
    const g=guide;
    try{
      const {book}=await fresh(),page=bookPage(book);
      if(!await api.exportGuide((g.title.replace(/[\\/:*?"<>|]/g,' ').replace(/\s+/g,' ').trim()||'Wiki')+'.html',page))return;
      g.saved=Date.now();save();
      app.notify(`Saved for your players (${(page.length/1048576).toFixed(1)} MB). It opens in any browser.`);
    }catch{app.notify('Could not save the wiki.','error')}
  }
  async function print(){
    try{
      await fresh();
      await new Promise(r=>setTimeout(r,120));
      const w=frame!.contentWindow!;
      await w.document.fonts.ready;
      w.focus();w.print();
    }catch{app.notify('Could not open the print window.','error')}
  }
  const changed=(e:Entry)=>!!guide?.saved&&(noteOf(e)?.updated??0)>guide.saved;
  async function choosePicture(){const p=await pickImage(1600);if(p&&guide){guide.picture=p;save()}}
</script>

{#if !guide}
  <div class="all fade-in">
    <header>
      <div><h1 class="display">Wiki</h1>
        <p class="muted">{pending?`Choose a wiki for ${pending.title}.`:'What your players know about the world, made from your notes. They only get what you tick.'}</p></div>
      <button class="btn primary" onclick={create}><Icon name="plus" size={14}/> New wiki</button>
    </header>
    <div class="shelf">
      {#each guides as g (g.id)}
        <button class="book" aria-label={'Open '+g.title} onclick={()=>choose(g)} oncontextmenu={e=>showMenu(e,[{label:'Open',icon:'book-open',run:()=>choose(g)},{sep:true},{label:'Delete wiki',icon:'trash-2',danger:true,confirm:true,run:()=>remove(g)}])}>
          <BookCover title={g.title||'Wiki'} kind="adventure" leather={leatherOf(app.settings,g.id)} picture={g.picture?app.asset(g.picture):coverOf(app.settings,app.settings.name??'',p=>app.asset(p))}
            design={{...PLAIN_COVER,small:g.small,showSmall:!!g.small.trim()}}/>
          <span>{g.entries.length+g.maps.length} {g.entries.length+g.maps.length===1?'page':'pages'}</span>
        </button>
      {/each}
    </div>
  </div>
{:else}
  <div class="one">
    <aside>
      <div class="top">
        <button class="btn icon ghost" title="All wikis" aria-label="All wikis" onclick={()=>app.go({name:'guides'})}><Icon name="arrow-left" size={16}/></button>
        <input class="input title" aria-label="Title" bind:value={guide.title} oninput={save}/>
      </div>
      <input class="input" aria-label="Small line" placeholder="Small line under the title" bind:value={guide.small} oninput={save}/>
      <div class="row">{#each LOOKS as l (l.id)}<button class="chip" class:on={guide.look===l.id} aria-pressed={guide.look===l.id} onclick={()=>{guide.look=l.id;save()}}>{l.name}</button>{/each}</div>
      <div class="row">
        <label class="check"><input type="checkbox" bind:checked={guide.cover} onchange={save}/> Cover</label>
        {#if guide.cover}<button class="btn small" onclick={choosePicture}>{guide.picture?'Change picture':'Choose picture'}</button>
          {#if guide.picture}<button class="btn small ghost" onclick={()=>{guide.picture='';save()}}>Remove</button>{/if}{/if}
      </div>

      <h2>Pages</h2>
      <div class="find">
        <input class="input" type="search" placeholder="Add a place, people, god..." aria-label="Add a note" bind:value={find} onkeydown={e=>{if(e.key==='Enter'&&found[0])put(guide,found[0].id)}}/>
        <button class="btn" title="A page written only for the wiki" onclick={()=>{const e:Entry={id:newId(),title:'New page',words:'',parts:[]};guide.entries.push(e);open=jump=e.id;save()}}><Icon name="feather" size={14}/> Write one</button>
      </div>
      {#if find.trim()}
        <div class="found">{#each found as p (p.id)}<button onclick={()=>put(guide,p.id)}><Icon name={app.typeById.get(p.type_id)?.icon??'file-text'} size={14}/><span>{p.title}</span><small>{app.typeById.get(p.type_id)?.name}</small></button>{:else}<p class="muted">No world note by that name. Rooms, dungeons, quests and session notes stay out.</p>{/each}</div>
      {/if}
      {#each guide.entries as e (e.id)}
        {@const note=noteOf(e)}
        <section class:open={open===e.id}>
          <button class="entry" aria-expanded={open===e.id} onclick={()=>reveal(e)}
            oncontextmenu={ev=>showMenu(ev,[...(note?[{label:'Open the note',icon:'file-text',run:()=>app.go({name:'page',id:note.id})}]:[]),{label:'Take out of the wiki',icon:'x',run:()=>{guide.entries=guide.entries.filter(x=>x.id!==e.id);save()}}])}>
            <Icon name={note?app.typeById.get(note.type_id)?.icon??'file-text':'feather'} size={14}/><span>{nameOf(e)}</span>
            {#if changed(e)}<small title="This note has been edited since you last saved the wiki">Edited</small>{/if}
            <Icon name={open===e.id?'chevron-down':'chevron-right'} size={13}/>
          </button>
          {#if open===e.id}
            <div class="inside">
              <label>{note?'Name players know':'Title'}<input class="input" placeholder={note?.title??''} value={e.title??''} oninput={ev=>{e.title=ev.currentTarget.value;save()}}/></label>
              <label>{note?'In your own words':'Text'}<textarea class="input" rows={note?3:9} placeholder={note?'What players know, if your note says too much':'Use [[ ]] to link a page of the wiki'} value={e.words??''} oninput={ev=>{e.words=ev.currentTarget.value;save()}}></textarea></label>
              <div class="row boxes"><span>Add a callout</span>{#each BOXES as [kind,name] (kind)}<button class="btn small" onclick={ev=>addBox(ev.currentTarget,e,kind,name)}>{name}</button>{/each}</div>
              {#each groups as g (g.name)}
                <h3>{g.name}</h3>
                {#each g.list as p (p.id)}
                  <label class="part" class:empty={p.empty} style:padding-left={g.name==='Text and callouts'?Math.max(0,p.level-2)*14+'px':undefined}>
                    <input type="checkbox" checked={e.parts.includes(p.id)||(!!p.inside&&e.parts.includes(p.inside))} disabled={!!p.inside&&e.parts.includes(p.inside)} onchange={()=>tick(e,p.id)}/><span><b>{p.name}</b>{#if start(p)}<small>{start(p)}</small>{/if}</span>
                  </label>
                {/each}
              {/each}
              <div class="row">
                {#if note}<button class="btn small" onclick={()=>{e.parts=parts.map(p=>p.id);save()}}>Tick all</button><button class="btn small" onclick={()=>{e.parts=[];save()}}>Clear</button>{/if}
                <button class="btn small ghost" onclick={()=>{guide.entries=guide.entries.filter(x=>x.id!==e.id);save()}}>Take out</button>
              </div>
            </div>
          {/if}
        </section>
      {/each}
      {#if maps.length}
        <h2>Maps</h2>
        <p class="muted">Players get what the TV would show, without secret pins, routes or fog.</p>
        {#each maps as m (m.id)}<label class="part"><input type="checkbox" checked={guide.maps.includes(m.id)} onchange={()=>{guide.maps=guide.maps.includes(m.id)?guide.maps.filter(x=>x!==m.id):[...guide.maps,m.id];save()}}/><span><b>{m.name}</b></span></label>{/each}
      {/if}
    </aside>
    <div class="view">
      <div class="bar">
        <span class="muted">{busy?'Updating':count?'Exactly what players get':'Add a note to begin'}</span>
        <button class="btn" disabled={!count} onclick={print} title="Print, or choose Save as PDF as the printer">Print or PDF</button>
        <button class="btn primary" disabled={!count} onclick={saveFile} title="One file that opens in any browser">Save for players</button>
      </div>
      {#if built?.given.length}<p class="warn" role="status"><b>Still named in the text:</b> {built.given.join(', ')}. You gave {built.given.length===1?'this note':'these notes'} another name for players.</p>{/if}
      <iframe bind:this={frame} title="Preview for players" src={blank} onload={loaded}></iframe>
    </div>
  </div>
{/if}

<style>
  .all{max-width:1180px;margin:0 auto;padding:40px 40px 60px}
  header{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:26px}
  h1{font-size:40px;margin:0}header p{margin:4px 0 0}
  .shelf{display:flex;flex-wrap:wrap;gap:30px 34px}
  .book{display:flex;flex-direction:column;align-items:center;gap:10px;font-size:12.5px;color:var(--ink-2)}
  .book :global(.book){transition:transform .16s}.book:hover :global(.book){transform:translateY(-5px)}
  .one{display:grid;grid-template-columns:minmax(290px,370px) minmax(0,1fr);height:100%;min-height:0}
  aside{overflow:auto;padding:16px 16px 40px;border-right:1px solid var(--line);display:flex;flex-direction:column;gap:8px}
  aside > *{flex:none}
  .top{display:flex;gap:6px;align-items:center}.title{flex:1;min-width:0;font:600 18px/1.3 var(--font-display)}
  .row{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
  .check{display:flex;align-items:center;gap:7px;font-size:13px;margin-right:6px}
  h2{margin:14px 0 0;font:600 19px/1.3 var(--font-display);color:var(--ink)}
  h3{margin:12px 0 2px;font-size:12px;font-weight:600;color:var(--ink-2)}
  aside p{margin:0;font-size:12.5px}
  .find{display:flex;gap:6px}.find input{flex:1;min-width:0}.find .btn{flex:none}
  .found{border:1px solid var(--line);background:var(--bg-raised);border-radius:var(--radius-sm)}
  .found button,.entry{display:flex;align-items:center;gap:9px;width:100%;padding:8px 10px;text-align:left;font-size:13.5px;color:var(--ink)}
  .found button:hover,.entry:hover{background:var(--accent-soft)}.found p{padding:8px 10px}
  .found span,.entry span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .found small,.entry small{flex:none;color:var(--ink-2);font-size:11.5px}
  section{border:1px solid var(--line);border-radius:var(--radius-sm)}section.open{border-color:var(--accent)}
  .inside{padding:4px 12px 12px;display:flex;flex-direction:column;gap:6px;border-top:1px solid var(--line)}
  .inside > label:not(.part){display:flex;flex-direction:column;gap:4px;margin-top:6px;font-size:12.5px;color:var(--ink-2)}
  .boxes span{font-size:12.5px;color:var(--ink-2);margin-right:2px}
  textarea{resize:vertical;font:14px/1.5 var(--note-font,inherit)}
  .part{display:flex;gap:9px;align-items:flex-start;padding:3px 0;font-size:13px;color:var(--ink);cursor:pointer}
  .part input{flex:none;margin-top:3px}.part span{min-width:0}.part b{font-weight:500}
  .part small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink-2);font-size:12px}.empty{opacity:.6}
  .view{display:flex;flex-direction:column;min-width:0;min-height:0}
  .bar{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line)}.bar span{flex:1;font-size:12.5px}
  .warn{margin:0;padding:9px 14px;font-size:13px;color:var(--danger);border-bottom:1px solid var(--line)}
  iframe{flex:1;width:100%;min-height:0;border:0}
</style>
