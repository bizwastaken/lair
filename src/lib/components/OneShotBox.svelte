<script lang="ts">
  // One box to write in on a one-shot's page. It holds a piece of the note, with everything the note editor can do.
  import {untrack} from 'svelte';
  import LiveEditor from '../editor/LiveEditor.svelte';
  let {get,set,label,placeholder='',renderBlock,onopen}:{
    get:()=>string;set:(words:string)=>void;label:string;placeholder?:string;
    renderBlock:(md:string)=>string;onopen:(title:string,e:MouseEvent)=>void;
  }=$props();
  let text=$state(untrack(()=>get())),seen=untrack(()=>get());
  // Take in a change made elsewhere, but never put back a tidied copy of what is being typed.
  $effect(()=>{
    const now=get();
    if(now===seen)return;
    seen=now;text=now;
  });
  function typed(){set(text);seen=get()}
</script>

<div class="box" role="group" aria-label={label}><LiveEditor bind:value={text} oninput={typed} {placeholder} {renderBlock} {onopen}/></div>

<style>
  .box{min-width:0;padding:7px 11px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius-sm)}
  .box:focus-within{border-color:var(--accent)}
  .box :global(.live){min-height:0;padding-bottom:0}
  .box :global(.live .cm-content){max-width:none}
  .box :global(.live :is(.cm-editor,.cm-editor.cm-focused)){font-size:inherit}
  .box :global(.live .cm-scroller){line-height:1.5}
</style>
