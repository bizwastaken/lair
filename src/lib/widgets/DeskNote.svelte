<script lang="ts">
  // A note pinned to the Dashboard. It is the note itself: what you write here is saved in it.
  import {onDestroy,untrack} from 'svelte';
  import {app} from '../store.svelte';
  import { beforeClosing } from '../unsaved';
  import {render} from '../markdown';
  import {linkTitle} from '../links';
  import {pageMenu,showMenu} from '../contextmenu.svelte';
  import LiveEditor from '../editor/LiveEditor.svelte';
  import LinkInput from '../components/LinkInput.svelte';
  import Icon from '../components/Icon.svelte';
  import type {Placed} from '../deskLayout';
  let {item,change}:{item:Placed;change:(c:Partial<Placed>)=>void}=$props();
  const page=$derived(item.page?app.pageById.get(item.page):undefined);
  let picked=$state('');
  let text=$state('');
  /** The body as it was last read or saved. If the note no longer matches it, somebody else changed it. */
  let base='';
  let loaded=$state(''),clash=$state(false);
  let timer:ReturnType<typeof setTimeout>|undefined;

  async function load(id:string){
    const p=await app.readNote(id);
    if(!p||id!==item.page||timer)return;
    base=text=p.body;clash=false;loaded=id;
  }
  $effect(()=>{
    const id=page?.id;
    void page?.updated;
    if(id)untrack(()=>{if(!clash||loaded!==id)void load(id).catch(()=>app.notify('Could not open the pinned note.','error'))});
  });
  function typed(){
    clearTimeout(timer);
    if(!clash)timer=setTimeout(()=>void save(),700);
  }
  async function save(){
    clearTimeout(timer);timer=undefined;
    const id=loaded,next=text;
    if(!id||clash||next===base)return;
    let moved=false;
    try{
      await app.editNote(id,p=>{if(p.body===base)p.body=next;else moved=true});
      if(moved)clash=true;else base=next;
    }catch{app.notify('Could not save the pinned note. Copy your text before leaving.','error')}
  }
  onDestroy(()=>{if(timer)void save()});
  onDestroy(beforeClosing(()=>{if(timer)return save()}));
  function choose(){
    const found=app.pageByTitle.get(linkTitle(picked).toLowerCase());
    if(found){picked='';change({page:found.id})}
  }
  async function other(){await save();change({page:undefined})}
  const block=(md:string)=>render(md,{resolve:t=>app.pageByTitle.get(t.toLowerCase()),showSecrets:app.settings.showSecrets!==false,asset:src=>app.asset(src)});
</script>
<section class="pinned" class:choosing={!page} aria-label={page?.title??'Pinned note'}>
  {#if page}
    <h2><Icon name="pin" size={15}/>
      <button class="title" data-preview={page.id} onclick={e=>app.openPage(page.id,e)} oncontextmenu={e=>showMenu(e,[...pageMenu(page.id),{sep:true},{label:'Pin another note here',icon:'pin',run:other}])}>{page.title}</button>
      <button class="swap" title="Pin another note here" aria-label="Pin another note here" onclick={other}><Icon name="arrow-right-left" size={14}/></button>
    </h2>
    {#if clash}<p class="clash">This note was changed somewhere else, so what you typed here isn't saved. <button onclick={()=>{clash=false;void load(page.id)}}>Show the newer version</button></p>{/if}
    <div class="text">
      {#if loaded===page.id}{#key loaded}<LiveEditor bind:value={text} oninput={typed} renderBlock={block} onopen={t=>app.openTitle(t)} placeholder="Nothing here yet. Write, and it is saved in the note."/>{/key}{/if}
    </div>
  {:else}
    <h2><Icon name="pin" size={15}/>Pinned note</h2>
    {#if item.page}<p>The note that was here has been deleted.</p>{/if}
    <p>Which note should stay in view?</p>
    <LinkInput bind:value={picked} placeholder="Find a note" onchange={choose}/>
  {/if}
</section>
<style>
  .pinned{display:flex;flex-direction:column;height:100%;padding:13px 15px 0;overflow:hidden;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  .choosing{overflow:visible}
  h2{display:flex;align-items:center;gap:8px;flex:none;margin:0 0 6px;font:600 19px/1.25 var(--font-display);color:var(--h1)}
  h2 :global(svg){flex:none;color:var(--accent)}
  .title{flex:1;min-width:0;font:inherit;color:inherit;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .title:hover{text-decoration:underline;text-underline-offset:3px}
  .swap{display:grid;place-items:center;width:26px;height:26px;border-radius:var(--radius-sm);opacity:.75}
  .swap:hover,.swap:focus-visible{opacity:1;background:var(--accent-soft)}
  p{margin:0 0 8px;font-size:13px;color:var(--ink-2)}
  .clash button{color:var(--link);text-decoration:underline}
  .text{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;margin:0 -15px;padding:0 15px;--note-size:14.5px;--text-width:none}
  .text :global(.live){min-height:0;padding-bottom:14px}
</style>
