<script lang="ts">
  import {tick} from 'svelte';
  import Icon from '../components/Icon.svelte';
  import {calloutBlocks} from '../callouts';
  import {app} from '../store.svelte';
  import type {Action} from './format';

  let shell:HTMLDialogElement,input:HTMLInputElement;
  let mode=$state<'link'|'callout'>('link'),query=$state(''),label=$state(''),index=$state(0);
  let choose:(action:Action)=>void;
  let beside:DOMRect;
  const options=$derived.by(()=>{
    const q=query.trim().toLowerCase();
    if(mode==='callout')return calloutBlocks.filter(b=>[b.label,b.detail,b.text].join(' ').toLowerCase().includes(q))
      .map(b=>({name:b.label,detail:b.detail,icon:b.label==='Secret'?'eye-closed':'message-square',action:{callout:b.text} as Action}));
    const results=app.pages.filter(p=>p.title&&!/[[\]|#\n]/.test(p.title)&&p.title.toLowerCase().includes(q))
      .sort((a,b)=>Number(b.title.toLowerCase()===q)-Number(a.title.toLowerCase()===q)||b.updated-a.updated)
      .slice(0,30).map(p=>{
        const type=app.typeById.get(p.type_id);
        return {name:p.title,detail:type?.name??'Page',icon:type?.icon||'file-text',action:{target:p.title} as Action};
      });
    if(q&&!/[[\]|#]/.test(q)&&!app.pageByTitle.has(q))
      results.push({name:query.trim(),detail:'Link to a future note',icon:'link',action:{target:query.trim()}});
    return results;
  });
  export async function open(kind:typeof mode,selected:string,anchor:DOMRect,apply:typeof choose){
    choose=apply;mode=kind;label=selected.trim();query=kind==='link'?label:'';index=0;
    beside=anchor;
    await tick();
    shell.showModal();
    place();
    input.focus({preventScroll:true});input.select();
    shell.querySelector('.choices')!.scrollTop=0;
  }
  /** By the words it is for, and always inside the window. */
  function place(){
    if(!shell?.open)return;
    const win=shell.ownerDocument.defaultView!,anchor=beside;
    const left=Math.min(win.innerWidth-shell.offsetWidth-10,anchor.left);
    const top=anchor.top>shell.offsetHeight+12?anchor.top-shell.offsetHeight-6:
      Math.min(win.innerHeight-shell.offsetHeight-10,anchor.bottom+6);
    shell.style.left=Math.max(8,left)+'px';shell.style.top=Math.max(8,top)+'px';
  }
  function pick(i:number){
    const row=options[i];
    if(!row)return;
    shell.close();
    choose(row.action);
  }
  async function keys(e:KeyboardEvent){
    if(e.isComposing)return;
    if(e.key==='Enter')pick(index);
    else if(options.length&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
      index=(index+options.length+(e.key==='ArrowDown'?1:-1))%options.length;
    }else return;
    e.preventDefault();e.stopPropagation();
    await tick();
    shell.querySelector('.active')?.scrollIntoView({block:'nearest'});
  }
</script>
<svelte:window onresize={place}/>

<dialog bind:this={shell} aria-label={mode==='link'?'Choose a note':'Choose a callout'}
  onpointerdown={e=>{if(e.target===shell)shell.close()}}>
  <div class="inner">
    <div class="entry">
      <Icon name={mode==='link'?'link':'message-square'} size={16}/>
      <input bind:this={input} placeholder={mode==='link'?'Find a note…':'Find a callout…'} aria-label={mode==='link'?'Find a note':'Find a callout'}
        bind:value={query} oninput={()=>index=0} onkeydown={keys}/>
      <button title="Cancel" onclick={()=>shell.close()}><Icon name="x" size={15}/></button>
    </div>
    <div class="choices">
      {#each options as item,i}
        <button class:active={i===index} onclick={()=>pick(i)}>
          <Icon name={item.icon} size={14}/><span>{item.name}<small>{item.detail}</small></span>
        </button>
      {:else}<p>No matches</p>{/each}
    </div>
    <footer>{mode==='link'?'Keep the wording “'+label+'”':'Convert the selected lines into a callout'}</footer>
  </div>
</dialog>

<style>
  dialog{position:fixed;margin:0;width:min(325px,calc(100vw - 20px));padding:0;border:1px solid var(--line-strong);background:var(--bg-raised);color:var(--ink);font:14px var(--font-ui);box-shadow:var(--shadow);border-radius:var(--radius)}
  dialog::backdrop{background:transparent}
  .entry,.choices button{display:flex;align-items:center;gap:10px}
  .entry{padding:10px 12px;border-bottom:1px solid var(--line);color:var(--accent)}
  input{flex:1;min-width:0;outline:none;border:0;background:none;font:inherit;color:var(--ink)}
  .choices{max-height:min(242px,46vh);overflow:auto;overscroll-behavior:contain;padding:5px}
  .choices button{width:100%;text-align:left;border-radius:var(--radius-sm);padding:7px 10px;font-weight:550;overflow-wrap:anywhere}
  .choices button:hover,.choices .active{background:var(--accent-soft)}
  .choices .active{box-shadow:inset 2px 0 var(--accent)}
  small,footer{font:12px var(--font-ui);color:var(--ink-2)}
  small{display:block;margin-top:2px}
  span{min-width:0}
  .choices :global(svg){flex:none;color:var(--accent)}
  footer{padding:8px 12px;border-top:1px solid var(--line);white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
  p{padding:0 10px}
</style>
