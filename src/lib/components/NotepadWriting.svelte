<script lang="ts">
  // A place to write on the Notepad, with the same editor as a note.
  import {app} from '../store.svelte';
  import {render} from '../markdown';
  import LiveEditor from '../editor/LiveEditor.svelte';
  let {value=$bindable(''),label,placeholder,locked=false,big=false,tall=false,oninput,onleave}:
    {value?:string;label:string;placeholder?:string;locked?:boolean;big?:boolean;tall?:boolean;oninput?:()=>void;onleave?:()=>void}=$props();
  let editor:LiveEditor;
  const renderBlock=(md:string)=>render(md,{
    resolve:title=>app.pageByTitle.get(title.toLowerCase()),
    showSecrets:true,asset:src=>app.asset(src)
  });
  // Links act as they do in a note, including making a page that does not exist yet.
  function open(title:string,e:MouseEvent){
    const note=app.pageByTitle.get(title.toLowerCase());
    if(note&&(e.ctrlKey||e.metaKey||e.shiftKey||app.prefs.linkTarget==='beside'))app.openSplit(note.id);
    else app.openTitle(title);
  }
  function drop(e:DragEvent){
    const title=e.dataTransfer?.getData('text/lair-page');
    if(!title||locked)return;
    e.preventDefault();
    e.stopPropagation();
    editor.insertLink(title,e.clientX,e.clientY);
  }
</script>

<div class="writing" class:big class:tall role="group" aria-label={label} ondropcapture={drop} onfocusout={onleave}
  ondragover={e=>{if(e.dataTransfer?.types.includes('text/lair-page'))e.preventDefault()}}>
  <LiveEditor bind:this={editor} bind:value {oninput} {renderBlock} onopen={open} {placeholder} {locked}/>
</div>

<style>
  .writing :global(.live){min-height:0;padding-bottom:0}
  .writing :global(.cm-content){min-height:76px;max-width:none}
  .writing.big :global(.cm-content){min-height:220px}
  .writing.tall :global(.cm-content){min-height:max(260px,46vh)}
</style>
