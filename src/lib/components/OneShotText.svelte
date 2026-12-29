<script lang="ts">
  // A piece of a one-shot, written straight onto the page with the same editor every other note has.
  import {untrack} from 'svelte';
  import LiveEditor from '../editor/LiveEditor.svelte';
  let {get,set,label,locked=false,placeholder='',renderBlock,onopen}:{
    get:()=>string;set:(words:string)=>void;label:string;locked?:boolean;placeholder?:string;
    renderBlock:(md:string)=>string;onopen:(title:string,e:MouseEvent)=>void;
  }=$props();
  let text=$state(untrack(()=>get())),seen=untrack(()=>get());
  // Take in a change made elsewhere, but never put back a tidied copy of what is being typed.
  $effect(()=>{
    const now=get();
    if(now===seen)return;
    seen=now;text=now;
  });
  let editor:LiveEditor;
  export const jump=(at:number)=>editor.jump(at);
  function typed(){set(text);seen=get()}
</script>

<div class="words" role="group" aria-label={label}><LiveEditor bind:this={editor} {locked} bind:value={text} oninput={typed} {placeholder} {renderBlock} {onopen}/></div>

<style>
  .words{min-width:0}
  .words :global(.live){min-height:0;padding-bottom:0}
  .words :global(.live :is(.cm-content,.cm-rendered-callout)){max-width:none}
  :global(aside) .words :global(.live :is(.cm-editor,.cm-editor.cm-focused)){font-size:14.5px}
  :global(aside) .words :global(.live .cm-scroller){line-height:1.5}
  :global(aside) .words{min-height:28px}
</style>
