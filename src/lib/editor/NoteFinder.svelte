<script lang="ts">
  import {tick} from 'svelte';
  import Icon from '../components/Icon.svelte';
  import {destinations} from './find';
  import type {Heading} from './sections';

  let {body,outline,go}:{body:string;outline:Heading[];go:(start:number)=>void}=$props();
  let open=$state(false),query=$state(''),index=$state(0);
  let trigger:HTMLButtonElement,input=$state<HTMLInputElement>(),panel=$state<HTMLDivElement>();
  const items=$derived(open?destinations(body,outline,query):[]);
  const mac=navigator.platform.includes('Mac');

  export async function show(){
    open=true;
    index=0;
    query='';
    await tick();
    input?.focus();
  }
  function close(){
    open=false;
    trigger.focus({preventScroll:true});
  }
  function pick(i:number){
    const item=items[i];
    if(!item)return;
    close();
    go(item.start);
  }
  async function keys(e:KeyboardEvent){
    if(e.isComposing)return;
    if(e.key==='Escape')close();
    else if(e.key==='Enter')pick(index);
    else if(items.length&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
      index=(index+items.length+(e.key==='ArrowDown'?1:-1))%items.length;
    }else return;
    e.preventDefault();e.stopPropagation();
    await tick();
    panel?.querySelector('.active')?.scrollIntoView({block:'nearest'});
  }
  function outside(e:Event){
    if(open&&e.target instanceof Node&&!trigger.contains(e.target)&&!panel?.contains(e.target))open=false;
  }
</script>

<svelte:window onpointerdown={outside} onfocusin={outside}/>
<button class="find" bind:this={trigger} aria-expanded={open} aria-label="Find in note" aria-keyshortcuts="Control+F Meta+F"
  title={'Find in note ('+(mac?'⌘':'Ctrl')+' + F)'} onclick={()=>open?close():show()}>
  <Icon name="search" size={15}/>
</button>
{#if open}
  <div class="finder" role="search" aria-label="Find in note" bind:this={panel}>
    <div class="entry">
      <Icon name="search" size={15}/>
      <input bind:this={input} aria-label="Find text or a section" placeholder="Find text or a section…" bind:value={query} oninput={()=>index=0} onkeydown={keys}/>
      <button title="Close search" onclick={close}><Icon name="x" size={15}/></button>
    </div>
    <div class="label" aria-live="polite">{query.trim()?'Matching lines':'Contents'} · {items.length}</div>
    <div class="results">
      {#each items as item,i}
        <button class:active={index===i} class:sub={!query.trim()&&item.level>2} onclick={()=>pick(i)}>
          {#if query.trim()}
            <Icon name={item.level?'heading-2':'file-text'} size={14}/>
          {:else}<span class="number">{String(i+1).padStart(2,'0')}</span>{/if}
          <span>{#if item.context}<small>{item.context}</small>{/if}{item.before}{#if item.match}<mark>{item.match}</mark>{/if}{item.after}</span>
        </button>
      {:else}
        <p>{query.trim()?'No matching text in this note.':'Search the note body or add headings to build its contents.'}</p>
      {/each}
    </div>
  </div>
{/if}

<style>
  .find,.entry button{display:grid;place-items:center;width:28px;height:28px;flex:none;color:var(--ink-2);border-radius:var(--radius-sm)}
  .find:hover,.find[aria-expanded=true],.entry button:hover{color:var(--accent);background:var(--accent-soft)}
  .finder{position:absolute;right:12px;top:100%;width:min(390px,calc(100% - 24px));border:1px solid var(--line-strong);background:var(--bg-raised);box-shadow:var(--shadow);border-radius:var(--radius);color:var(--ink);font:14px var(--font-ui);white-space:normal}
  .entry,.results button{display:flex;gap:10px;align-items:center}
  .entry{border-bottom:1px solid var(--line);padding:8px 10px 8px 14px;color:var(--accent)}
  input{flex:1;min-width:0;outline:none;background:transparent;color:var(--ink);border:none;font:inherit}
  .label{margin:12px 14px 4px;color:var(--ink-2)}
  .results{padding:4px;max-height:min(360px,45vh);overflow:auto;overscroll-behavior:contain}
  .results button{padding:8px 10px;width:100%;text-align:left;border-radius:var(--radius-sm);overflow-wrap:anywhere;line-height:1.45}
  .results button.sub{padding-left:25px;color:var(--ink-2)}
  .results button:hover,.results .active{background:var(--accent-soft)}
  .results .active{box-shadow:inset 2px 0 var(--accent)}
  .number{font:italic 15px var(--font-display);color:var(--accent)}
  small{display:block;color:var(--ink-2);margin-bottom:2px}
  mark{background:var(--accent);color:var(--accent-ink)}
  p{margin:8px 10px 14px;color:var(--ink-2)}
  .results :global(svg){flex:none;color:var(--accent)}
</style>
