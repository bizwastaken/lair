<script lang="ts">
  // Three names at a time, from the roll tables in Names. A campaign's own table of the same name is used instead.
  import {app} from '../store.svelte';
  import {catalogFor,tableKey,type Edits} from '../tools/tableLibrary';
  import {compose,lookup} from '../tools/widgetRolls';
  import {read} from '../tools/readTable';
  import {roll} from '../tools/dice';
  import Icon from '../components/Icon.svelte';
  import {PEOPLES,type Placed} from '../deskLayout';
  let {item,change}:{item:Placed;change:(c:Partial<Placed>)=>void}=$props();
  const people=$derived(PEOPLES.includes(item.people??'')?item.people!:'Human');
  let names=$state<string[]>([]);
  async function go(){
    const catalog=catalogFor(app.pages,app.settings[tableKey] as Edits);
    const pick=async(table:string)=>{
      const source=lookup(catalog,table);
      return source?(await compose(source,'',catalog,read,roll)).text.split('\n')[0]:'';
    };
    try{
      const next:string[]=[];
      for(let i=0;i<12&&next.length<3;i++){
        const name=[await pick(people+' First Names'),await pick(people+' Family Names')].filter(Boolean).join(' ');
        if(name&&!next.includes(name))next.push(name);
      }
      names=next;
    }catch(e){app.notify(e instanceof Error?e.message:'Could not roll names.','error')}
  }
  async function copy(name:string){
    try{await navigator.clipboard.writeText(name);app.notify('Copied '+name+'.')}
    catch{app.notify('Could not reach the clipboard.','error')}
  }
</script>
<section class="names" aria-label="Quick names">
  <h2><Icon name="user-round" size={16}/>Quick names</h2>
  <div class="list">
    {#each names as name (name)}<button title="Click to copy" onclick={()=>copy(name)}>{name}</button>
    {:else}<p>Names for anyone the party meets.</p>{/each}
  </div>
  <footer>
    <select class="input" aria-label="Whose names" value={people} onchange={e=>{change({people:e.currentTarget.value});names=[]}}>{#each PEOPLES as p}<option>{p}</option>{/each}</select>
    <button class="btn small primary" onclick={go}><Icon name="dices" size={14}/>Roll</button>
  </footer>
</section>
<style>
  .names{display:flex;flex-direction:column;height:100%;padding:12px 15px;background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius)}
  h2{display:flex;align-items:center;gap:9px;margin:0 0 4px;font:600 19px/1.2 var(--font-display);color:var(--h1)}
  .list{flex:1;min-height:0;overflow:auto;display:grid;align-content:start}
  .list button{padding:2px 0;text-align:left;font-size:14px;color:var(--ink)}
  .list button:hover{color:var(--link)}
  p{margin:2px 0;font-size:13px;color:var(--ink-2)}
  footer{display:flex;gap:7px}
  select{flex:1;min-width:0;height:28px;padding:0 6px;font-size:13px}
</style>
