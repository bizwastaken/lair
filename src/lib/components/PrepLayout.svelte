<script lang="ts">
  import {onMount,tick,untrack} from 'svelte';
  import {movable,follow} from '../floating.svelte';
  import {app} from '../store.svelte';
  import {layoutKey,layouts,layoutFor,layoutRows,startAt,layoutError,makeLayout,changeLayout} from '../prepLayout';
  import Icon from './Icon.svelte';

  let {id,body,close}:{id:string;body:string;close:(start?:string)=>void}=$props();
  const saved=untrack(()=>layouts(app.settings[layoutKey]));
  const original=untrack(()=>layoutFor(saved,id));
  let rows=$state(untrack(()=>layoutRows(body,original)));
  const initialStart=untrack(()=>startAt(body,original));
  let start=$state(initialStart);
  let dialog:HTMLDialogElement,list:HTMLDivElement;
  let prompts=$state(false),book=$state(false),reset=$state(false),busy=$state(false);
  let failed=$state(''),dragging=$state(''),serial=0;
  const visible=$derived(rows.filter(s=>!s.hidden));
  const error=$derived(layoutError(rows));
  const fallback=$derived(!book&&saved.book);
  onMount(()=>dialog.showModal());

  function move(from:number,to:number){
    if(to<0||to>=rows.length||to===from)return;
    const [row]=rows.splice(from,1);
    rows.splice(to,0,row);
    reset=false;
  }
  function drag(e:PointerEvent,key:string){
    const before=rows.slice(),previous=reset;
    follow(e,{
      move:(_x,_y,ev)=>{
        dragging=key;
        const box=list.getBoundingClientRect();
        list.scrollTop+=ev.clientY<box.top+30?-10:ev.clientY>box.bottom-30?10:0;
        const target=Array.from(list.children).findIndex(el=>ev.clientY<el.getBoundingClientRect().bottom);
        move(rows.findIndex(s=>s.key===key),target<0?rows.length-1:target);
      },
      end:()=>dragging='',
      cancel:()=>{rows=before;reset=previous;dragging=''}
    });
  }
  async function add(){
    rows.push({key:'new:'+(++serial),index:-1,label:'',hint:''});
    reset=false;
    await tick();
    list.lastElementChild?.scrollIntoView({block:'nearest'});
    list.lastElementChild?.querySelector('input')?.focus();
  }
  function toggle(i:number){
    const row=rows[i];
    if(row.key.startsWith('new:'))rows.splice(i,1);
    else row.hidden=!row.hidden;
    if(start===row.key)start=visible[0]?.key??'all';
    reset=false;
  }
  function restore(){
    const layout=book?undefined:saved.book;
    rows=layoutRows(body,layout);
    start=startAt(body,layout);
    reset=true;
  }
  async function save(){
    if(busy||error)return;
    busy=true;
    const previous=app.settings[layoutKey];
    const next=reset?undefined:makeLayout(body,rows,start);
    try{
      await app.setSetting(layoutKey,changeLayout(layouts(previous),id,next,book));
      close(initialStart===start?undefined:next?.start??start);
    }catch{
      app.settings={...app.settings,[layoutKey]:previous};
      failed='Could not save the layout. Please try again.';
    }finally{busy=false}
  }
</script>

<dialog use:movable bind:this={dialog} aria-label="Session layout" onkeydown={e=>e.stopPropagation()}
  oncancel={e=>{e.preventDefault();if(!busy)close()}}>
  <header>
    <h2>Session layout</h2>
    <button class="btn icon ghost" aria-label="Close" disabled={busy} onclick={()=>close()}><Icon name="x" size={16}/></button>
  </header>
  <p>Click a name to change it, drag to reorder or use the eye to hide a section. Your full note stays intact.</p>
  <div class="options">
    <label>Apply to
      <select class="input" bind:value={book} onchange={()=>reset=false}>
        <option value={false}>This note only</option>
        <option value={true}>Book default</option>
      </select>
    </label>
    <label>Open at
      <select class="input" bind:value={start} onchange={()=>reset=false}>
        {#each visible as row}<option value={row.key}>{row.label||'New section'}</option>{/each}
        <option value="all">Full note</option>
      </select>
    </label>
  </div>
  {#if book}<p class="scope">This note and all sessions without their own layout will use this default.</p>{/if}
  <div class="tools">
    <h3>Sections</h3>
    <label><input type="checkbox" bind:checked={prompts}/>Edit prompts</label>
    <button class="btn small" onclick={add}><Icon name="plus" size={13}/>Add section</button>
  </div>
  {#if prompts}<p class="explain">Prompts appear when a section is empty.</p>{/if}
  <div class="list" bind:this={list}>
    {#each rows as row,i (row.key)}
      {@const remove=row.key.startsWith('new:')}
      {@const action=remove?'Remove':row.hidden?'Show':'Hide'}
      <div class="row" class:held={dragging===row.key} class:off={row.hidden}>
        <button class="handle" tabindex="-1" aria-label={'Drag '+row.label} title="Drag to reorder" onpointerdown={e=>drag(e,row.key)}><Icon name="grip-vertical" size={16}/></button>
        <div class="fields">
          <input class="title" aria-label={'Section name '+(i+1)} placeholder="Section name" bind:value={row.label} oninput={()=>reset=false}/>
          {#if prompts}<textarea rows="2" class="hint" aria-label={'Prompt for '+row.label} placeholder="Optional prompt for an empty section" bind:value={row.hint} oninput={()=>reset=false}></textarea>{/if}
        </div>
        <button class="btn small icon ghost" title="Move up" aria-label={'Move '+row.label+' up'} disabled={!i} onclick={()=>move(i,i-1)}><Icon name="arrow-up" size={14}/></button>
        <button class="btn small icon ghost" title="Move down" aria-label={'Move '+row.label+' down'} disabled={i===rows.length-1} onclick={()=>move(i,i+1)}><Icon name="arrow-down" size={14}/></button>
        <button class="btn icon ghost" title={action+' section'} aria-label={action+' '+row.label} onclick={()=>toggle(i)}><Icon name={remove?'trash-2':row.hidden?'eye-off':'eye'} size={15}/></button>
      </div>
    {/each}
  </div>
  {#if error||failed}<p class="warning" role="alert">{error||failed}</p>{/if}
  <footer>
    <button class="btn ghost" onclick={restore}><Icon name="rotate-ccw" size={14}/>{fallback?'Use book default':'Restore original'}</button>
    <button class="btn ghost" onclick={()=>close()} disabled={busy}>Cancel</button>
    <button class="btn primary" disabled={busy||!!error} onclick={save}>{book?'Save default':'Save layout'}</button>
  </footer>
</dialog>

<style>
  dialog{padding:0;margin:auto;width:min(548px,95vw);max-height:92dvh;border:1px solid var(--line-strong);background:var(--bg-note);color:var(--ink);border-radius:var(--radius);box-shadow:var(--shadow);font:14px/1.4 var(--font-ui)}
  dialog[open]{display:flex;flex-direction:column}
  dialog::backdrop{background:color-mix(in srgb,var(--binding) 50%,transparent)}
  header,.tools,footer,.row,.options{display:flex;align-items:center;gap:8px}
  header{padding:16px 20px 4px}
  h2,h3{margin:0 auto 0 0;font:600 25px/1.2 var(--font-display)}
  h3{font-size:18px}
  p{margin:0 20px;color:var(--ink-2);font-size:13px}
  .options{padding:14px 20px 0;gap:14px}
  .options label{flex:1;min-width:0;font-size:13px;font-weight:600}
  select{margin-top:4px;font-weight:400;text-overflow:ellipsis}
  .scope,.warning{margin-top:8px;color:var(--accent)}
  .tools{margin:20px 20px 6px;flex-wrap:wrap}
  .tools label{display:flex;align-items:center;gap:5px;font-size:13px;color:var(--ink-2)}
  .explain{margin-bottom:6px}
  .list{margin:0 20px;overflow:auto;overscroll-behavior:contain;min-height:70px;border-block:1px solid var(--line)}
  .row{padding:4px 0;gap:3px}
  .row+.row{border-top:1px solid var(--line)}
  .row:hover,.row.held{background:var(--bg-raised)}
  .row.held{box-shadow:inset 2px 0 var(--accent)}
  .handle{cursor:grab;touch-action:none;padding:6px;color:var(--ink-2)}
  .handle:active{cursor:grabbing}
  .fields{min-width:0;flex:1}
  .fields :is(input,textarea){display:block;width:100%;font:500 14px var(--font-ui);padding:6px;border:1px solid transparent;border-radius:var(--radius-sm);background:transparent;color:var(--ink)}
  .fields .hint{resize:vertical;min-height:46px;field-sizing:content;font-size:12px;font-weight:400;color:var(--ink-2)}
  .fields :is(input,textarea):is(:hover,:focus,:placeholder-shown){background:var(--bg-input);border-color:var(--line-strong)}
  .off .title{color:var(--ink-2);text-decoration:line-through}
  .off .btn:last-child{color:var(--accent)}
  footer{padding:14px 16px;flex-wrap:wrap}
  footer button:first-child{margin-right:auto}
  @media(max-height:570px){header{padding-top:6px}.tools,.options{margin-top:5px;padding-top:0}footer{padding-block:6px}}
</style>
