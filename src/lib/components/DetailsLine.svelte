<script lang="ts">
  // A session's details on one line under its title: what is filled in, and a small way to add the rest.
  import {tick} from 'svelte';
  import {app} from '../store.svelte';
  import {showMenu,tvPicture,type MenuItem} from '../contextmenu.svelte';
  import {fmtStored} from '../calendar';
  import {linkTitle} from '../links';
  import {hasValue} from '../props/fields';
  import type {Field,Page} from '../types';
  import PropInput from '../props/PropInput.svelte';
  import Icon from './Icon.svelte';
  let {page=$bindable(),fields,locked,touch,openTitle,picture,all}:{
    page:Page;fields:Field[];locked:boolean;touch:()=>void;openTitle:(title:string,e:MouseEvent)=>void;
    picture?:()=>void;all?:()=>void;
  }=$props();
  let editing=$state(''),box=$state<HTMLElement>();
  const shown=$derived(fields.filter(f=>f.key===editing||hasValue(page.props[f.key])));
  const missing=$derived(fields.filter(f=>!shown.includes(f)));
  const image=$derived(page.banner?app.asset(page.banner):'');
  async function edit(key:string){
    editing=key;
    await tick();
    box?.querySelector<HTMLElement>('input,select,textarea')?.focus();
  }
  function add(e:MouseEvent){
    const items:MenuItem[]=missing.map(f=>({label:f.label,icon:f.kind==='link'||f.kind==='links'?'link':f.kind==='date'||f.kind==='gamedate'?'calendar-days':'plus',run:()=>void edit(f.key)}));
    if(picture&&!image)items.push({label:'Picture',icon:'image',run:picture});
    if(all)items.push({sep:true},{label:'All properties',icon:'list-checks',run:all});
    showMenu(e,items);
  }
  const values=(f:Field)=>{
    const v=page.props[f.key];
    return (Array.isArray(v)?v:[v]).map(x=>String(x??'').trim()).filter(Boolean).map(s=>{
      const link=/^\[\[.*\]\]$/.test(s);
      const day=f.kind==='date'&&/^\d{4}-\d\d-\d\d$/.test(s)?new Date(s+'T12:00').toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'';
      return {link,text:link?linkTitle(s):f.kind==='gamedate'&&fmtStored(app.calendar,v)||day||(s==='true'?'Yes':s==='false'?'No':s)};
    });
  };
  function pictureMenu(e:MouseEvent){
    showMenu(e,[...tvPicture(image,page.title),...locked?[]:[
      ...picture?[{label:'Change picture',icon:'image',run:picture}]:[],
      {label:'Remove picture',icon:'x',danger:true,run:()=>{page.banner='';touch()}}]]);
  }
</script>

{#if shown.length||image||!locked}
  <div class="line" role="group" aria-label="Details">
    {#if image}<button class="pic" title="Picture" aria-label="Picture options" onclick={pictureMenu} oncontextmenu={pictureMenu}><img src={image} alt=""/></button>{/if}
    {#each shown as f (f.key)}
      {#if editing===f.key&&!locked}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="editing" bind:this={box} onkeydown={e=>{if(e.key==='Escape')editing=''}}>
          <b>{f.label}</b><PropInput field={f} bind:value={page.props[f.key]} onchange={touch}/>
          <button class="done" title="Done" aria-label={'Done with '+f.label} onclick={()=>editing=''}><Icon name="check" size={15}/></button>
        </div>
      {:else}
        <span class="fact">
          {#if locked}<b>{f.label}</b>{:else}<button class="key" title={'Change '+f.label.toLowerCase()} onclick={()=>edit(f.key)}>{f.label}</button>{/if}
          <span>{#each values(f) as v,i}{#if i}, {/if}{#if v.link}<button class="link" class:missing={!app.pageByTitle.has(v.text.toLowerCase())} onclick={e=>openTitle(v.text,e)}>{v.text}</button>{:else if locked}{v.text}{:else}<button class="value" onclick={()=>edit(f.key)}>{v.text}</button>{/if}{/each}</span>
        </span>
      {/if}
    {/each}
    {#if !locked}<button class="add" onclick={add}><Icon name="plus" size={13}/>{shown.length?'Add':'Add details'}</button>{/if}
  </div>
{/if}

<style>
  .line{display:flex;flex-wrap:wrap;align-items:center;gap:4px 20px;min-height:32px;font:13.5px/1.4 var(--font-ui);color:var(--ink)}
  .pic{width:30px;height:30px;border:1px solid var(--line-strong);border-radius:var(--radius-sm);overflow:hidden}
  .pic img{display:block;width:100%;height:100%;object-fit:cover}
  .fact{display:flex;align-items:baseline;gap:7px;min-width:0;overflow-wrap:anywhere}
  b,.key{font-weight:600;color:var(--ink-2)}
  .key:hover,.value:hover{color:var(--accent)}
  .value,.link{text-align:left}
  .link{color:var(--link)}
  .link:hover{text-decoration:underline;text-underline-offset:3px}
  .missing{color:var(--danger);opacity:.85}
  .editing{display:flex;align-items:center;gap:8px}
  .editing :global(.input){min-width:150px;padding:4px 7px;font-size:13.5px}
  .done{display:grid;place-items:center;width:28px;height:28px;color:var(--accent)}
  .add{display:flex;align-items:center;gap:5px;padding:4px 0;color:var(--accent);font-weight:500}
  .add:hover{text-decoration:underline;text-underline-offset:3px}
</style>
