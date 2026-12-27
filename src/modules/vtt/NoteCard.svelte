<script lang="ts">
  // A journal note, opened from its marker. It takes everything a campaign note does: headings, lists, callouts and links.
  import {app} from '../../lib/store.svelte';
  import {render} from '../../lib/markdown';
  import LiveEditor from '../../lib/editor/LiveEditor.svelte';
  import Icon from '../../lib/components/Icon.svelte';
  import type {MapNote} from './scene';
  import {kindOf,noteKinds,setKind,untouched,type NoteKind} from './notes';
  let {note,change,remove,wide,widen,onclose}:{note:MapNote;/** While typing, saving waits for a pause. */ change:(edit:(n:MapNote)=>void,typing?:boolean)=>void;remove:()=>void;wide:boolean;widen:()=>void;onclose:()=>void}=$props();
  const page=$derived(note.page?app.pageById.get(note.page):undefined);
  const kind=$derived(kindOf(note));
  let editor=$state<LiveEditor>(),title=$state<HTMLInputElement>();
  // A new note is ready to be named.
  $effect(()=>{if(title&&!note.title&&untouched(note))title.focus()});
  const renderBlock=(md:string)=>render(md,{resolve:t=>app.pageByTitle.get(t.toLowerCase()),showSecrets:true,asset:src=>app.asset(src)});
  function open(name:string){
    const found=app.pageByTitle.get(name.toLowerCase());
    if(found)app.openSplit(found.id);else app.notify('No note named “'+name+'” yet.');
  }
  function drop(e:DragEvent){
    const name=e.dataTransfer?.getData('text/lair-page');
    if(!name)return;
    e.preventDefault();e.stopPropagation();
    editor?.insertLink(name,e.clientX,e.clientY);
  }
</script>
<div class="note" style:--kind={kind.ink}>
  <header>
    <span class="mark"><Icon name={kind.icon} size={20}/></span>
    {#if page}<h3>{page.title}</h3>
    {:else}<input bind:this={title} aria-label="Note name" placeholder={'Name this '+kind.label.toLowerCase()} value={note.title??''} oninput={e=>{const title=e.currentTarget.value;change(n=>n.title=title,true)}} onkeydown={e=>{if(e.key==='Enter'){e.preventDefault();editor?.focus(note.text.split('\n')[0].length)}}}/>{/if}
    <button title={wide?'Make it smaller':'Make it bigger'} aria-label={wide?'Make it smaller':'Make it bigger'} onclick={widen}><Icon name={wide?'minimize':'maximize'} size={15}/></button>
    <button title="Close" aria-label="Close" onclick={onclose}><Icon name="x" size={16}/></button>
  </header>
  <div class="kinds" role="group" aria-label="Kind of note">
    {#each Object.entries(noteKinds) as [id,k]}
      <button aria-pressed={kind===k} style:--kind={k.ink} onclick={()=>change(n=>setKind(n,id as NoteKind))}><Icon name={k.icon} size={14}/>{k.label}</button>
    {/each}
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="writing" ondropcapture={drop} ondragover={e=>{if(e.dataTransfer?.types.includes('text/lair-page'))e.preventDefault()}}>
    {#if page?.summary}<p>{page.summary}</p>{/if}
    <LiveEditor bind:this={editor} bind:value={()=>note.text,text=>change(n=>n.text=text,true)} {renderBlock} onopen={open} placeholder="Write as much as you like. Type / for lists, tables and boxes, or [[ to link a note."/>
  </div>
  <footer>
    <label title="Fades its marker on the map"><input class="cm-check" type="checkbox" checked={!!note.done} onchange={e=>{const done=e.currentTarget.checked;change(n=>n.done=done)}}/>{kind.done}</label>
    {#if page}<button onclick={()=>app.openSplit(page.id)}><Icon name="columns-2" size={14}/>Open beside</button>{/if}
    <button class="remove" onclick={remove}><Icon name="trash-2" size={14}/>Remove</button>
  </footer>
</div>
<style>
.note{display:flex;flex-direction:column;min-height:0;max-height:100%;font:13px var(--font-ui);color:var(--ink)}
button{font:inherit;color:var(--ink-2);display:flex;align-items:center;gap:6px;padding:6px;border-radius:var(--radius-sm)}
button:hover{color:var(--ink);background:color-mix(in srgb,var(--ink) 7%,transparent)}
header{display:flex;align-items:center;gap:4px;padding:14px 10px 10px 16px}
.mark{flex:none;display:grid;place-items:center;width:34px;height:34px;margin-right:6px;border:2px solid;border-radius:6px;color:color-mix(in srgb,var(--kind) 82%,var(--ink))}
h3,input:not([type]){flex:1;min-width:0;margin:0;font:600 20px var(--font-display);color:var(--ink)}
input:not([type]){padding:3px 0;background:none;border:0;border-bottom:1px solid transparent;outline:0}
input:not([type]):focus{border-color:var(--line-strong)}
input::placeholder{color:var(--ink-3)}
.kinds{display:grid;grid-template-columns:repeat(auto-fit,minmax(74px,1fr));gap:4px 2px;padding:0 10px 12px;border-bottom:1px solid var(--line)}
.kinds button{gap:5px;padding:5px 6px;font-size:12px}
.kinds button[aria-pressed=true]{color:color-mix(in srgb,var(--kind) 82%,var(--ink));background:color-mix(in srgb,var(--kind) 16%,transparent);font-weight:600}
.writing{flex:1;min-height:0;overflow:auto;padding:14px 16px;--note-size:14.5px;--text-width:none}
.writing :global(.live){min-height:190px;padding-bottom:12px}
/* Each line is its own short fact here, so lines sit further apart than the words wrapped inside one. */
.writing :global(.live .cm-line:not(.cm-blank,.cm-h,.cm-callout,.cm-fence)){padding-block:2.5px}
/* A long list item lines up under its own words, not under its bullet. */
.writing :global(.live .cm-line:has(> .cm-bullet)){padding-left:1.25em;text-indent:-1.25em}
.writing :global(.live .cm-line:has(> .cm-check)){padding-left:23px;text-indent:-23px}
.writing :global(.live .cm-bullet){text-indent:0}
p{margin:0 0 10px;color:var(--ink-2);line-height:1.45}
footer{display:flex;align-items:center;gap:6px;padding:8px 10px 8px 16px;border-top:1px solid var(--line)}
label{display:flex;align-items:center;gap:8px;margin-right:auto;cursor:pointer}
label input{margin:0}
.remove:hover{color:var(--danger)}
</style>
