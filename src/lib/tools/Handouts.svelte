<script lang="ts">
  import {tick} from 'svelte';
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {cardTypeIds} from '../seed';
  import {toolkit} from '../toolkit.svelte';
  import {askName} from '../naming.svelte';
  import {tv} from '../../modules/vtt/tv.svelte';
  import {movable} from '../floating.svelte';
  import Icon from '../components/Icon.svelte';
  import {readSheet,writeSheet,paintSheet,paper,styles,seals,fonts,ages,ink,shareable,type Sheet} from './handoutPaper';

  let query=$state(''),selected=$state(''),issue=$state(''),busy=$state(false);
  let canvas=$state<HTMLCanvasElement>(),dialog:HTMLDialogElement;
  let preview=$state<Sheet>(),draft=$state<Sheet>();
  let filing=$state('Handout');
  let editing=$state(''),name=$state(''),original=$state(''),suffix=$state('');
  const pages=$derived(app.pages.filter(p=>p.handout));
  const matches=$derived(pages.filter(p=>p.title.toLowerCase().includes(query.trim().toLowerCase())));
  const active=$derived(matches.find(p=>p.id===selected)??matches[0]);
  $effect(()=>{
    if(toolkit.handout){
      selected=toolkit.handout;query='';toolkit.handout=undefined;
    }
  });
  $effect(()=>{
    const id=active?.id;
    void active?.updated;
    let current=true;
    preview=undefined;issue='';
    if(id)app.readNote(id).then(p=>{
      if(!current||!p)return;
      const result=readSheet(p.body,p.props._handout);
      if(result)preview=result.sheet;
      else issue='Open the note to check its handout block.';
    }).catch(()=>{if(current)issue='Could not read this handout.'});
    return ()=>{current=false};
  });
  function display(node:HTMLCanvasElement,get:()=>Sheet){$effect(()=>paintSheet(node,get()))}
  async function create(){
    const title=await askName({kind:'handout',note:true,icon:'scroll-text'});
    if(!title)return;
    editing='';filing='Handout';original='';suffix='';name=title;issue='';
    draft={...paper(null),title,subtitle:'',text:'',signed:''};
    await tick();dialog.showModal();
  }
  async function edit(){
    if(!active)return;
    const p=await app.readNote(active.id);
    if(!p)return;
    const result=readSheet(p.body,p.props._handout);
    if(!result)return;
    editing=p.id;filing=p.subtype;original=p.body;suffix=result.tail;name=p.title;issue='';
    draft=result.sheet;
    await tick();dialog.showModal();
  }
  async function save(){
    if(!draft?.title.trim()||busy)return;
    const data=$state.snapshot(draft),body=writeSheet(data,suffix);
    busy=true;issue='';
    try{
      const props={_handout:paper(data)};
      if(editing){
        await app.editNote(editing,p=>{
          if(p.body!==original)throw Error('This note changed while you were editing. Reopen it to see the latest text.');
          p.body=body;p.subtype=filing;Object.assign(p.props,props);
        });
        if(app.hasDraft(editing))throw Error('The handout could not be saved. Check the campaign folder.');
        selected=editing;
      }else{
        const type_id=cardTypeIds(app.types).get('lore')??'lore';
        const p=await app.savePage({title:name,type_id,subtype:filing,body,props});
        selected=p.id;
      }
      query='';dialog.close();draft=undefined;
    }catch(e){issue=e instanceof Error?e.message:'Could not save the handout.'}
    finally{busy=false}
  }
  async function output(action:'copy'|'save'|'show'){
    if(!canvas||!active||!preview||!shareable(preview))return;
    const title=active.title,source=canvas;
    try{
      if(action==='show'){tv.push({kind:'picture',src:canvas.toDataURL(),title:''});return}
      const png=new Promise<Blob>((done,fail)=>source.toBlob(b=>b?done(b):fail(),'image/png'));
      if(action==='copy'){
        await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
        app.notify('Handout copied as a picture.');
      }else if(api.backend==='sqlite'){
        const path=await api.addPicture(title+'.png',await png);
        app.notify('Saved in the campaign folder · '+path);
      }else{
        const a=document.createElement('a');a.download=title+'.png';a.href=canvas.toDataURL();a.click();
      }
    }catch{app.notify('Could not share the picture. Check access and try again.','error')}
  }
</script>

<div class="library">
  <nav>
    <button class="btn primary" onclick={create}><Icon name="plus" size={15}/>New handout</button>
    <input type="search" class="input" placeholder="Search handouts…" aria-label="Search handouts" bind:value={query}/>
    {#each matches as p (p.id)}
      <button class="row" class:on={active?.id===p.id} onclick={()=>selected=p.id}><Icon name="scroll-text" size={15}/>{p.title}</button>
    {/each}
  </nav>
  <section>
    {#if active}
      <div class="actions">
        {#if preview}<button class="btn primary" onclick={edit}><Icon name="pencil" size={14}/>Edit handout</button>{/if}
        <button class="btn" onclick={()=>app.openPage(active!.id)}>Open note</button>
        {#if preview&&shareable(preview)}
          <button class="btn" onclick={()=>output('copy')}>Copy picture</button>
          <button class="btn" onclick={()=>output('save')}>Save PNG</button>
          {#if app.moduleOn('vtt')}<button class="btn" onclick={()=>output('show')}><Icon name="monitor" size={15}/>Show players</button>{/if}
        {:else if preview}<span>Private · DM only</span>{/if}
      </div>
      {#if preview}<canvas bind:this={canvas} use:display={()=>preview!} aria-label={preview.title}></canvas>{/if}
    {:else}<p>{query?'No matching handouts.':'Create a handout to share a letter, menu or notice with your players.'}</p>{/if}
    {#if issue&&!draft}<p role="alert">{issue}</p>{/if}
  </section>
</div>

<dialog use:movable bind:this={dialog} aria-label="Handout editor" onkeydown={e=>e.stopPropagation()} oncancel={e=>{e.preventDefault();if(!busy)dialog.close()}} onclose={()=>{draft=undefined;issue=''}}>
  {#if draft}
    <header><h2>{name}</h2><button class="btn" disabled={busy} onclick={()=>dialog.close()}>Cancel</button>
      <button class="btn primary" disabled={busy||!draft.title.trim()} onclick={save}>Save handout</button></header>
    <div class="maker">
      <section class="controls">
        <div class="pair">
          <label>Style<select class="input" bind:value={draft.style}>{#each styles as s}<option>{s}</option>{/each}</select></label>
          <label>Paper<select class="input" bind:value={draft.age}>{#each ages as a}<option>{a}</option>{/each}</select></label>
        </div>
        <label>File under<select class="input" bind:value={filing}>
          <option value="Handout">Handouts only</option>
          <option value="Literature">Handouts and Literature</option>
          <option value="Government">Handouts and Government</option>
          {#if !['Handout','Literature','Government'].includes(filing)}<option value={filing}>{filing || 'Unsorted'}</option>{/if}
        </select></label>
        <label>Heading<input class="input" bind:value={draft.title}/></label>
        {#if draft.style==='Menu'||draft.subtitle}<label>Subtitle<input class="input" bind:value={draft.subtitle}/></label>{/if}
        <label>Text<textarea class="input" rows="10" bind:value={draft.text} placeholder={draft.style==='Menu'?'Use Item | Price for each row.':'Write the handout here…'}></textarea></label>
        <label>Signed by<input class="input" bind:value={draft.signed}/></label>
        <div class="pair">
          <label>Typeface<select class="input" bind:value={draft.font}>{#each Object.keys(fonts) as f}<option>{f}</option>{/each}</select></label>
          <label>Ink<select class="input" bind:value={draft.ink}>{#each Object.keys(ink) as i}<option>{i}</option>{/each}</select></label>
          <label>Wax seal<select class="input" bind:value={draft.seal}>{#each Object.keys(seals) as s}<option>{s}</option>{/each}</select></label>
          <label class="tick"><input type="checkbox" bind:checked={draft.folds}/>Fold marks</label>
        </div>
        <label class="tick"><input type="checkbox" bind:checked={draft.private}/>Private · DM only</label>
        {#if issue}<p role="alert">{issue}</p>{/if}
      </section>
      <section class="paper"><canvas use:display={()=>draft!} aria-label="Handout preview"></canvas></section>
    </div>
  {/if}
</dialog>

<style>
  .library,.maker{display:grid;grid-template-columns:minmax(180px,24%) 1fr;gap:20px;max-width:1250px;margin:auto}
  nav,.controls{display:flex;flex-direction:column;gap:8px}
  nav{padding-right:15px;border-right:1px solid var(--line)}
  section,label{min-width:0}
  .row,.actions,header,.tick{display:flex;align-items:center;gap:8px}
  .row{padding:10px;text-align:left;overflow-wrap:anywhere;border-left:3px solid transparent}
  .row :global(svg){flex:none;color:var(--accent)}
  .row:hover,.row.on{background:var(--bg-input)}
  .row.on{border-color:var(--accent)}
  .actions{flex-wrap:wrap;justify-content:center;margin-bottom:18px}
  canvas{display:block;margin:auto;width:min(100%,600px);height:auto;box-shadow:var(--paper-shadow)}
  dialog{padding:0;width:min(1090px,96vw);max-height:94vh;margin:auto;background:var(--bg-note);color:var(--ink);border:1px solid var(--line-strong);border-radius:var(--radius)}
  dialog::backdrop{background:color-mix(in srgb,black 55%,transparent)}
  header{padding:14px 18px;border-bottom:1px solid var(--line)}
  h2{margin:0 auto 0 0;font:600 22px var(--font-display);overflow-wrap:anywhere}
  .maker{grid-template-columns:minmax(290px,38%) 1fr;gap:0}
  .controls,.paper{padding:18px;overflow:auto;max-height:calc(94vh - 76px)}
  .paper{background:var(--bg-input)}
  .pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  label{font:500 13px var(--font-ui)}
  label .input{width:100%;margin-top:5px}
  textarea.input{height:auto;min-height:140px;resize:vertical;line-height:1.45}
  .tick{align-self:center;padding-top:12px}
  .controls>.tick{align-self:flex-start}
  @container(max-width:600px){.library{grid-template-columns:1fr}nav{max-height:220px;overflow:auto}}
  @media(max-width:680px){.maker{grid-template-columns:1fr}.controls,.paper{max-height:none}}
</style>
