<script lang="ts">
  import {app} from '../store.svelte';
  import {api,type FactRow} from '../api';
  import {cardTypeIds} from '../seed';
  import {categories,localDirectory,type Category,type LocalContext} from '../livingLocation';
  import type {NoteLink} from '../connections';
  import type {Shop} from '../tools/tableMath';
  import {showTool,toolkit} from '../toolkit.svelte';
  import {showMenu,pageMenu} from '../contextmenu.svelte';
  import Icon from './Icon.svelte';

  let {context,links,open,jump}:{context:LocalContext;links:NoteLink[];open:(id:string,e:MouseEvent)=>void;jump:(offset:number)=>void}=$props();
  let facts=$state.raw<FactRow[]>([]);
  let failed=$state(false);
  $effect(()=>{
    void app.pages;
    let live=true;
    api.noteFacts().then(rows=>{if(live){facts=rows;failed=false}}).catch(()=>{if(live)failed=true});
    return ()=>{live=false};
  });
  const groups=$derived(localDirectory(context,links,app.pages,cardTypeIds(app.types),facts,
    (app.settings.shopsV1 as Shop[]|undefined)??[],app.calendar,app.today));
  const tabs=$derived((Object.keys(categories) as Category[]).filter(key=>groups.has(key)));
  let selected=$state<Category>();
  let query=$state('');
  const rows=$derived(selected?groups.get(selected)??[]:[]);
  let limit=$state(40);
  const matches=$derived(rows.filter(row=>(row.title+' '+row.detail).toLowerCase().includes(query.trim().toLowerCase())));
  function toggle(key:Category){selected=selected===key?undefined:key;query='';limit=40}
</script>

{#if failed}<small>Some location details could not be loaded.</small>{/if}
{#if tabs.length}
  <div class="choices">
    {#each tabs as key}
      <button aria-expanded={key===selected} onclick={()=>toggle(key)}>
        <Icon name={categories[key]} size={14}/>{key}<b>{groups.get(key)?.length}</b>
      </button>
    {/each}
  </div>
  {#if selected&&rows.length}
    {#key selected}
      <div class="group" role="region" aria-label={selected}>
        {#if rows.length>8||query}<input class="input" type="search" aria-label={'Search '+selected} placeholder={'Search '+selected.toLowerCase()+'…'} bind:value={query} oninput={()=>limit=40}/>{/if}
        {#key query}
          <div class="results">
            {#each matches.slice(0,limit) as row}
              <div class="line">
                <button class="entry" data-preview={row.note===context.page.id?undefined:row.note}
                  oncontextmenu={e=>{if(row.note&&row.note!==context.page.id)showMenu(e,pageMenu(row.note))}}
                  onclick={e=>{
                    if(row.map)app.go({name:'map',id:row.map,pin:row.pin});
                    else if(row.note===context.page.id)jump(row.offset??0);
                    else if(row.note)open(row.note,e);
                  }}>
                  <span>{row.title}</span>{#if row.detail}<small>{row.detail}</small>{/if}
                </button>
                {#if row.shop&&app.moduleOn('shops')}<button class="btn small ghost" onclick={()=>{toolkit.shop=row.shop!;showTool('Shops')}}>Open shop</button>{/if}
              </div>
            {:else}<small>No matches</small>{/each}
            {#if matches.length>limit}<button class="btn small ghost" onclick={()=>limit+=40}>Show more ({matches.length-limit} remaining)</button>{/if}
          </div>
        {/key}
      </div>
    {/key}
  {/if}
{:else if !failed}
  <small>No local entries yet.</small>
{/if}

<style>
  .choices,.line,.entry,.choices button{display:flex;align-items:center;gap:7px}
  .choices{flex-wrap:wrap;gap:5px;padding-block:4px}
  .choices button{flex:1 0 max(23%,118px);padding:7px 9px;color:var(--ink);background:var(--bg-raised);border:1px solid var(--line);border-radius:var(--radius-sm)}
  .choices button:hover,.entry:hover{background:var(--accent-soft)}
  .choices button[aria-expanded=true]{border-color:var(--accent);background:var(--accent-soft)}
  b{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--accent)}
  .group{margin-top:6px}
  .results{max-height:218px;overflow:auto;overscroll-behavior:contain}
  .line+.line{border-top:1px solid var(--line)}
  .entry{justify-content:space-between;padding:8px 7px;flex:1;text-align:left;color:var(--accent);overflow-wrap:anywhere;min-width:0}
  small{color:var(--ink-2);font-size:12px}
  .entry small{max-width:53%;text-align:right}
  .input{width:100%;margin-bottom:4px}
</style>
