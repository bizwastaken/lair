<script lang="ts">
  // A scene with a note of its own, read and written on its session's page. It is still saved to that note.
  import {untrack} from 'svelte';
  import {app} from '../store.svelte';
  import {beforeClosing} from '../unsaved';
  import {allFields} from '../props/fields';
  import {isWorldFact} from '../props/reference';
  import type {Page} from '../types';
  import LiveEditor from '../editor/LiveEditor.svelte';
  import DetailsLine from './DetailsLine.svelte';
  import Icon from './Icon.svelte';
  let {id,name,locked,renderBlock,openTitle}:{
    id:string;name:string;locked:boolean;renderBlock:(md:string)=>string;openTitle:(title:string,e:MouseEvent)=>void;
  }=$props();
  let page=$state<Page|null>(null),failed=$state(false);
  let timer:ReturnType<typeof setTimeout>|undefined,dirty=false,version=0,seen=0;
  const fields=$derived(page?allFields(page,app.typeById.get(page.type_id)).filter(f=>isWorldFact(f.key,page!.type_id)):[]);

  async function load(){
    try{
      const at=version,p=await app.readNote(id);
      if(p&&!dirty&&at===version){page=p;seen=p.updated}
      failed=!p;
    }catch{failed=true}
  }
  // Also takes in a change made in the note itself, unless something here is still waiting to be saved.
  $effect(()=>{const at=app.pageById.get(id)?.updated;untrack(()=>{if(!page||at!==seen&&!dirty)void load()})});
  function touch(){dirty=true;version++;clearTimeout(timer);timer=setTimeout(save,600)}
  async function save(){
    clearTimeout(timer);
    if(!page||!dirty)return;
    const at=version,{body,props,banner}=$state.snapshot(page) as Page;
    dirty=false;
    try{
      await app.editNote(id,p=>{p.body=body;p.props=props;p.banner=banner});
      if(at===version)seen=app.pageById.get(id)?.updated??seen;
    }catch{
      dirty=true;
      app.notify('Could not save this scene. Keep it open and press Ctrl + S to retry.','error');
    }
  }
  $effect(()=>beforeClosing(save));
  $effect(()=>()=>{void save()});
</script>

<svelte:window onkeydown={e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();void save()}}}/>
<div class="head">
  <h2>{name}</h2>
  <button class="btn small ghost" onclick={async e=>{await save();if(!dirty)app.openPage(id,e)}}><Icon name="file-text" size={14}/>Open note</button>
</div>
{#if page}
  {#if fields.length}<DetailsLine bind:page {fields} {locked} {touch} {openTitle}/>{/if}
  <LiveEditor {locked} bind:value={page.body} oninput={touch} {renderBlock} onopen={openTitle}/>
{:else if failed}<p>Could not open this scene’s note.</p>{/if}

<style>
  .head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:4px}
  h2{margin:0;font:600 26px/1.3 var(--font-display);color:var(--h1)}
</style>
