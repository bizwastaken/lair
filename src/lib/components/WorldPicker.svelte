<script lang="ts">
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {coverOf,kindOf,kindName,leatherOf,titleOf,safeFolder,type Book,type CampaignAction} from '../books';
  import {coverDesign} from '../coverDesign';
  import {showMenu} from '../contextmenu.svelte';
  import BookCover from './BookCover.svelte';
  import Icon from './Icon.svelte';
  import Onboarding from './Onboarding.svelte';

  let books=$state.raw<Book[]>([]);
  let loaded=$state(false),busy=$state(false),making=$state(false),deleted=$state(false);
  let selected=$state(''),error=$state(''),query=$state(''),name=$state('');
  let action=$state<CampaignAction|'forget'>();
  let dialog=$state<HTMLDialogElement>();
  const library=$derived(books.filter(b=>!!b.deleted===deleted));
  const visible=$derived(library.filter(b=>titleOf(b).toLowerCase().includes(query.trim().toLowerCase())));
  const current=$derived(visible.find(b=>b.folder===selected)??visible[0]);
  const picture=(b:Book)=>coverOf(b.settings,titleOf(b),rel=>api.assetUrl(b.folder,rel));

  async function load(){
    try{books=await api.shelf()}
    catch{books=app.device.recent.map(folder=>({folder,found:true,settings:{}}))}
    loaded=true;
  }
  void load();

  async function open(folder:string,cover=false){
    if(busy)return;
    error='';busy=true;
    try{
      await app.openWorld(folder);
      if(cover)app.go({name:'settings',tab:'campaign'});
    }catch(e){error=String(e);await load()}
    finally{busy=false}
  }
  async function find(){
    const folder=await api.pickFolder('Choose a folder containing world.lair');
    if(folder)await open(folder);
  }
  function viewDeleted(show:boolean){
    deleted=show;query='';selected='';error='';
  }
  function ask(b:Book,which:NonNullable<typeof action>){
    if(busy)return;
    selected=b.folder;action=which;name=titleOf(b);error='';
    dialog?.showModal();
    requestAnimationFrame(()=>dialog?.querySelector('input')?.select());
  }
  async function confirm(){
    const book=current;
    if(!book||!action||busy)return;
    busy=true;error='';
    try{
      if(action==='forget')app.device=await api.forgetWorld(book.folder);
      else selected=await app.changeCampaign(book.folder,action,name);
      if(action==='restore')deleted=false;
      query='';
      await load();
      dialog?.close();
    }catch(e){error=String(e)}
    finally{busy=false}
  }
  function menu(e:MouseEvent,b:Book){
    selected=b.folder;
    showMenu(e,[
      {head:titleOf(b),icon:'book-open'},
      ...(b.deleted?[{label:'Restore',icon:'rotate-ccw',disabled:!b.found,run:()=>ask(b,'restore')}]:[
        {label:'Open',icon:'book-open',disabled:!b.found,run:()=>open(b.folder)},
        {label:'Rename',icon:'pencil',disabled:!b.found,run:()=>ask(b,'rename')},
        {label:'Edit cover',icon:'image',disabled:!b.found,run:()=>open(b.folder,true)},
        {label:'Delete campaign',icon:'trash-2',disabled:!b.found,run:()=>ask(b,'delete')}
      ]),
      {sep:true},
      {label:'Remove from library',hint:'Keeps the files',icon:'x',run:()=>ask(b,'forget')}
    ]);
  }
</script>

{#if making}
  <Onboarding cancel={()=>making=false}/>
{:else}
<div class="room">
  <div class="library">
    <header>
      <div class="brand"><img src="/wayfarer-logo.png" alt="" width="38" height="38"/> Gamemaster</div>
      <div class="actions">
        <button class="btn" disabled={busy} onclick={find}><Icon name="folder-open" size={16}/> Open folder</button>
        <button class="btn primary" disabled={busy} onclick={()=>making=true}><Icon name="plus" size={16}/> New campaign</button>
      </div>
    </header>
    {#if error&&!action}<p class="error" role="alert">{error}</p>{/if}
    <div class="workspace">
      <section class="list">
        <div class="list-title">
          <h1>{deleted?'Deleted':'Campaigns'}</h1>
          {#if deleted||books.some(b=>b.deleted)}
            <button class="btn small ghost" onclick={()=>viewDeleted(!deleted)}><Icon name={deleted?'library':'trash-2'} size={15}/>{deleted?'Library':'Deleted'}</button>
          {/if}
        </div>
        {#if library.length>5}<input class="input" type="search" bind:value={query} aria-label="Search campaigns" placeholder="Search campaigns…"/>{/if}
        <div class="choices">
          {#each visible as b (b.folder)}
            <button class="choice" aria-pressed={current===b} onclick={()=>{selected=b.folder;error=''}} ondblclick={()=>{if(b.found&&!deleted)open(b.folder)}} oncontextmenu={e=>menu(e,b)}>
              <img src={picture(b)} alt="" style:object-position={(coverDesign(b.settings.coverText).px)+'% center'}/>
              <span><strong>{titleOf(b)}</strong><small>{b.found?kindName(kindOf(b.settings)):'Folder unavailable'}</small></span>
            </button>
          {:else}
            {#if loaded}<p>{query?'No matching campaigns.':deleted?'No deleted campaigns.':'Create a campaign or open an existing folder.'}</p>{/if}
          {/each}
        </div>
      </section>
      {#if current}
        {@const book=current}
        {@const title=titleOf(book)}
        <section class="detail">
          <div class="stage">
            <img class="scene" alt="" src={picture(book)}/>
            <BookCover {title} kind={kindOf(book.settings)} leather={leatherOf(book.settings,title)} picture={picture(book)} design={coverDesign(book.settings.coverText)} scale={1.6}/>
          </div>
          <div class="info">
            <div class="kind">{kindName(kindOf(book.settings))}</div>
            <h2>{title}</h2>
            <p class="path">{book.folder}</p>
            {#if !book.found}<p>Reconnect the drive or open the folder in its new location.</p>{/if}
            <div class="actions">
              {#if deleted}
                <button class="btn primary" disabled={!book.found||busy} onclick={()=>ask(book,'restore')}><Icon name="rotate-ccw"/> Restore campaign</button>
              {:else if book.found}
                <button class="btn primary" disabled={busy} onclick={()=>open(book.folder)}><Icon name="book-open"/> Open campaign</button>
                <button class="btn" disabled={busy} onclick={()=>ask(book,'rename')}><Icon name="pencil" size={14}/> Rename</button>
                <button class="btn" disabled={busy} onclick={()=>open(book.folder,true)}><Icon name="image" size={15}/> Edit cover</button>
              {/if}
              {#if !deleted&&book.found}
                <button class="btn ghost danger" disabled={busy} onclick={()=>ask(book,'delete')}><Icon name="trash-2" size={15}/> Delete</button>
              {:else}
                <button class="btn ghost" disabled={busy} onclick={()=>ask(book,'forget')}>Remove from library</button>
              {/if}
            </div>
          </div>
        </section>
      {:else}
        <div class="empty">
          <img class="scene" alt="" src="/art/sierra.jpg"/>
          {#if loaded}
            <h2>{query?'No results':deleted?'Deleted campaigns':'Your campaign library'}</h2>
            {#if query}<button class="btn primary" onclick={()=>query=''}>Clear search</button>
            {:else if deleted}<button class="btn" onclick={()=>viewDeleted(false)}>Back to campaigns</button>
            {:else}<button class="btn primary" onclick={()=>making=true}>Create your first campaign</button>{/if}
          {/if}
        </div>
      {/if}
    </div>
  </div>
</div>
<dialog bind:this={dialog} aria-labelledby="campaign-action" onclose={()=>{action=undefined;error=''}} oncancel={e=>{if(busy)e.preventDefault()}}>
  {#if current&&action}
    <form onsubmit={e=>{e.preventDefault();void confirm()}}>
      <h2 id="campaign-action">{{rename:'Rename campaign',delete:'Delete campaign?',restore:'Restore campaign?',forget:'Remove from library?'}[action]}</h2>
      {#if action==='rename'}
        <input class="input" aria-label="Campaign name" bind:value={name} maxlength="60" required/>
        <p>The campaign folder will be renamed to <strong>{safeFolder(name)}</strong>.</p>
      {:else}
        <p><strong>{titleOf(current)}</strong></p>
        <p>{action==='delete'?'The campaign folder and all its contents will move to Deleted campaigns. You can restore it from Deleted in this library.':action==='restore'?'The campaign will return to its original folder and appear in the library.':'The files will stay in place. Use Open folder to add the campaign again.'}</p>
      {/if}
      <p class="path">{current.folder}</p>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <div class="actions">
        <button class="btn" type="button" disabled={busy} onclick={()=>dialog?.close()}>Cancel</button>
        <button class="btn primary" class:remove={action==='delete'} disabled={busy||!name.trim()}>{{rename:'Rename',delete:'Delete campaign',restore:'Restore',forget:'Remove'}[action]}</button>
      </div>
    </form>
  {/if}
</dialog>
{/if}

<style>
  .room{position:relative;z-index:1;height:100%;overflow:auto;padding:clamp(16px,3vh,40px) clamp(16px,2.6vw,64px);background:var(--bg-note)}
  .library{min-height:100%;display:flex;flex-direction:column;gap:clamp(14px,2.6vh,32px)}
  header,.list-title,.actions,.brand,.choice{display:flex;align-items:center;gap:10px}
  header,.list-title{justify-content:space-between;flex-wrap:wrap}
  header .btn,.info .btn{min-height:clamp(34px,4.2vh,44px);padding-inline:clamp(12px,1.1vw,20px)}
  .actions{flex-wrap:wrap}
  .brand,h1,h2,.choice strong{font:600 26px/1.16 var(--font-display);color:var(--ink)}
  .brand,h1{font-size:clamp(26px,2vw,36px)}
  .workspace{flex:1;display:grid;grid-template-columns:clamp(286px,32%,580px) minmax(0,1fr);background:var(--bg-raised);border:1px solid var(--line-strong);box-shadow:var(--shadow)}
  .list{display:flex;flex-direction:column;gap:16px;padding:clamp(18px,2.6vh,36px) clamp(14px,1.4vw,30px);border-right:1px solid var(--line-strong);min-width:0}
  .list-title{padding:0 6px 14px;border-bottom:1px solid var(--line-strong)}
  h1,h2,p{margin:0}
  /* Let the preview set the row height, regardless of the number of campaigns. */
  .choices{flex:1;contain:size;min-height:120px;overflow:auto;display:grid;align-content:start;gap:8px}
  .choice{text-align:left;padding:12px;gap:16px;border:1px solid transparent;width:100%;min-width:0}
  .choice img{object-fit:cover;flex:none;width:clamp(52px,min(5.2vw,8.6vh),108px);aspect-ratio: .71;border:1px solid var(--line)}
  .choice strong{font-size:clamp(19px,1.48vw,25px);overflow-wrap:anywhere}
  .choice small{display:block;font-size:14px;color:var(--ink-2);margin-top:5px}
  .choice:hover{background:var(--bg-input)}
  .choice[aria-pressed=true]{background:var(--accent-soft);border-color:var(--line-strong);box-shadow:inset 3px 0 var(--accent)}
  .detail{display:flex;flex-direction:column;min-width:0}
  .stage,.empty{position:relative;isolation:isolate;overflow:hidden;display:grid;place-items:center;background:var(--binding);flex:1}
  .stage{container-type:size;min-height:190px}
  .scene{position:absolute;inset:0;z-index:-1;width:100%;height:100%;object-fit:cover;opacity:.4;filter:blur(8px);transform:scale(1.07)}
  .stage :global(.book){--w:min(60cqh,72cqw);box-shadow:var(--shadow)}
  .empty{padding:24px;min-height:320px;text-align:center;align-content:center;gap:24px}
  .empty h2{color:var(--on-art)}
  .info{padding:clamp(18px,2.8vh,36px) clamp(22px,2.4vw,50px);overflow-wrap:anywhere}
  .info h2,.empty h2{font-size:clamp(30px,2.6vw,52px)}
  .kind{font:650 11px var(--font-ui);text-transform:uppercase;letter-spacing:.12em;color:var(--accent);margin-bottom:6px}
  p{color:var(--ink-2);line-height:1.5}
  .path{font-size:14px;overflow-wrap:anywhere;margin-top:6px}
  .info .actions{margin-top:clamp(16px,2.4vh,28px)}
  .danger{color:var(--danger);margin-left:auto}
  dialog{background:var(--bg-note);color:var(--ink);padding:26px;width:min(430px,92vw);border:1px solid var(--line-strong);box-shadow:var(--shadow)}
  dialog::backdrop{background:color-mix(in srgb,var(--binding) 65%,transparent)}
  form{display:grid;gap:14px;overflow-wrap:anywhere}
  form .actions{justify-content:flex-end;margin-top:8px}
  .error{color:var(--danger)}
  .btn.primary.remove{background:var(--danger);color:var(--on-art)}
  @media(max-width:1100px),(max-height:680px){
    .room{padding:14px 18px}
    .library{gap:14px}
    .info{padding:16px 18px}
    .info .actions{margin-top:14px;gap:6px}
    .info .btn{padding-inline:10px}
    .choice{padding:8px;gap:12px}
  }
  @media(max-width:790px){
    .room{padding:16px}
    .workspace{grid-template-columns:100%;grid-template-rows:auto 1fr}
    .list{border-right:none;border-bottom:1px solid var(--line-strong);padding:14px}
    .choices{flex:none;contain:none;min-height:0;max-height:160px;grid-template-columns:repeat(auto-fit,minmax(min(235px,100%),1fr))}
    .choice img{width:36px}
    .stage{min-height:220px}
    .stage :global(.book){--s:1!important}
    .info{padding:20px}
  }
</style>
