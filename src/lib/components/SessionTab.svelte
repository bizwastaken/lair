<script lang="ts">
  // One tab of a session note: part of its own words, or a scene. See sessionTabs.ts.
  import {tick} from 'svelte';
  import {app} from '../store.svelte';
  import {showMenu} from '../contextmenu.svelte';
  import * as o from '../oneShot';
  import * as s from '../sessionTabs';
  import type {Page} from '../types';
  import type {Plan} from '../tools/scenePlan';
  import SessionScenes from '../tools/SessionScenes.svelte';
  import SessionEncounters from '../tools/SessionEncounters.svelte';
  import OneShotText from './OneShotText.svelte';
  import SceneNote from './SceneNote.svelte';
  import Icon from './Icon.svelte';
  let {page=$bindable(),at,note,names,locked,touch,show,renderBlock,openTitle}:{
    page:Page;/** A group of sections, or a scene's place in the note. */ at:s.Group|number;
    /** A scene kept in a note of its own. */ note?:{id:string;name:string};
    /** Every scene on the page. */ names:string[];
    locked:boolean;touch:()=>void;show:(tab:string)=>void;
    renderBlock:(md:string)=>string;openTitle:(title:string,e:MouseEvent)=>void;
  }=$props();
  const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();
  const plans=$derived((app.settings.sessionScenesV1 as Record<string,Plan[]>|undefined)?.[page.id]??[]);
  /** What a scene's own note starts, from when it was a page of its own. */
  const own=$derived(note?((app.settings.sessionScenesV1 as Record<string,Plan[]>|undefined)?.[note.id]??[]).length>0:false);
  const linked=$derived(note?((app.settings.sessionEncountersV1 as Record<string,string[]>|undefined)?.[note.id]??[]).length>0:false);
  const name=$derived(note?.name??(typeof at==='number'?s.sceneTabs(page.body)[at]?.name??'':''));
  const fights=$derived(name?[...new Set(plans.filter(p=>same(p.name,name)&&p.encounter).map(p=>p.encounter))]:[]);
  function write(body:string){if(body!==page.body){page.body=body;touch()}}
  function keep(next:Plan[]){
    void app.setSetting('sessionScenesV1',{...app.settings.sessionScenesV1 as object,[page.id]:next}).catch(()=>app.notify('Could not save what this scene starts.','error'));
  }
  function rename(e:Event&{currentTarget:HTMLInputElement}){
    if(typeof at!=='number')return;
    const from=name,to=e.currentTarget.value.replace(/[;\n]/g,' ').trim();
    if(!to||to===from||names.some(n=>!same(n,from)&&same(n,to))){
      if(to&&to!==from)app.notify('This session already has a scene called '+to+'.','error');
      e.currentTarget.value=from;
      return;
    }
    write(o.renameScene(page.body,at,to));
    if(plans.some(p=>same(p.name,from)))keep(plans.map(p=>same(p.name,from)?{...p,name:to}:p));
  }
  function options(e:MouseEvent){
    if(typeof at!=='number')return;
    const step=o.steps(page.body).findIndex(v=>v.some(x=>x.at===at)),last=o.steps(page.body).length-1,mine=name,here=at;
    const move=(to:number)=>{
      write(o.moveStep(page.body,step,to));
      const now=s.sceneTabs(page.body).find(v=>v.name===mine);
      if(now)show('scene:'+now.at);
    };
    showMenu(e,[
      {label:'Move earlier',icon:'arrow-left',disabled:step<1,run:()=>move(step-1)},
      {label:'Move later',icon:'arrow-right',disabled:step>=last,run:()=>move(step+1)},
      {sep:true},
      {label:'Remove scene',icon:'trash-2',danger:true,confirm:true,run:()=>{
        write(o.removeScene(page.body,here));
        if(plans.some(p=>same(p.name,mine)))keep(plans.filter(p=>!same(p.name,mine)));
        show('plan');
      }},
    ]);
  }
  const hints:Record<string,string>={
    plan:'Write what you need before play. Type / for headings, read-aloud text, checklists and more.',
    clues:'What can they discover wherever they go?',people:'Who and where matters tonight?',log:'What happened at the table?',
  };
  /** Show a place in this tab's words. */
  export async function jump(offset:number){
    await tick();
    text?.jump(offset);
  }
  let text=$state<OneShotText>();
</script>

<div class="tab">
  {#if note}
    {#key note.id}<SceneNote id={note.id} name={note.name} {locked} {renderBlock} {openTitle}/>{/key}
  {:else if typeof at==='number'}
    <div class="head">
      {#if locked}<h2>{name}</h2>
      {:else}<input value={name} onchange={rename} aria-label="Scene name"/>
        <button class="btn icon ghost" title="Scene options" aria-label="Scene options" onclick={options}><Icon name="ellipsis" size={16}/></button>{/if}
    </div>
    {#key at}<OneShotText bind:this={text} label={name} {locked} get={()=>s.sceneText(page.body,at as number)} set={v=>write(s.setSceneText(page.body,at as number,v))}
      placeholder="Write this scene. Type / for headings, read-aloud text, tables and more." {renderBlock} onopen={openTitle}/>{/key}
  {:else}
    {#if at==='plan'&&!app.playerView}
      {#if app.moduleOn('scenes')&&plans.some(p=>!names.some(n=>same(n,p.name)))}<SessionScenes pageId={page.id} {locked} except={names}/>{/if}
    {/if}
    {#key at}<OneShotText bind:this={text} label={at} {locked} get={()=>s.groupText(page.body,at as s.Group)} set={v=>write(s.setGroup(page.body,at as s.Group,v))}
      placeholder={hints[at]} {renderBlock} onopen={openTitle}/>{/key}
    {#if at==='plan'&&!app.playerView}<div class="starts"><SessionEncounters pageId={page.id} reading={locked}/></div>{/if}
  {/if}
  {#if name&&!app.playerView}
    {#if note&&own&&app.moduleOn('scenes')}<div class="starts"><SessionScenes pageId={note.id} {locked}/></div>{:else if app.moduleOn('scenes')}{#key name}<div class="starts"><SessionScenes pageId={page.id} {locked} scene={name}/></div>{/key}{/if}
    {#if note&&linked}<SessionEncounters pageId={note.id} reading={locked}/>{/if}
    {#if fights.length}<SessionEncounters pageId={page.id} reading only={fights}/>{/if}
  {/if}
</div>

<style>
  .tab{min-width:0}
  .head{display:flex;align-items:center;gap:4px;margin-bottom:4px}
  h2,input{font:600 26px/1.3 var(--font-display);color:var(--h1)}
  h2{margin:0}
  input{flex:1;min-width:0;max-width:22em;margin-left:-7px;padding:0 6px;background:none;border:1px solid transparent;border-radius:var(--radius-sm);outline:none;text-overflow:ellipsis}
  input:hover{border-color:var(--line-strong)}
  input:focus{border-color:var(--accent);background:var(--bg-input)}
  .starts{margin-top:18px}
  .starts :global(.row){border-bottom:0}
</style>
